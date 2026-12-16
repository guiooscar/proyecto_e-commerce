from decimal import Decimal
from unittest.mock import patch

import pytest
from django.core.cache import cache
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from apps.cart.models import Cart
from apps.cart.services import add_item_to_cart
from apps.catalog.models import Category, Product, ProductVariant
from apps.orders.models import Order, ShippingAddress
from apps.payments.models import Payment
from apps.payments.providers.fake import FakePaymentProvider
from apps.users.models import User


@pytest.mark.django_db
def test_invalid_jwt_and_anonymous_cannot_hijack_authenticated_cart():
    user = User.objects.create_user(email="owner@example.com", password="Password123!")
    cat = Category.objects.create(name="Camisetas")
    prod = Product.objects.create(category=cat, name="Camiseta Sec", base_price="50.00")
    var = ProductVariant.objects.create(
        product=prod, sku="SEC-01", size="M", color="Negro", price="50.00", stock=5
    )

    user_cart = Cart.objects.create(user=user)
    add_item_to_cart(cart=user_cart, variant_id=var.id, quantity=2)

    # JWT inválido retorna 401
    bad_jwt_client = APIClient()
    bad_jwt_client.credentials(HTTP_AUTHORIZATION="Bearer invalid.token.here")
    assert bad_jwt_client.get("/api/auth/me/").status_code == status.HTTP_401_UNAUTHORIZED

    # Usuario anónimo que envía el UUID del carrito de un usuario autenticado recibe un carrito anónimo vacío nuevo
    anon = APIClient()
    res = anon.get("/api/cart/", HTTP_X_CART_ID=str(user_cart.id))
    assert res.status_code == status.HTTP_200_OK
    assert res.data["id"] != str(user_cart.id)
    assert res.data["total_items"] == 0


@pytest.mark.django_db
@override_settings(ALLOW_FAKE_PAYMENT_PROVIDER=False)
def test_fake_payment_provider_blocked_when_disabled():
    user = User.objects.create_user(email="prod_user@example.com", password="Password123!")
    order = Order.objects.create(
        user=user,
        shipping_recipient_name="Prod User",
        shipping_phone="3001234567",
        shipping_street_address="Cra 1 #2-3",
        shipping_city="Bogotá",
        shipping_country="Colombia",
        subtotal=Decimal("50000.00"),
        total_amount=Decimal("50000.00"),
    )

    client = APIClient()
    client.force_authenticate(user=user)
    res_init = client.post(
        "/api/payments/initiate/",
        {"order_number": order.order_number, "provider": "fake"},
        format="json",
    )
    assert res_init.status_code == status.HTTP_400_BAD_REQUEST

    res_wh = APIClient().post(
        "/api/payments/webhooks/fake/",
        {"reference": "fake-ref", "status": "APPROVED", "amount_in_cents": 5000000, "currency": "COP"},
        format="json",
    )
    assert res_wh.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_cross_order_payment_and_duplicate_checkout_prevented():
    user = User.objects.create_user(email="multi@example.com", password="Password123!")
    addr = ShippingAddress.objects.create(
        user=user,
        recipient_name="Multi",
        phone="3001234567",
        street_address="Calle 1 #2-3",
        city="Bogotá",
    )
    cat = Category.objects.create(name="Pantalones")
    prod = Product.objects.create(category=cat, name="Jean Sec", base_price="100.00")
    var = ProductVariant.objects.create(
        product=prod, sku="JSEC-01", size="M", color="Azul", price="100.00", stock=5
    )

    cart = Cart.objects.create(user=user)
    add_item_to_cart(cart=cart, variant_id=var.id, quantity=1)

    client = APIClient()
    client.force_authenticate(user=user)

    # El primer checkout tiene éxito; la repetición inmediata retorna 400 (carrito vacío)
    r1 = client.post("/api/orders/checkout/", {"shipping_address_id": str(addr.id)}, format="json")
    r2 = client.post("/api/orders/checkout/", {"shipping_address_id": str(addr.id)}, format="json")
    assert r1.status_code == status.HTTP_201_CREATED
    assert r2.status_code == status.HTTP_400_BAD_REQUEST
    assert Order.objects.filter(user=user).count() == 1

    # La segunda orden permanece en PENDING cuando se aprueba el pago de la primera orden
    order_a = Order.objects.get(order_number=r1.data["order_number"])
    order_b = Order.objects.create(
        user=user,
        shipping_recipient_name="Multi",
        shipping_phone="3001234567",
        shipping_street_address="Calle 1 #2-3",
        shipping_city="Bogotá",
        shipping_country="Colombia",
        subtotal=Decimal("100.00"),
        total_amount=Decimal("100.00"),
    )
    init_a = client.post(
        "/api/payments/initiate/",
        {"order_number": order_a.order_number, "provider": "fake"},
        format="json",
    )
    ref_a = init_a.data["reference"]
    sig = FakePaymentProvider.sign_payload(
        reference=ref_a, status="APPROVED", amount_in_cents=10000, currency="COP"
    )
    APIClient().post(
        "/api/payments/webhooks/fake/",
        {
            "event_id": f"evt-{ref_a}",
            "reference": ref_a,
            "external_id": init_a.data["external_id"],
            "status": "APPROVED",
            "amount_in_cents": 10000,
            "currency": "COP",
        },
        format="json",
        HTTP_X_FAKE_SIGNATURE=sig,
    )

    order_a.refresh_from_db()
    order_b.refresh_from_db()
    assert order_a.status == Order.Status.PAID
    assert order_b.status == Order.Status.PENDING
    assert Payment.objects.filter(order=order_b).count() == 0


@pytest.mark.django_db
def test_auth_login_rate_limiting():
    cache.clear()
    User.objects.create_user(email="throttle@example.com", password="Password123!")
    client = APIClient()

    with patch.dict(ScopedRateThrottle.THROTTLE_RATES, {"auth": "2/minute"}):
        r1 = client.post(
            "/api/auth/login/",
            {"email": "throttle@example.com", "password": "wrong"},
            format="json",
        )
        r2 = client.post(
            "/api/auth/login/",
            {"email": "throttle@example.com", "password": "wrong"},
            format="json",
        )
        r3 = client.post(
            "/api/auth/login/",
            {"email": "throttle@example.com", "password": "wrong"},
            format="json",
        )
        assert r1.status_code == status.HTTP_401_UNAUTHORIZED
        assert r2.status_code == status.HTTP_401_UNAUTHORIZED
        assert r3.status_code == status.HTTP_429_TOO_MANY_REQUESTS
