from decimal import Decimal

import pytest
from django.contrib.auth.models import Group
from django.core.management import call_command
from rest_framework import status
from rest_framework.test import APIClient

from apps.cart.models import Cart
from apps.cart.services import add_item_to_cart
from apps.catalog.models import Category, InventoryMovement, Product, ProductVariant
from apps.orders.models import Order, RefundRequest, ShippingAddress
from apps.payments.models import Payment
from apps.payments.providers.fake import FakePaymentProvider
from apps.users.models import User


@pytest.mark.django_db
def test_address_crud_and_historical_order_snapshot_immutability():
    user = User.objects.create_user(email="addr_user@example.com", password="Password123!")
    client = APIClient()
    client.force_authenticate(user=user)

    res1 = client.post(
        "/api/orders/addresses/",
        {
            "recipient_name": "Laura Torres",
            "phone": "+573001234567",
            "street_address": "Calle 80 #15-20",
            "city": "Bogotá",
            "is_default": True,
        },
        format="json",
    )
    assert res1.status_code == status.HTTP_201_CREATED
    addr_id = res1.data["id"]

    cat = Category.objects.create(name="Vestidos")
    prod = Product.objects.create(category=cat, name="Vestido Verano", base_price="110.00")
    var = ProductVariant.objects.create(
        product=prod, sku="VES-01", size="S", color="Rojo", price="110.00", stock=4
    )
    cart = Cart.objects.create(user=user)
    add_item_to_cart(cart=cart, variant_id=var.id, quantity=1)

    order_res = client.post(
        "/api/orders/checkout/",
        {"shipping_address_id": addr_id},
        format="json",
    )
    assert order_res.status_code == status.HTTP_201_CREATED
    order_number = order_res.data["order_number"]

    # Editar y luego eliminar la dirección guardada
    patch_res = client.patch(
        f"/api/orders/addresses/{addr_id}/",
        {"street_address": "Carrera 50 #99-10", "city": "Medellín"},
        format="json",
    )
    assert patch_res.status_code == status.HTTP_200_OK
    del_res = client.delete(f"/api/orders/addresses/{addr_id}/")
    assert del_res.status_code == status.HTTP_204_NO_CONTENT
    assert ShippingAddress.objects.filter(id=addr_id).count() == 0

    # La orden conserva la instantánea histórica de la dirección original
    detail = client.get(f"/api/orders/{order_number}/")
    assert detail.status_code == status.HTTP_200_OK
    assert detail.data["shipping_street_address"] == "Calle 80 #15-20"
    assert detail.data["shipping_city"] == "Bogotá"


@pytest.mark.django_db
def test_order_history_isolation_transitions_shipment_and_refund_flow():
    call_command("setup_groups")
    customer_a = User.objects.create_user(email="cust_a@example.com", password="Password123!")
    customer_b = User.objects.create_user(email="cust_b@example.com", password="Password123!")
    order_mgr = User.objects.create_user(email="ord_mgr@example.com", password="Password123!")
    order_mgr.groups.add(Group.objects.get(name="OrderManager"))

    cat = Category.objects.create(name="Camisas")
    prod = Product.objects.create(category=cat, name="Camisa Lino", base_price="95.00")
    var = ProductVariant.objects.create(
        product=prod, sku="CAM-LIN-M", size="M", color="Blanco", price="95.00", stock=5
    )

    addr_a = ShippingAddress.objects.create(
        user=customer_a,
        recipient_name="Cliente A",
        phone="3001112233",
        street_address="Calle 10 #20-30",
        city="Cali",
    )
    cart_a = Cart.objects.create(user=customer_a)
    add_item_to_cart(cart=cart_a, variant_id=var.id, quantity=2)

    client_a = APIClient()
    client_a.force_authenticate(user=customer_a)
    order_res = client_a.post(
        "/api/orders/checkout/",
        {"shipping_address_id": str(addr_a.id)},
        format="json",
    )
    assert order_res.status_code == status.HTTP_201_CREATED
    order_number = order_res.data["order_number"]
    var.refresh_from_db()
    assert var.stock == 3

    # El Cliente B no puede ver ni cancelar la orden del Cliente A
    client_b = APIClient()
    client_b.force_authenticate(user=customer_b)
    assert client_b.get(f"/api/orders/{order_number}/").status_code == status.HTTP_404_NOT_FOUND
    assert (
        client_b.post(
            f"/api/orders/{order_number}/cancel/", {"reason": "Intento ajeno"}, format="json"
        ).status_code
        == status.HTTP_404_NOT_FOUND
    )
    # Un cliente no puede acceder al endpoint administrativo de órdenes
    assert client_a.get("/api/orders/admin/").status_code == status.HTTP_403_FORBIDDEN

    # Pagar la orden mediante el webhook de FakePaymentProvider
    init_pay = client_a.post(
        "/api/payments/initiate/",
        {"order_number": order_number, "provider": "fake"},
        format="json",
    )
    ref = init_pay.data["reference"]
    cents = int(Decimal(init_pay.data["amount"]) * 100)
    sig = FakePaymentProvider.sign_payload(
        reference=ref, status="APPROVED", amount_in_cents=cents, currency="COP"
    )
    APIClient().post(
        "/api/payments/webhooks/fake/",
        {
            "event_id": f"evt-ok-{ref}",
            "reference": ref,
            "external_id": init_pay.data["external_id"],
            "status": "APPROVED",
            "amount_in_cents": cents,
            "currency": "COP",
        },
        format="json",
        HTTP_X_FAKE_SIGNATURE=sig,
    )

    mgr_client = APIClient()
    mgr_client.force_authenticate(user=order_mgr)

    # Transición inválida: PAID -> DELIVERED directo está bloqueado
    bad_trans = mgr_client.post(
        f"/api/orders/admin/{order_number}/transition/",
        {"status": Order.Status.DELIVERED},
        format="json",
    )
    assert bad_trans.status_code == status.HTTP_400_BAD_REQUEST

    # Transición válida PAID -> PROCESSING
    assert (
        mgr_client.post(
            f"/api/orders/admin/{order_number}/transition/",
            {"status": Order.Status.PROCESSING, "reason": "Alistando paquete"},
            format="json",
        ).status_code
        == status.HTTP_200_OK
    )

    # Registrar envío y evento de seguimiento
    ship_res = mgr_client.post(
        f"/api/orders/admin/{order_number}/shipment/",
        {
            "carrier": "Servientrega",
            "tracking_number": "SER-998877",
            "status": "DISPATCHED",
        },
        format="json",
    )
    assert ship_res.status_code == status.HTTP_200_OK

    evt_res = mgr_client.post(
        f"/api/orders/admin/{order_number}/shipment-events/",
        {
            "status": "IN_TRANSIT",
            "description": "En centro de distribución",
            "location": "Bogotá",
        },
        format="json",
    )
    assert evt_res.status_code == status.HTTP_201_CREATED

    # El cliente ve el envío + status_history en el detalle y el historial filtrado
    cust_detail = client_a.get(f"/api/orders/{order_number}/")
    assert cust_detail.data["shipment"]["tracking_number"] == "SER-998877"
    assert len(cust_detail.data["shipment"]["events"]) == 2
    assert len(cust_detail.data["status_history"]) == 3

    hist_res = client_a.get("/api/orders/?status=PROCESSING&ordering=-created_at")
    assert hist_res.status_code == status.HTTP_200_OK
    assert hist_res.data["count"] == 1

    # El admin cancela la orden PROCESSING -> stock restituido una sola vez y RefundRequest creado
    cancel_res = mgr_client.post(
        f"/api/orders/admin/{order_number}/cancel/",
        {"reason": "Cliente solicitó cancelación antes de despacho"},
        format="json",
    )
    assert cancel_res.status_code == status.HTTP_200_OK
    assert cancel_res.data["status"] == Order.Status.CANCELLED
    var.refresh_from_db()
    assert var.stock == 5
    assert (
        InventoryMovement.objects.filter(
            reference=order_number, movement_type=InventoryMovement.MovementType.ORDER_RELEASE
        ).count()
        == 1
    )
    assert RefundRequest.objects.filter(
        order__order_number=order_number, status=RefundRequest.Status.REQUESTED
    ).count() == 1

    # Confirmar reembolso -> la orden pasa a REFUNDED
    ref_res = mgr_client.post(
        f"/api/orders/admin/{order_number}/refund-confirm/",
        {"resolution_notes": "Reembolso aprobado manualmente"},
        format="json",
    )
    assert ref_res.status_code == status.HTTP_200_OK
    assert ref_res.data["status"] == RefundRequest.Status.COMPLETED
    order = Order.objects.get(order_number=order_number)
    assert order.status == Order.Status.REFUNDED
    assert Payment.objects.get(reference=ref).status == Payment.Status.APPROVED


@pytest.mark.django_db
def test_competing_checkouts_prevent_negative_stock():
    user1 = User.objects.create_user(email="race1@example.com", password="Password123!")
    user2 = User.objects.create_user(email="race2@example.com", password="Password123!")
    addr1 = ShippingAddress.objects.create(
        user=user1, recipient_name="U1", phone="3001111111", street_address="Cll 1 #1-1", city="Bogotá"
    )
    addr2 = ShippingAddress.objects.create(
        user=user2, recipient_name="U2", phone="3002222222", street_address="Cll 2 #2-2", city="Bogotá"
    )

    cat = Category.objects.create(name="Calzado")
    prod = Product.objects.create(category=cat, name="Tenis Urban", base_price="180.00")
    var = ProductVariant.objects.create(
        product=prod, sku="TEN-40", size="M", color="Blanco", price="180.00", stock=3
    )

    c1 = Cart.objects.create(user=user1)
    c2 = Cart.objects.create(user=user2)
    add_item_to_cart(cart=c1, variant_id=var.id, quantity=2)
    add_item_to_cart(cart=c2, variant_id=var.id, quantity=2)

    cl1 = APIClient()
    cl1.force_authenticate(user=user1)
    cl2 = APIClient()
    cl2.force_authenticate(user=user2)

    r1 = cl1.post("/api/orders/checkout/", {"shipping_address_id": str(addr1.id)}, format="json")
    r2 = cl2.post("/api/orders/checkout/", {"shipping_address_id": str(addr2.id)}, format="json")

    assert r1.status_code == status.HTTP_201_CREATED
    assert r2.status_code == status.HTTP_400_BAD_REQUEST
    var.refresh_from_db()
    assert var.stock == 1
