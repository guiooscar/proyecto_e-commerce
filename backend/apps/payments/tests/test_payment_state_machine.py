import hashlib
from decimal import Decimal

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


def _create_pending_order(user, total_amount: str = "150000.00") -> Order:
    return Order.objects.create(
        user=user,
        shipping_recipient_name="Ana Gómez",
        shipping_phone="3001234567",
        shipping_street_address="Cra 7 #45-10",
        shipping_city="Bogotá",
        shipping_country="Colombia",
        subtotal=Decimal(total_amount),
        shipping_cost=Decimal("0.00"),
        total_amount=Decimal(total_amount),
    )


def _create_checkout_order(user, stock: int = 5, price: str = "100000.00"):
    cat = Category.objects.create(name="Abrigos")
    prod = Product.objects.create(category=cat, name="Abrigo Lana", base_price=price)
    var = ProductVariant.objects.create(
        product=prod, sku="ABR-01", size="M", color="Negro", price=price, stock=stock
    )
    addr = ShippingAddress.objects.create(
        user=user,
        recipient_name="Cliente Test",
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


@pytest.mark.django_db
@pytest.mark.parametrize(
    "delayed_status",
    [
        Payment.Status.PENDING,
        Payment.Status.DECLINED,
        Payment.Status.ERROR,
        Payment.Status.VOIDED,
    ],
)
def test_approved_payment_cannot_regress_on_delayed_wompi_webhook(delayed_status):
    user = User.objects.create_user(email=f"reg_{delayed_status.lower()}@example.com", password="Password123!")
    order = _create_pending_order(user, "150000.00")

    auth_client = APIClient()
    auth_client.force_authenticate(user=user)
    init_res = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    assert init_res.status_code == status.HTTP_201_CREATED
    reference = init_res.data["reference"]

    approved_payload, approved_checksum = _build_wompi_payload(
        tx_id="tx-approved-1",
        tx_status="APPROVED",
        amount_in_cents=15000000,
        currency="COP",
        reference=reference,
        timestamp=1700000200,
    )
    wh_client = APIClient()
    res_ok = wh_client.post(
        "/api/payments/webhooks/wompi/",
        approved_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=approved_checksum,
    )
    assert res_ok.status_code == status.HTTP_200_OK
    assert res_ok.data["duplicate"] is False

    payment = Payment.objects.get(reference=reference)
    original_paid_at = payment.paid_at
    original_raw_response = payment.raw_response

    delayed_payload, delayed_checksum = _build_wompi_payload(
        tx_id="tx-approved-1",
        tx_status=delayed_status,
        amount_in_cents=15000000,
        currency="COP",
        reference=reference,
        timestamp=1700000100,
    )
    res_delayed = wh_client.post(
        "/api/payments/webhooks/wompi/",
        delayed_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=delayed_checksum,
    )
    assert res_delayed.status_code == status.HTTP_200_OK
    assert res_delayed.data["duplicate"] is True

    payment.refresh_from_db()
    order.refresh_from_db()
    assert payment.status == Payment.Status.APPROVED
    assert payment.paid_at == original_paid_at
    assert payment.raw_response == original_raw_response
    assert order.status == Order.Status.PAID
    assert PaymentWebhookEvent.objects.filter(payment=payment).count() == 2


@pytest.mark.django_db
@pytest.mark.parametrize(
    "terminal_status",
    [Payment.Status.DECLINED, Payment.Status.ERROR],
)
@pytest.mark.parametrize(
    "incoming_status",
    [Payment.Status.PENDING, Payment.Status.APPROVED, Payment.Status.VOIDED],
)
def test_declined_and_error_payments_are_terminal(terminal_status, incoming_status):
    user = User.objects.create_user(
        email=f"term_{terminal_status.lower()}_{incoming_status.lower()}@example.com",
        password="Password123!",
    )
    order = _create_pending_order(user, "90000.00")

    auth_client = APIClient()
    auth_client.force_authenticate(user=user)
    init_res = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    reference = init_res.data["reference"]

    first_payload, first_checksum = _build_wompi_payload(
        tx_id="tx-term-1",
        tx_status=terminal_status,
        amount_in_cents=9000000,
        currency="COP",
        reference=reference,
        timestamp=1700000100,
    )
    res_first = APIClient().post(
        "/api/payments/webhooks/wompi/",
        first_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=first_checksum,
    )
    assert res_first.status_code == status.HTTP_200_OK
    assert res_first.data["duplicate"] is False

    second_payload, second_checksum = _build_wompi_payload(
        tx_id="tx-term-1",
        tx_status=incoming_status,
        amount_in_cents=9000000,
        currency="COP",
        reference=reference,
        timestamp=1700000200,
    )
    res_second = APIClient().post(
        "/api/payments/webhooks/wompi/",
        second_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=second_checksum,
    )
    assert res_second.status_code == status.HTTP_200_OK
    assert res_second.data["duplicate"] is True

    payment = Payment.objects.get(reference=reference)
    order.refresh_from_db()
    assert payment.status == terminal_status
    assert payment.paid_at is None
    assert order.status == Order.Status.PENDING


@pytest.mark.django_db
def test_late_approved_webhook_after_cancellation_creates_single_refund_request():
    call_command("setup_groups")
    user = User.objects.create_user(email="late_ok@example.com", password="Password123!")
    order_mgr = User.objects.create_user(email="mgr_late@example.com", password="Password123!")
    order_mgr.groups.add(Group.objects.get(name="OrderManager"))

    order, variant = _create_checkout_order(user, stock=5, price="100000.00")
    variant.refresh_from_db()
    assert variant.stock == 4

    auth_client = APIClient()
    auth_client.force_authenticate(user=user)
    init_res = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    reference = init_res.data["reference"]

    cancel_res = auth_client.post(
        f"/api/orders/{order.order_number}/cancel/",
        {"reason": "Ya no necesito la prenda"},
        format="json",
    )
    assert cancel_res.status_code == status.HTTP_200_OK
    order.refresh_from_db()
    variant.refresh_from_db()
    assert order.status == Order.Status.CANCELLED
    assert variant.stock == 5
    # El intento PENDING abierto se anula al cancelar la orden
    assert Payment.objects.get(reference=reference).status == Payment.Status.VOIDED

    # Llega un webhook APPROVED tardío para el intento ya anulado
    late_payload, late_checksum = _build_wompi_payload(
        tx_id="tx-late-1",
        tx_status="APPROVED",
        amount_in_cents=10000000,
        currency="COP",
        reference=reference,
        timestamp=1700000500,
    )
    wh_res = APIClient().post(
        "/api/payments/webhooks/wompi/",
        late_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=late_checksum,
    )
    assert wh_res.status_code == status.HTTP_200_OK
    assert wh_res.data["duplicate"] is False

    payment = Payment.objects.get(reference=reference)
    order.refresh_from_db()
    variant.refresh_from_db()
    assert payment.status == Payment.Status.APPROVED
    assert payment.paid_at is not None
    assert order.status == Order.Status.CANCELLED
    assert variant.stock == 5

    refund_qs = RefundRequest.objects.filter(order=order, payment=payment)
    assert refund_qs.count() == 1
    refund = refund_qs.first()
    assert refund.status == RefundRequest.Status.REQUESTED
    assert refund.amount == payment.amount

    # Repetición de webhook APPROVED con distinto event_id no duplica el RefundRequest
    repeat_payload, repeat_checksum = _build_wompi_payload(
        tx_id="tx-late-1",
        tx_status="APPROVED",
        amount_in_cents=10000000,
        currency="COP",
        reference=reference,
        timestamp=1700000600,
        event="transaction.updated.repeat",
    )
    repeat_res = APIClient().post(
        "/api/payments/webhooks/wompi/",
        repeat_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=repeat_checksum,
    )
    assert repeat_res.status_code == status.HTTP_200_OK
    assert repeat_res.data["duplicate"] is True
    assert RefundRequest.objects.filter(order=order, payment=payment).count() == 1

    # El administrador confirma el reembolso -> la orden pasa a REFUNDED
    mgr_client = APIClient()
    mgr_client.force_authenticate(user=order_mgr)
    confirm_res = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/refund-confirm/",
        {"resolution_notes": "Reembolso por captura tardía"},
        format="json",
    )
    assert confirm_res.status_code == status.HTTP_200_OK
    order.refresh_from_db()
    assert order.status == Order.Status.REFUNDED
    assert confirm_res.data["status"] == RefundRequest.Status.COMPLETED


@pytest.mark.django_db
def test_initiate_payment_reuses_pending_switches_provider_retries_after_decline_and_blocks_after_approved():
    user = User.objects.create_user(email="attempts@example.com", password="Password123!")
    order = _create_pending_order(user, "120000.00")

    client = APIClient()
    client.force_authenticate(user=user)

    # 1. Dos llamadas con el mismo proveedor reutilizan el mismo Payment PENDING
    p1 = client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    p2 = client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    assert p1.status_code == status.HTTP_201_CREATED
    assert p2.status_code == status.HTTP_201_CREATED
    assert p1.data["id"] == p2.data["id"]
    assert p1.data["reference"] == p2.data["reference"]
    assert Payment.objects.filter(order=order).count() == 1

    # 2. Cambiar de proveedor anula el PENDING anterior y deja solo uno activo
    p3 = client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "fake"},
        format="json",
    )
    assert p3.status_code == status.HTTP_201_CREATED
    assert p3.data["id"] != p1.data["id"]
    assert Payment.objects.get(id=p1.data["id"]).status == Payment.Status.VOIDED
    assert Payment.objects.filter(order=order, status=Payment.Status.PENDING).count() == 1

    # 3. Si el intento es DECLINED, el cliente puede reintentar creando un nuevo PENDING
    dec_payload, dec_sig = _build_fake_payload(
        reference=p3.data["reference"],
        external_id=p3.data["external_id"],
        tx_status="DECLINED",
        amount_in_cents=12000000,
        event_id="evt-dec-1",
    )
    res_dec = APIClient().post(
        "/api/payments/webhooks/fake/",
        dec_payload,
        format="json",
        HTTP_X_FAKE_SIGNATURE=dec_sig,
    )
    assert res_dec.status_code == status.HTTP_200_OK
    assert Payment.objects.get(id=p3.data["id"]).status == Payment.Status.DECLINED

    p4 = client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "fake"},
        format="json",
    )
    assert p4.status_code == status.HTTP_201_CREATED
    assert p4.data["id"] != p3.data["id"]
    assert p4.data["status"] == Payment.Status.PENDING

    # 4. Una vez APPROVED, no se pueden iniciar nuevos intentos
    ok_payload, ok_sig = _build_fake_payload(
        reference=p4.data["reference"],
        external_id=p4.data["external_id"],
        tx_status="APPROVED",
        amount_in_cents=12000000,
        event_id="evt-ok-1",
    )
    res_ok = APIClient().post(
        "/api/payments/webhooks/fake/",
        ok_payload,
        format="json",
        HTTP_X_FAKE_SIGNATURE=ok_sig,
    )
    assert res_ok.status_code == status.HTTP_200_OK

    p5 = client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    assert p5.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db(transaction=True)
def test_duplicate_charge_on_superseded_payment_creates_refund_without_altering_paid_order():
    call_command("setup_groups")
    user = User.objects.create_user(email="dupcharge@example.com", password="Password123!")
    order_mgr = User.objects.create_user(email="mgr_dup@example.com", password="Password123!")
    order_mgr.groups.add(Group.objects.get(name="OrderManager"))

    order = _create_pending_order(user, "75000.00")
    auth_client = APIClient()
    auth_client.force_authenticate(user=user)

    # Intento 1 en Wompi
    p_wompi = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    # Usuario cambia a Fake -> intento Wompi queda VOIDED
    p_fake = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "fake"},
        format="json",
    )
    assert Payment.objects.get(id=p_wompi.data["id"]).status == Payment.Status.VOIDED

    # Se aprueba el intento Fake -> Orden PAID
    fake_payload, fake_sig = _build_fake_payload(
        reference=p_fake.data["reference"],
        external_id=p_fake.data["external_id"],
        tx_status="APPROVED",
        amount_in_cents=7500000,
        event_id="evt-fake-ok",
    )
    APIClient().post(
        "/api/payments/webhooks/fake/",
        fake_payload,
        format="json",
        HTTP_X_FAKE_SIGNATURE=fake_sig,
    )
    order.refresh_from_db()
    assert order.status == Order.Status.PAID
    assert NotificationLog.objects.filter(
        order=order, event_type=NotificationLog.EventType.PAYMENT_CONFIRMED
    ).count() == 1

    # Llega cobro aprobado del intento Wompi ya reemplazado
    wompi_payload, wompi_checksum = _build_wompi_payload(
        tx_id="tx-wompi-dup",
        tx_status="APPROVED",
        amount_in_cents=7500000,
        currency="COP",
        reference=p_wompi.data["reference"],
        timestamp=1700000900,
    )
    dup_res = APIClient().post(
        "/api/payments/webhooks/wompi/",
        wompi_payload,
        format="json",
        HTTP_X_EVENT_CHECKSUM=wompi_checksum,
    )
    assert dup_res.status_code == status.HTTP_200_OK
    assert dup_res.data["duplicate"] is False

    order.refresh_from_db()
    assert order.status == Order.Status.PAID
    assert Payment.objects.get(id=p_wompi.data["id"]).status == Payment.Status.APPROVED
    assert NotificationLog.objects.filter(
        order=order, event_type=NotificationLog.EventType.PAYMENT_CONFIRMED
    ).count() == 1
    assert RefundRequest.objects.filter(
        order=order,
        payment_id=p_wompi.data["id"],
        status=RefundRequest.Status.REQUESTED,
    ).count() == 1

    # Confirmar el reembolso del cobro duplicado no debe pasar la orden activa a REFUNDED
    mgr_client = APIClient()
    mgr_client.force_authenticate(user=order_mgr)
    confirm_res = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/refund-confirm/",
        {"resolution_notes": "Cobro duplicado reembolsado"},
        format="json",
    )
    assert confirm_res.status_code == status.HTTP_200_OK
    assert confirm_res.data["status"] == RefundRequest.Status.COMPLETED
    order.refresh_from_db()
    assert order.status == Order.Status.PAID


@pytest.mark.django_db(transaction=True)
def test_duplicate_approved_webhooks_are_idempotent_across_event_ids():
    user = User.objects.create_user(email="idem_ok@example.com", password="Password123!")
    order = _create_pending_order(user, "60000.00")

    auth_client = APIClient()
    auth_client.force_authenticate(user=user)
    init_res = auth_client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "wompi"},
        format="json",
    )
    reference = init_res.data["reference"]

    p1, c1 = _build_wompi_payload(
        tx_id="tx-idem-1",
        tx_status="APPROVED",
        amount_in_cents=6000000,
        currency="COP",
        reference=reference,
        timestamp=1700000100,
    )
    p2, c2 = _build_wompi_payload(
        tx_id="tx-idem-1",
        tx_status="APPROVED",
        amount_in_cents=6000000,
        currency="COP",
        reference=reference,
        timestamp=1700000200,
        event="transaction.updated.duplicate",
    )

    wh_client = APIClient()
    r1 = wh_client.post("/api/payments/webhooks/wompi/", p1, format="json", HTTP_X_EVENT_CHECKSUM=c1)
    r2 = wh_client.post("/api/payments/webhooks/wompi/", p1, format="json", HTTP_X_EVENT_CHECKSUM=c1)
    r3 = wh_client.post("/api/payments/webhooks/wompi/", p2, format="json", HTTP_X_EVENT_CHECKSUM=c2)

    assert r1.status_code == status.HTTP_200_OK and r1.data["duplicate"] is False
    assert r2.status_code == status.HTTP_200_OK and r2.data["duplicate"] is True
    assert r3.status_code == status.HTTP_200_OK and r3.data["duplicate"] is True

    assert OrderStatusHistory.objects.filter(
        order=order, previous_status=Order.Status.PENDING, new_status=Order.Status.PAID
    ).count() == 1
    assert NotificationLog.objects.filter(
        order=order, event_type=NotificationLog.EventType.PAYMENT_CONFIRMED
    ).count() == 1
    assert len(mail.outbox) == 1
