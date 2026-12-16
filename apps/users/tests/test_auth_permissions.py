import pytest
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from rest_framework import status
from rest_framework.test import APIClient

from apps.catalog.models import Category

User = get_user_model()


@pytest.mark.django_db
def test_register_assigns_customer_group_and_blocks_catalog_write():
    call_command("setup_groups")
    client = APIClient()

    res = client.post(
        "/api/auth/register/",
        {
            "email": "cliente@tienda.com",
            "first_name": "Ana",
            "last_name": "Pérez",
            "password": "StrongPassword123!",
        },
        format="json",
    )
    assert res.status_code == status.HTTP_201_CREATED
    assert "Customer" in res.data["groups"]

    login_res = client.post(
        "/api/auth/login/",
        {"email": "cliente@tienda.com", "password": "StrongPassword123!"},
        format="json",
    )
    assert login_res.status_code == status.HTTP_200_OK
    access_token = login_res.data["access"]

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")
    cat_res = client.post("/api/catalog/categories/", {"name": "Camisetas"}, format="json")
    assert cat_res.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_admin_group_can_create_category():
    call_command("setup_groups")
    admin_user = User.objects.create_user(email="admin@tienda.com", password="StrongPassword123!")
    admin_group = Group.objects.get(name="Admin")
    admin_user.groups.add(admin_group)

    client = APIClient()
    client.force_authenticate(user=admin_user)

    res = client.post("/api/catalog/categories/", {"name": "Chaquetas"}, format="json")
    assert res.status_code == status.HTTP_201_CREATED
    assert Category.objects.filter(name="Chaquetas").exists()
