from decimal import Decimal

import pytest
from rest_framework import status
from rest_framework.test import APIClient

from apps.cart.models import Cart
from apps.cart.services import add_item_to_cart
from apps.catalog.models import Category, Product, ProductVariant
from apps.orders.models import Order, ShippingAddress
from apps.users.models import User


@pytest.mark.django_db
def test_checkout_creates_order_deducts_stock_and_clears_cart():
    user = User.objects.create_user(email="buyer@example.com", password="Password123!")
    category = Category.objects.create(name="Camisetas")
    product = Product.objects.create(category=category, name="Camiseta Pro", base_price="40.00")
    variant = ProductVariant.objects.create(
        product=product, sku="PRO-NEG-M", size="M", color="Negro", price="40.00", stock=5
    )

    cart = Cart.objects.create(user=user)
    add_item_to_cart(cart=cart, variant_id=variant.id, quantity=2)

    client = APIClient()
    client.force_authenticate(user=user)

    addr_res = client.post(
        "/api/orders/addresses/",
        {
            "recipient_name": "Oscar Pérez",
            "phone": "+573001112233",
            "street_address": "Calle 123 #45-67",
            "city": "Bogotá",
            "country": "Colombia",
            "is_default": True,
        },
        format="json",
    )
    assert addr_res.status_code == status.HTTP_201_CREATED
    address_id = addr_res.data["id"]

    checkout_res = client.post(
        "/api/orders/checkout/",
        {"shipping_address_id": address_id, "notes": "Entregar en portería"},
        format="json",
    )
    assert checkout_res.status_code == status.HTTP_201_CREATED
    assert checkout_res.data["status"] == Order.Status.PENDING
    assert Decimal(checkout_res.data["total_amount"]) == Decimal("80.00")
    assert len(checkout_res.data["items"]) == 1
    assert checkout_res.data["items"][0]["sku"] == "PRO-NEG-M"
    assert checkout_res.data["items"][0]["quantity"] == 2

    variant.refresh_from_db()
    assert variant.stock == 3
    assert cart.items.count() == 0

    order_number = checkout_res.data["order_number"]
    detail_res = client.get(f"/api/orders/{order_number}/")
    assert detail_res.status_code == status.HTTP_200_OK
    assert detail_res.data["order_number"] == order_number


@pytest.mark.django_db
def test_checkout_insufficient_stock_rolls_back_and_blocks_other_user_address():
    user_a = User.objects.create_user(email="a@example.com", password="Password123!")
    user_b = User.objects.create_user(email="b@example.com", password="Password123!")
    addr_b = ShippingAddress.objects.create(
        user=user_b,
        recipient_name="User B",
        phone="3000000000",
        street_address="Cra 10 #20-30",
        city="Medellín",
    )
    addr_a = ShippingAddress.objects.create(
        user=user_a,
        recipient_name="User A",
        phone="3111111111",
        street_address="Cra 5 #10-20",
        city="Cali",
    )

    category = Category.objects.create(name="Gorras")
    product = Product.objects.create(category=category, name="Gorra Classic", base_price="25.00")
    variant = ProductVariant.objects.create(
        product=product, sku="GOR-01", size="UNICA", color="Rojo", price="25.00", stock=3
    )

    cart_a = Cart.objects.create(user=user_a)
    add_item_to_cart(cart=cart_a, variant_id=variant.id, quantity=3)

    # Simular reducción de stock por otro comprador antes del checkout
    variant.stock = 1
    variant.save(update_fields=["stock"])

    client = APIClient()
    client.force_authenticate(user=user_a)

    # No puede usar la dirección de user_b
    wrong_addr = client.post(
        "/api/orders/checkout/",
        {"shipping_address_id": str(addr_b.id)},
        format="json",
    )
    assert wrong_addr.status_code == status.HTTP_404_NOT_FOUND

    # Stock insuficiente retorna 400 y no crea la orden ni descuenta stock
    res_fail = client.post(
        "/api/orders/checkout/",
        {"shipping_address_id": str(addr_a.id)},
        format="json",
    )
    assert res_fail.status_code == status.HTTP_400_BAD_REQUEST
    assert Order.objects.count() == 0
    variant.refresh_from_db()
    assert variant.stock == 1
