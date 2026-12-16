import pytest
from django.db import IntegrityError
from rest_framework import status
from rest_framework.test import APIClient

from apps.catalog.models import Category, Product, ProductVariant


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
