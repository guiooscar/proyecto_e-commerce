import hashlib
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.conf import settings
from django.contrib.auth.models import Group
from django.core import mail
from django.core.management import call_command
from rest_framework import status
from rest_framework.test import APIClient

from apps.cart.models import Cart
from apps.cart.services import add_item_to_cart
from apps.catalog.models import Category, Product, ProductVariant
from apps.notifications.models import NotificationLog
from apps.orders.models import Order, OrderStatusHistory, RefundRequest, ShippingAddress
from apps.payments.models import Payment, PaymentWebhookEvent
from apps.payments.providers.fake import FakePaymentProvider
from apps.payments.services import process_payment_webhook
from apps.users.models import User


def _build_wompi_payload(
    *,
    tx_id: str,
    tx_status: str,
    amount_in_cents: int,
    currency: str,
    reference: str,
    timestamp: int = 1700000000,
    event: str = "transaction.updated",
) -> tuple[dict, str]:
    raw = f"{tx_id}{tx_status}{amount_in_cents}{timestamp}{settings.WOMPI_EVENTS_SECRET}"
    checksum = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    payload = {
        "event": event,
        "data": {
            "transaction": {
                "id": tx_id,
                "amount_in_cents": amount_in_cents,
                "reference": reference,
                "currency": currency,
                "status": tx_status,
            }
        },
        "signature": {
            "checksum": checksum,
            "properties": [
                "transaction.id",
                "transaction.status",
                "transaction.amount_in_cents",
            ],
        },
        "timestamp": timestamp,
    }
    return payload, checksum


def _build_fake_payload(
    *,
    reference: str,
    external_id: str,
    tx_status: str,
    amount_in_cents: int,
    event_id: str,
    currency: str = "COP",
) -> tuple[dict, str]:
    sig = FakePaymentProvider.sign_payload(
        reference=reference,
        status=tx_status,
        amount_in_cents=amount_in_cents,
        currency=currency,
    )
    payload = {
        "event_id": event_id,
        "reference": reference,
        "external_id": external_id,
        "status": tx_status,
        "amount_in_cents": amount_in_cents,
        "currency": currency,
    }
    return payload, sig


def _create_checkout_order(user, price: str = "100000.00"):
    cat = Category.objects.create(name="Sastreria")
    prod = Product.objects.create(category=cat, name="Blazer Negro", base_price=price)
    var = ProductVariant.objects.create(
        product=prod, sku="BLZ-01", size="M", color="Negro", price=price, stock=5
    )
    addr = ShippingAddress.objects.create(
        user=user,
        recipient_name="Comprador Fase 4",
        phone="3001234567",
        street_address="Calle 10 #20-30",
        city="Bogotá",
    )
    cart = Cart.objects.create(user=user)
    add_item_to_cart(cart=cart, variant_id=var.id, quantity=1)
    client = APIClient()
    client.force_authenticate(user=user)
    res = client.post(
        "/api/orders/checkout/",
        {"shipping_address_id": str(addr.id)},
        format="json",
    )
    assert res.status_code == status.HTTP_201_CREATED
    return Order.objects.get(order_number=res.data["order_number"]), var


def _setup_manager():
    call_command("setup_groups")
    mgr = User.objects.create_user(email="mgr_p4@example.com", password="Password123!")
    mgr.groups.add(Group.objects.get(name="OrderManager"))
    client = APIClient()
    client.force_authenticate(user=mgr)
    return mgr, client


@pytest.mark.django_db
@pytest.mark.parametrize("confirm_duplicate_first", [False, True])
def test_a1_cancel_paid_order_after_duplicate_charge_creates_refund_for_primary_payment(
    confirm_duplicate_first,
):
    _, mgr_client = _setup_manager()
    user = User.objects.create_user(
        email=f"a1_{int(confirm_duplicate_first)}@example.com",
        password="Password123!",
    )
    order, _ = _create_checkout_order(user, price="100000.00")

    auth_client = APIClient()
    auth_client.force_authenticate(user=user)

    # Intento A (Wompi), luego usuario cambia a Intento B (Fake)
    p_a_res = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    p_b_res = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "fake"},
        format="json",
    )
    assert p_a_res.status_code == status.HTTP_201_CREATED
    assert p_b_res.status_code == status.HTTP_201_CREATED

    # Se aprueba pago principal B -> Orden PAID
    fake_payload, fake_sig = _build_fake_payload(
        reference=p_b_res.data["reference"],
        external_id=p_b_res.data["external_id"],
        tx_status="APPROVED",
        amount_in_cents=10000000,
        event_id=f"evt-b-ok-{int(confirm_duplicate_first)}",
    )
    res_b = APIClient().post(
        "/api/payments/webhooks/fake/",
        fake_payload,
        format="json",
        HTTP_X_FAKE_SIGNATURE=fake_sig,
    )
    assert res_b.status_code == status.HTTP_200_OK

    # Cobro duplicado tardío en A -> RefundRequest para A
    wompi_payload, wompi_checksum = _build_wompi_payload(
        tx_id=f"tx-a-dup-{int(confirm_duplicate_first)}",
        tx_status="APPROVED",
        amount_in_cents=10000000,
        currency="COP",
        reference=p_a_res.data["reference"],
        timestamp=1700000500,
    )
    res_a = APIClient().post(
        "/api/payments/webhooks/wompi/",
        wompi_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=wompi_checksum,
    )
    assert res_a.status_code == status.HTTP_200_OK

    rr_a = RefundRequest.objects.get(order=order, payment_id=p_a_res.data["id"])
    if confirm_duplicate_first:
        confirm_res = mgr_client.post(
            f"/api/orders/admin/{order.order_number}/refund-confirm/",
            {"refund_request_id": str(rr_a.id), "resolution_notes": "Duplicado devuelto"},
            format="json",
        )
        assert confirm_res.status_code == status.HTTP_200_OK
        rr_a.refresh_from_db()
        assert rr_a.status == RefundRequest.Status.COMPLETED

    # Ahora el cliente cancela la orden PAID -> debe crearse RefundRequest para el pago principal B
    cancel_res = auth_client.post(
        f"/api/orders/{order.order_number}/cancel/",
        {"reason": "Ya no deseo el pedido"},
        format="json",
    )
    assert cancel_res.status_code == status.HTTP_200_OK
    order.refresh_from_db()
    assert order.status == Order.Status.CANCELLED

    rr_b_qs = RefundRequest.objects.filter(order=order, payment_id=p_b_res.data["id"])
    assert rr_b_qs.count() == 1
    rr_b = rr_b_qs.first()
    assert rr_b.amount == Decimal("100000.00")
    assert rr_b.status == RefundRequest.Status.REQUESTED


@pytest.mark.django_db
def test_a2_gateway_voided_payment_cannot_become_approved_on_delayed_webhook_and_flags_reconciliation():
    user = User.objects.create_user(email="a2@example.com", password="Password123!")
    order, _ = _create_checkout_order(user, price="100000.00")

    auth_client = APIClient()
    auth_client.force_authenticate(user=user)
    init_res = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    assert init_res.status_code == status.HTTP_201_CREATED
    reference = init_res.data["reference"]

    # Llega primero VOIDED reportado por la pasarela (t=200)
    void_payload, void_checksum = _build_wompi_payload(
        tx_id="tx-gw-void-1",
        tx_status="VOIDED",
        amount_in_cents=10000000,
        currency="COP",
        reference=reference,
        timestamp=1700000200,
    )
    res_void = APIClient().post(
        "/api/payments/webhooks/wompi/",
        void_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=void_checksum,
    )
    assert res_void.status_code == status.HTTP_200_OK

    # Llega webhook APPROVED retrasado (t=100) para la misma transacción
    delayed_payload, delayed_checksum = _build_wompi_payload(
        tx_id="tx-gw-void-1",
        tx_status="APPROVED",
        amount_in_cents=10000000,
        currency="COP",
        reference=reference,
        timestamp=1700000100,
    )
    res_delayed = APIClient().post(
        "/api/payments/webhooks/wompi/",
        delayed_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=delayed_checksum,
    )
    assert res_delayed.status_code == status.HTTP_200_OK
    assert res_delayed.data["duplicate"] is True

    payment = Payment.objects.get(reference=reference)
    order.refresh_from_db()
    assert payment.status == Payment.Status.VOIDED
    assert payment.paid_at is None
    assert order.status == Order.Status.PENDING
    assert payment.needs_reconciliation is True
    assert payment.reconciliation_notes

    # Reintento idempotente del mismo webhook retrasado
    res_retry = APIClient().post(
        "/api/payments/webhooks/wompi/",
        delayed_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=delayed_checksum,
    )
    assert res_retry.status_code == status.HTTP_200_OK
    assert res_retry.data["duplicate"] is True
    payment.refresh_from_db()
    assert payment.status == Payment.Status.VOIDED


@pytest.mark.django_db
def test_a3_confirm_refund_selects_explicit_request_and_keeps_cancelled_until_all_completed():
    _, mgr_client = _setup_manager()
    user = User.objects.create_user(email="a3@example.com", password="Password123!")
    order, _ = _create_checkout_order(user, price="100000.00")

    auth_client = APIClient()
    auth_client.force_authenticate(user=user)
    p_b_res = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    p_a_res = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "fake"},
        format="json",
    )

    # Aprobar pago principal A
    fake_payload, fake_sig = _build_fake_payload(
        reference=p_a_res.data["reference"],
        external_id=p_a_res.data["external_id"],
        tx_status="APPROVED",
        amount_in_cents=10000000,
        event_id="evt-a3-main",
    )
    assert (
        APIClient()
        .post(
            "/api/payments/webhooks/fake/",
            fake_payload,
            format="json",
            HTTP_X_FAKE_SIGNATURE=fake_sig,
        )
        .status_code
        == status.HTTP_200_OK
    )

    # Cancelar orden -> crea RefundRequest #1 (para Pago A)
    assert (
        auth_client.post(
            f"/api/orders/{order.order_number}/cancel/",
            {"reason": "Cancelación solicitada"},
            format="json",
        ).status_code
        == status.HTTP_200_OK
    )

    # Llega pago tardío en intento reemplazado B -> crea RefundRequest #2 (para Pago B)
    wompi_payload, wompi_checksum = _build_wompi_payload(
        tx_id="tx-a3-late-b",
        tx_status="APPROVED",
        amount_in_cents=10000000,
        currency="COP",
        reference=p_b_res.data["reference"],
        timestamp=1700000800,
    )
    assert (
        APIClient()
        .post(
            "/api/payments/webhooks/wompi/",
            wompi_payload,
            format="json",
            HTTP_X_EVENT_CHECKSUM=wompi_checksum,
        )
        .status_code
        == status.HTTP_200_OK
    )

    rr1 = RefundRequest.objects.get(order=order, payment_id=p_a_res.data["id"])
    rr2 = RefundRequest.objects.get(order=order, payment_id=p_b_res.data["id"])

    # El detalle admin debe exponer payment y payment_reference en refund_requests
    detail = mgr_client.get(f"/api/orders/admin/{order.order_number}/")
    assert detail.status_code == status.HTTP_200_OK
    rr_payloads = {item["id"]: item for item in detail.data["refund_requests"]}
    assert str(rr_payloads[str(rr1.id)]["payment"]) == p_a_res.data["id"]
    assert rr_payloads[str(rr1.id)]["payment_reference"] == p_a_res.data["reference"]
    assert str(rr_payloads[str(rr2.id)]["payment"]) == p_b_res.data["id"]
    assert rr_payloads[str(rr2.id)]["payment_reference"] == p_b_res.data["reference"]

    # Confirmar sin refund_request_id con múltiples solicitudes pendientes debe fallar (400)
    ambiguous = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/refund-confirm/",
        {"resolution_notes": "Ambiguo"},
        format="json",
    )
    assert ambiguous.status_code == status.HTTP_400_BAD_REQUEST

    # Confirmar explícitamente rr1 -> rr2 sigue REQUESTED y la orden sigue CANCELLED
    res1 = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/refund-confirm/",
        {"refund_request_id": str(rr1.id), "resolution_notes": "Reembolso pago principal"},
        format="json",
    )
    assert res1.status_code == status.HTTP_200_OK
    rr1.refresh_from_db()
    rr2.refresh_from_db()
    order.refresh_from_db()
    assert rr1.status == RefundRequest.Status.COMPLETED
    assert rr2.status == RefundRequest.Status.REQUESTED
    assert order.status == Order.Status.CANCELLED

    # Confirmar explícitamente rr2 -> ahora la orden sí pasa a REFUNDED
    res2 = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/refund-confirm/",
        {"refund_request_id": str(rr2.id), "resolution_notes": "Reembolso cobro duplicado"},
        format="json",
    )
    assert res2.status_code == status.HTTP_200_OK
    rr2.refresh_from_db()
    order.refresh_from_db()
    assert rr2.status == RefundRequest.Status.COMPLETED
    assert order.status == Order.Status.REFUNDED


@pytest.mark.django_db
def test_a4_duplicate_approved_webhook_on_pending_order_reconciles_primary_and_allows_refund_confirm():
    _, mgr_client = _setup_manager()
    user = User.objects.create_user(email="a4@example.com", password="Password123!")
    order, _ = _create_checkout_order(user, price="100000.00")

    # Simular orden PENDING que ya tiene un pago principal A APPROVED y un pago B PENDING
    payment_a = Payment.objects.create(
        order=order,
        provider=Payment.Provider.FAKE,
        reference=f"{order.order_number}-PRIMARY",
        amount=order.total_amount,
        currency="COP",
        status=Payment.Status.APPROVED,
    )
    payment_b = Payment.objects.create(
        order=order,
        provider=Payment.Provider.WOMPI,
        reference=f"{order.order_number}-DUP",
        amount=order.total_amount,
        currency="COP",
        status=Payment.Status.PENDING,
    )

    wompi_payload, wompi_checksum = _build_wompi_payload(
        tx_id="tx-a4-dup",
        tx_status="APPROVED",
        amount_in_cents=10000000,
        currency="COP",
        reference=payment_b.reference,
        timestamp=1700000900,
    )
    wh_res = APIClient().post(
        "/api/payments/webhooks/wompi/",
        wompi_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=wompi_checksum,
    )
    assert wh_res.status_code == status.HTTP_200_OK

    order.refresh_from_db()
    payment_b.refresh_from_db()
    assert order.status == Order.Status.PAID
    assert payment_b.status == Payment.Status.APPROVED
    assert OrderStatusHistory.objects.filter(
        order=order, previous_status=Order.Status.PENDING, new_status=Order.Status.PAID
    ).count() == 1
    assert payment_a.reference in OrderStatusHistory.objects.get(
        order=order, previous_status=Order.Status.PENDING, new_status=Order.Status.PAID
    ).reason

    rr_b = RefundRequest.objects.get(order=order, payment=payment_b)
    assert rr_b.status == RefundRequest.Status.REQUESTED
    assert rr_b.amount == payment_b.amount

    # Confirmar el reembolso del duplicado B debe funcionar y dejar la orden en PAID
    confirm_res = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/refund-confirm/",
        {"refund_request_id": str(rr_b.id), "resolution_notes": "Duplicado conciliado"},
        format="json",
    )
    assert confirm_res.status_code == status.HTTP_200_OK
    rr_b.refresh_from_db()
    order.refresh_from_db()
    assert rr_b.status == RefundRequest.Status.COMPLETED
    assert order.status == Order.Status.PAID


@pytest.mark.django_db(transaction=True)
def test_a5_no_phantom_email_on_transaction_rollback_and_email_errors_do_not_rollback_payment():
    # Parte 1: rollback tras confirm_order_payment no debe enviar correo fantasma
    user1 = User.objects.create_user(email="a5_rb@example.com", password="Password123!")
    order1, _ = _create_checkout_order(user1, price="100000.00")
    payment1 = Payment.objects.create(
        order=order1,
        provider=Payment.Provider.WOMPI,
        reference=f"{order1.order_number}-RB",
        amount=order1.total_amount,
        currency="COP",
        status=Payment.Status.PENDING,
    )
    p1, c1 = _build_wompi_payload(
        tx_id="tx-a5-rb",
        tx_status="APPROVED",
        amount_in_cents=10000000,
        currency="COP",
        reference=payment1.reference,
        timestamp=1700001000,
    )
    mail.outbox.clear()

    orig_save = PaymentWebhookEvent.save
    call_count = {"n": 0}

    def fail_on_second_save(self, *args, **kwargs):
        call_count["n"] += 1
        if call_count["n"] == 2:
            raise RuntimeError("DB write error after confirm")
        return orig_save(self, *args, **kwargs)

    with patch.object(PaymentWebhookEvent, "save", new=fail_on_second_save):
        with pytest.raises(RuntimeError, match="DB write error after confirm"):
            process_payment_webhook(
                provider_name="wompi",
                payload=p1,
                headers={"X-Event-Checksum": c1},
            )

    order1.refresh_from_db()
    payment1.refresh_from_db()
    assert order1.status == Order.Status.PENDING
    assert payment1.status == Payment.Status.PENDING
    assert len(mail.outbox) == 0

    # Parte 2: fallo en render_to_string o NotificationLog.save no revierte el pago confirmado
    user2 = User.objects.create_user(email="a5_tpl@example.com", password="Password123!")
    order2 = Order.objects.create(
        user=user2,
        shipping_recipient_name="T2",
        shipping_phone="3001112233",
        shipping_street_address="Cra 1 #2-3",
        shipping_city="Bogotá",
        shipping_country="Colombia",
        subtotal=Decimal("80000.00"),
        shipping_cost=Decimal("0.00"),
        total_amount=Decimal("80000.00"),
    )
    payment2 = Payment.objects.create(
        order=order2,
        provider=Payment.Provider.WOMPI,
        reference=f"{order2.order_number}-TPL",
        amount=order2.total_amount,
        currency="COP",
        status=Payment.Status.PENDING,
    )
    p2, c2 = _build_wompi_payload(
        tx_id="tx-a5-tpl",
        tx_status="APPROVED",
        amount_in_cents=8000000,
        currency="COP",
        reference=payment2.reference,
        timestamp=1700001100,
    )
    with patch(
        "apps.notifications.services.render_to_string",
        side_effect=RuntimeError("Template broken"),
    ):
        res2 = APIClient().post(
            "/api/payments/webhooks/wompi/",
            p2,
            format="json",
            HTTP_X_EVENT_CHECKSUM=c2,
        )
    assert res2.status_code == status.HTTP_200_OK
    order2.refresh_from_db()
    payment2.refresh_from_db()
    assert order2.status == Order.Status.PAID
    assert payment2.status == Payment.Status.APPROVED

    # Parte 3: fallo en NotificationLog.save no revierte el pago confirmado
    user3 = User.objects.create_user(email="a5_log@example.com", password="Password123!")
    order3 = Order.objects.create(
        user=user3,
        shipping_recipient_name="T3",
        shipping_phone="3001112233",
        shipping_street_address="Cra 1 #2-3",
        shipping_city="Bogotá",
        shipping_country="Colombia",
        subtotal=Decimal("70000.00"),
        shipping_cost=Decimal("0.00"),
        total_amount=Decimal("70000.00"),
    )
    payment3 = Payment.objects.create(
        order=order3,
        provider=Payment.Provider.WOMPI,
        reference=f"{order3.order_number}-LOG",
        amount=order3.total_amount,
        currency="COP",
        status=Payment.Status.PENDING,
    )
    p3, c3 = _build_wompi_payload(
        tx_id="tx-a5-log",
        tx_status="APPROVED",
        amount_in_cents=7000000,
        currency="COP",
        reference=payment3.reference,
        timestamp=1700001200,
    )
    with patch.object(NotificationLog, "save", side_effect=RuntimeError("Log DB error")):
        res3 = APIClient().post(
            "/api/payments/webhooks/wompi/",
            p3,
            format="json",
            HTTP_X_EVENT_CHECKSUM=c3,
        )
    assert res3.status_code == status.HTTP_200_OK
    order3.refresh_from_db()
    payment3.refresh_from_db()
    assert order3.status == Order.Status.PAID
    assert payment3.status == Payment.Status.APPROVED
