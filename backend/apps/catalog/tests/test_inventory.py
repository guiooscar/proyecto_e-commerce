import pytest
from django.contrib.auth.models import Group
from django.core.management import call_command
from rest_framework import status
from rest_framework.test import APIClient

from apps.catalog.models import Category, InventoryMovement, Product, ProductVariant
from apps.users.models import User


@pytest.mark.django_db
def test_inventory_adjustment_audit_prevents_negative_stock_and_checks_permissions():
    call_command("setup_groups")
    manager = User.objects.create_user(email="inv_mgr@example.com", password="Password123!")
    manager.groups.add(Group.objects.get(name="CatalogManager"))

    customer = User.objects.create_user(email="inv_cust@example.com", password="Password123!")
    customer.groups.add(Group.objects.get(name="Customer"))

    cat = Category.objects.create(name="Pantalones")
    prod = Product.objects.create(category=cat, name="Pantalón Chino", base_price="89.90")
    variant = ProductVariant.objects.create(
        product=prod, sku="CHINO-M-BEI", size="M", color="Beige", price="89.90", stock=5
    )

    # El cliente tiene el acceso bloqueado
    cust_client = APIClient()
    cust_client.force_authenticate(user=customer)
    assert (
        cust_client.post(
            "/api/catalog/inventory/adjust/",
            {
                "variant_id": str(variant.id),
                "movement_type": "IN",
                "quantity_delta": 5,
                "reason": "Intento no autorizado",
            },
            format="json",
        ).status_code
        == status.HTTP_403_FORBIDDEN
    )

    mgr_client = APIClient()
    mgr_client.force_authenticate(user=manager)

    # Entrada positiva
    res_in = mgr_client.post(
        "/api/catalog/inventory/adjust/",
        {
            "variant_id": str(variant.id),
            "movement_type": "IN",
            "quantity_delta": 10,
            "reason": "Ingreso proveedor",
        },
        format="json",
    )
    assert res_in.status_code == status.HTTP_201_CREATED
    assert res_in.data["previous_stock"] == 5
    assert res_in.data["new_stock"] == 15

    # Se impide el stock negativo
    res_neg = mgr_client.post(
        "/api/catalog/inventory/adjust/",
        {
            "variant_id": str(variant.id),
            "movement_type": "OUT",
            "quantity_delta": -20,
            "reason": "Salida excesiva",
        },
        format="json",
    )
    assert res_neg.status_code == status.HTTP_400_BAD_REQUEST
    variant.refresh_from_db()
    assert variant.stock == 15

    # El endpoint de movimientos lista el historial
    res_list = mgr_client.get(f"/api/catalog/inventory/movements/?variant={variant.id}")
    assert res_list.status_code == status.HTTP_200_OK
    assert res_list.data["count"] == 1
    assert InventoryMovement.objects.count() == 1
