import pytest
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APIClient


@pytest.mark.django_db
@override_settings(CORS_ALLOWED_ORIGINS=["http://localhost:5173"])
def test_cors_preflight_allows_and_exposes_x_cart_id_for_allowed_origin():
    client = APIClient()

    # Preflight OPTIONS desde el origen de desarrollo de Vite
    preflight = client.options(
        "/api/cart/items/",
        HTTP_ORIGIN="http://localhost:5173",
        HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
        HTTP_ACCESS_CONTROL_REQUEST_HEADERS="authorization,content-type,x-cart-id",
    )
    assert preflight.status_code == status.HTTP_200_OK
    assert preflight["Access-Control-Allow-Origin"] == "http://localhost:5173"
    allowed_headers = preflight["Access-Control-Allow-Headers"].lower()
    assert "x-cart-id" in allowed_headers
    assert "authorization" in allowed_headers

    # GET /api/cart/ real expone el encabezado X-Cart-ID
    res = client.get("/api/cart/", HTTP_ORIGIN="http://localhost:5173")
    assert res.status_code == status.HTTP_200_OK
    assert res["Access-Control-Allow-Origin"] == "http://localhost:5173"
    assert "X-Cart-ID" in res["Access-Control-Expose-Headers"]
    assert "X-Cart-ID" in res

    # Origen no permitido no recibe Access-Control-Allow-Origin
    blocked = client.get("/api/cart/", HTTP_ORIGIN="https://evil.example.com")
    assert blocked.status_code == status.HTTP_200_OK
    assert "Access-Control-Allow-Origin" not in blocked


@pytest.mark.django_db
def test_jwt_login_refresh_and_me_contract():
    client = APIClient()
    reg = client.post(
        "/api/auth/register/",
        {
            "email": "jwt_fe@example.com",
            "password": "StrongPassword123!",
            "first_name": "María",
            "last_name": "López",
        },
        format="json",
    )
    assert reg.status_code == status.HTTP_201_CREATED

    login = client.post(
        "/api/auth/login/",
        {"email": "jwt_fe@example.com", "password": "StrongPassword123!"},
        format="json",
    )
    assert login.status_code == status.HTTP_200_OK
    assert "access" in login.data
    assert "refresh" in login.data

    refreshed = client.post(
        "/api/auth/refresh/",
        {"refresh": login.data["refresh"]},
        format="json",
    )
    assert refreshed.status_code == status.HTTP_200_OK
    new_access = refreshed.data["access"]

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {new_access}")
    me = client.get("/api/auth/me/")
    assert me.status_code == status.HTTP_200_OK
    assert me.data["email"] == "jwt_fe@example.com"
    assert me.data["groups"] == ["Customer"]
