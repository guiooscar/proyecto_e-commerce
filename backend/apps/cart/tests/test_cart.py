import pytest
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient

from apps.cart.models import Cart
from apps.catalog.models import Category, Product, ProductVariant

User = get_user_model()


@pytest.fixture
def clothing_variant():
    category = Category.objects.create(name="Camisas")
    product = Product.objects.create(
        category=category, name="Camisa Oxford", base_price="45.00"
    )
    return ProductVariant.objects.create(
        product=product,
        sku="OXF-BLA-M",
        size="M",
        color="Blanco",
        price="45.00",
        stock=5,
    )


@pytest.mark.django_db
def test_anonymous_cart_add_update_stock_validation_and_delete(clothing_variant):
    client = APIClient()

    # Agregar 2 ítems -> crea un carrito anónimo
    res = client.post(
        "/api/cart/items/",
        {"variant_id": str(clothing_variant.id), "quantity": 2},
        format="json",
    )
    assert res.status_code == status.HTTP_201_CREATED
    cart_id = res.data["id"]
    assert res.data["total_items"] == 2
    assert res.data["total_amount"] == "90.00"

    item_id = res.data["items"][0]["id"]

    # Intento de superar el stock disponible (stock=5)
    over_res = client.patch(
        f"/api/cart/items/{item_id}/",
        {"quantity": 6},
        format="json",
        HTTP_X_CART_ID=cart_id,
    )
    assert over_res.status_code == status.HTTP_400_BAD_REQUEST

    # Actualizar a 0 elimina el ítem
    zero_res = client.patch(
        f"/api/cart/items/{item_id}/",
        {"quantity": 0},
        format="json",
        HTTP_X_CART_ID=cart_id,
    )
    assert zero_res.status_code == status.HTTP_200_OK
    assert zero_res.data["total_items"] == 0


@pytest.mark.django_db
def test_merge_anonymous_cart_on_login_caps_at_stock(clothing_variant):
    user = User.objects.create_user(email="comprador@tienda.com", password="StrongPassword123!")
    user_cart = Cart.objects.create(user=user)
    user_cart.items.create(variant=clothing_variant, quantity=3)

    client = APIClient()
    anon_res = client.post(
        "/api/cart/items/",
        {"variant_id": str(clothing_variant.id), "quantity": 4},
        format="json",
    )
    assert anon_res.status_code == status.HTTP_201_CREATED
    anon_cart_id = anon_res.data["id"]

    # Iniciar sesión con X-Cart-ID dispara la fusión (3 + 4 = 7, limitado a stock=5)
    login_res = client.post(
        "/api/auth/login/",
        {"email": "comprador@tienda.com", "password": "StrongPassword123!"},
        format="json",
        HTTP_X_CART_ID=anon_cart_id,
    )
    assert login_res.status_code == status.HTTP_200_OK
    assert not Cart.objects.filter(id=anon_cart_id).exists()

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_res.data['access']}")
    cart_res = client.get("/api/cart/")
    assert cart_res.status_code == status.HTTP_200_OK
    assert cart_res.data["total_items"] == 5
    assert cart_res.data["total_amount"] == "225.00"
