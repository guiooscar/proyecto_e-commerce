import pytest
from django.core.management import call_command
from django.db import IntegrityError
from rest_framework import status
from rest_framework.test import APIClient

from apps.catalog.models import Category, Product, ProductImage, ProductVariant
from apps.users.models import User


@pytest.mark.django_db
def test_product_variant_unique_size_color_constraint():
    category = Category.objects.create(name="Camisetas")
    product = Product.objects.create(
        category=category, name="Camiseta Básica", base_price="29.90"
    )
    ProductVariant.objects.create(
        product=product, sku="CAM-NEG-M", size="M", color="Negro", price="29.90", stock=10
    )

    with pytest.raises(IntegrityError):
        ProductVariant.objects.create(
            product=product, sku="CAM-NEG-M-2", size="M", color="Negro", price="29.90", stock=5
        )


@pytest.mark.django_db
def test_filter_products_by_size_and_color():
    category = Category.objects.create(name="Pantalones")
    jeans = Product.objects.create(category=category, name="Jeans Slim", base_price="59.90")
    ProductVariant.objects.create(
        product=jeans, sku="JNS-AZ-L", size="L", color="Azul", price="59.90", stock=4
    )

    hoodie_cat = Category.objects.create(name="Buzos")
    hoodie = Product.objects.create(category=hoodie_cat, name="Hoodie Classic", base_price="79.90")
    ProductVariant.objects.create(
        product=hoodie, sku="HD-NEG-M", size="M", color="Negro", price="79.90", stock=8
    )

    client = APIClient()
    res = client.get("/api/catalog/products/?size=L&color=Azul")
    assert res.status_code == status.HTTP_200_OK
    assert res.data["count"] == 1
    assert res.data["results"][0]["name"] == "Jeans Slim"


@pytest.mark.django_db
def test_filter_products_by_parent_category_and_in_stock():
    parent = Category.objects.create(name="Ropa Superior")
    sub = Category.objects.create(name="Polos", parent=parent)
    in_stock_prod = Product.objects.create(category=sub, name="Polo Piqué", base_price="45.00")
    ProductVariant.objects.create(
        product=in_stock_prod, sku="POL-01", size="M", color="Blanco", price="45.00", stock=3
    )
    out_of_stock_prod = Product.objects.create(category=sub, name="Polo Agotado", base_price="45.00")
    ProductVariant.objects.create(
        product=out_of_stock_prod, sku="POL-02", size="M", color="Gris", price="45.00", stock=0
    )

    client = APIClient()
    res_parent = client.get(f"/api/catalog/products/?category={parent.slug}")
    assert res_parent.status_code == status.HTTP_200_OK
    assert res_parent.data["count"] == 2

    res_stock = client.get("/api/catalog/products/?in_stock=true")
    assert res_stock.status_code == status.HTTP_200_OK
    assert res_stock.data["count"] == 1
    assert res_stock.data["results"][0]["name"] == "Polo Piqué"


@pytest.mark.django_db
def test_catalog_manager_image_and_variant_validations():
    call_command("setup_groups")
    from django.contrib.auth.models import Group

    manager = User.objects.create_user(email="manager@example.com", password="Password123!")
    manager.groups.add(Group.objects.get(name="CatalogManager"))

    category = Category.objects.create(name="Chaquetas")
    product_a = Product.objects.create(category=category, name="Chaqueta Denim", base_price="120.00")
    product_b = Product.objects.create(category=category, name="Chaqueta Cuero", base_price="220.00")
    variant_b = ProductVariant.objects.create(
        product=product_b, sku="CHQ-CU-M", size="M", color="Negro", price="220.00", stock=2
    )

    client = APIClient()
    client.force_authenticate(user=manager)

    # Precio y color hexadecimal inválidos
    bad_var = client.post(
        "/api/catalog/variants/",
        {
            "product": str(product_a.id),
            "sku": "CHQ-DN-S",
            "size": "S",
            "color": "Azul",
            "color_hex": "GGGGGG",
            "price": "0.00",
            "stock": 5,
        },
        format="json",
    )
    assert bad_var.status_code == status.HTTP_400_BAD_REQUEST
    assert "price" in bad_var.data
    assert "color_hex" in bad_var.data

    # Duplicado (product, size, color) retorna 400 de forma controlada
    dup_var = client.post(
        "/api/catalog/variants/",
        {
            "product": str(product_b.id),
            "sku": "CHQ-CU-M-2",
            "size": "M",
            "color": "negro",
            "price": "220.00",
            "stock": 1,
        },
        format="json",
    )
    assert dup_var.status_code == status.HTTP_400_BAD_REQUEST

    # Se rechaza una imagen con variante que no corresponde al producto
    bad_img = client.post(
        "/api/catalog/images/",
        {
            "product": str(product_a.id),
            "variant": str(variant_b.id),
            "image_url": "https://example.com/denim.jpg",
            "is_primary": True,
        },
        format="json",
    )
    assert bad_img.status_code == status.HTTP_400_BAD_REQUEST

    # Imágenes principales válidas: la segunda desmarca a la primera
    img1 = client.post(
        "/api/catalog/images/",
        {
            "product": str(product_a.id),
            "image_url": "https://example.com/denim-1.jpg",
            "is_primary": True,
            "order": 1,
        },
        format="json",
    )
    assert img1.status_code == status.HTTP_201_CREATED

    img2 = client.post(
        "/api/catalog/images/",
        {
            "product": str(product_a.id),
            "image_url": "https://example.com/denim-2.jpg",
            "is_primary": True,
            "order": 2,
        },
        format="json",
    )
    assert img2.status_code == status.HTTP_201_CREATED
    assert ProductImage.objects.get(id=img1.data["id"]).is_primary is False
    assert ProductImage.objects.get(id=img2.data["id"]).is_primary is True

    # El gestor puede desactivar y seguir consultando el producto inactivo
    deact = client.patch(
        f"/api/catalog/products/{product_a.slug}/",
        {"is_active": False},
        format="json",
    )
    assert deact.status_code == status.HTTP_200_OK
    assert client.get(f"/api/catalog/products/{product_a.slug}/").status_code == status.HTTP_200_OK

    # El usuario anónimo no puede ver un producto inactivo
    anon = APIClient()
    assert anon.get(f"/api/catalog/products/{product_a.slug}/").status_code == status.HTTP_404_NOT_FOUND
