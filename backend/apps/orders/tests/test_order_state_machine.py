from decimal import Decimal

import pytest
from django.contrib.auth.models import Group
from django.core.management import call_command
from rest_framework import status
from rest_framework.test import APIClient

from apps.cart.models import Cart
from apps.cart.services import add_item_to_cart
from apps.catalog.models import Category, Product, ProductVariant
from apps.orders.models import Order, OrderStatusHistory, RefundRequest, ShippingAddress
from apps.orders.services import InvalidOrderTransitionError, confirm_order_payment
from apps.payments.models import Payment
from apps.payments.providers.fake import FakePaymentProvider
from apps.users.models import User


def _setup_manager():
    call_command("setup_groups")
    mgr = User.objects.create_user(email="state_mgr@example.com", password="Password123!")
    mgr.groups.add(Group.objects.get(name="OrderManager"))
    client = APIClient()
    client.force_authenticate(user=mgr)
    return mgr, client


def _create_order(user, total_amount="100000.00", order_status=Order.Status.PENDING) -> Order:
    return Order.objects.create(
        user=user,
        status=order_status,
        shipping_recipient_name="Luis Díaz",
        shipping_phone="3005554433",
        shipping_street_address="Cra 15 #80-10",
        shipping_city="Bogotá",
        shipping_country="Colombia",
        subtotal=Decimal(total_amount),
        shipping_cost=Decimal("0.00"),
        total_amount=Decimal(total_amount),
    )


@pytest.mark.django_db
def test_manual_pending_to_paid_blocked_without_approved_payment():
    _, mgr_client = _setup_manager()
    customer = User.objects.create_user(email="nopay@example.com", password="Password123!")
    order = _create_order(customer)

    # 1. Sin ningún pago asociado
    res_none = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/transition/",
        {"status": Order.Status.PAID},
        format="json",
    )
    assert res_none.status_code == status.HTTP_400_BAD_REQUEST
    order.refresh_from_db()
    assert order.status == Order.Status.PENDING

    # 2. Con pago PENDING o DECLINED únicamente
    for bad_status, suffix in [(Payment.Status.PENDING, "P"), (Payment.Status.DECLINED, "D")]:
        Payment.objects.create(
            order=order,
            provider=Payment.Provider.WOMPI,
            reference=f"REF-{order.order_number}-{suffix}",
            amount=order.total_amount,
            currency="COP",
            status=bad_status,
        )
        res_bad = mgr_client.post(
            f"/api/orders/admin/{order.order_number}/transition/",
            {"status": Order.Status.PAID},
            format="json",
        )
        assert res_bad.status_code == status.HTTP_400_BAD_REQUEST
        order.refresh_from_db()
        assert order.status == Order.Status.PENDING


@pytest.mark.django_db
def test_confirm_order_payment_requires_approved_matching_payment():
    customer = User.objects.create_user(email="confpay@example.com", password="Password123!")
    order = _create_order(customer, total_amount="100000.00")

    wrong_amount = Payment.objects.create(
        order=order,
        provider=Payment.Provider.WOMPI,
        reference=f"WRONG-{order.order_number}",
        amount=Decimal("50000.00"),
        currency="COP",
        status=Payment.Status.APPROVED,
    )
    with pytest.raises(InvalidOrderTransitionError):
        confirm_order_payment(order=order, payment=wrong_amount)

    valid_payment = Payment.objects.create(
        order=order,
        provider=Payment.Provider.WOMPI,
        reference=f"VALID-{order.order_number}",
        amount=order.total_amount,
        currency="COP",
        status=Payment.Status.APPROVED,
    )
    updated = confirm_order_payment(order=order, payment=valid_payment, reason="Confirmación válida")
    assert updated.status == Order.Status.PAID
    assert OrderStatusHistory.objects.filter(
        order=order, previous_status=Order.Status.PENDING, new_status=Order.Status.PAID
    ).count() == 1


@pytest.mark.django_db
def test_manual_cancelled_to_refunded_blocked_and_requires_refund_confirm():
    _, mgr_client = _setup_manager()
    customer = User.objects.create_user(email="refguard@example.com", password="Password123!")
    order = _create_order(customer, order_status=Order.Status.CANCELLED)

    # 1. Bloqueado sin RefundRequest
    res_trans_no_req = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/transition/",
        {"status": Order.Status.REFUNDED},
        format="json",
    )
    assert res_trans_no_req.status_code == status.HTTP_400_BAD_REQUEST

    res_confirm_no_req = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/refund-confirm/",
        {"resolution_notes": "Sin solicitud"},
        format="json",
    )
    assert res_confirm_no_req.status_code == status.HTTP_400_BAD_REQUEST

    # 2. Incluso con RefundRequest REQUESTED, /transition/ directo sigue bloqueado
    RefundRequest.objects.create(
        order=order,
        reason="Cancelación de prueba",
        amount=order.total_amount,
        status=RefundRequest.Status.REQUESTED,
    )
    res_trans_with_req = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/transition/",
        {"status": Order.Status.REFUNDED},
        format="json",
    )
    assert res_trans_with_req.status_code == status.HTTP_400_BAD_REQUEST
    order.refresh_from_db()
    assert order.status == Order.Status.CANCELLED

    # 3. Solo /refund-confirm/ completa el reembolso y transiciona a REFUNDED
    res_confirm = mgr_client.post(
        f"/api/orders/admin/{order.order_number}/refund-confirm/",
        {"resolution_notes": "Reembolso procesado"},
        format="json",
    )
    assert res_confirm.status_code == status.HTTP_200_OK
    assert res_confirm.data["status"] == RefundRequest.Status.COMPLETED
    order.refresh_from_db()
    assert order.status == Order.Status.REFUNDED


@pytest.mark.django_db
def test_end_to_end_checkout_payment_and_fulfillment_flow_preserved():
    _, mgr_client = _setup_manager()
    customer = User.objects.create_user(email="e2e@example.com", password="Password123!")
    addr = ShippingAddress.objects.create(
        user=customer,
        recipient_name="Comprador E2E",
        phone="3009990000",
        street_address="Av 68 #10-20",
        city="Bogotá",
    )
    cat = Category.objects.create(name="Chaquetas")
    prod = Product.objects.create(category=cat, name="Chaqueta Cuero", base_price="200000.00")
    var = ProductVariant.objects.create(
        product=prod, sku="CHQ-01", size="L", color="Negro", price="200000.00", stock=3
    )
    cart = Cart.objects.create(user=customer)
    add_item_to_cart(cart=cart, variant_id=var.id, quantity=1)

    cust_client = APIClient()
    cust_client.force_authenticate(user=customer)
    checkout_res = cust_client.post(
        "/api/orders/checkout/",
        {"shipping_address_id": str(addr.id)},
        format="json",
    )
    assert checkout_res.status_code == status.HTTP_201_CREATED
    order_number = checkout_res.data["order_number"]

    init_res = cust_client.post(
        "/api/payments/initiate/",
        {"order_number": order_number, "provider": "fake"},
        format="json",
    )
    assert init_res.status_code == status.HTTP_201_CREATED
    ref = init_res.data["reference"]
    sig = FakePaymentProvider.sign_payload(
        reference=ref, status="APPROVED", amount_in_cents=20000000, currency="COP"
    )
    wh_res = APIClient().post(
        "/api/payments/webhooks/fake/",
        {
            "event_id": f"evt-e2e-{ref}",
            "reference": ref,
            "external_id": init_res.data["external_id"],
            "status": "APPROVED",
            "amount_in_cents": 20000000,
            "currency": "COP",
        },
        format="json",
        HTTP_X_FAKE_SIGNATURE=sig,
    )
    assert wh_res.status_code == status.HTTP_200_OK

    for next_status in [Order.Status.PROCESSING, Order.Status.SHIPPED, Order.Status.DELIVERED]:
        res = mgr_client.post(
            f"/api/orders/admin/{order_number}/transition/",
            {"status": next_status},
            format="json",
        )
        assert res.status_code == status.HTTP_200_OK
        assert res.data["status"] == next_status
