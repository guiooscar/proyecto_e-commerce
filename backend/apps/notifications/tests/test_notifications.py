from unittest.mock import patch

import pytest
from django.core import mail

from apps.cart.models import Cart
from apps.cart.services import add_item_to_cart
from apps.catalog.models import Category, Product, ProductVariant
from apps.notifications.models import NotificationLog
from apps.notifications.services import send_order_notification
from apps.orders.models import Order, ShippingAddress
from apps.orders.services import create_order_from_cart, transition_order_status
from apps.payments.models import Payment
from apps.users.models import User


@pytest.mark.django_db(transaction=True)
def test_order_notifications_send_html_text_and_prevent_duplicates():
    user = User.objects.create_user(email="notify@example.com", password="Password123!")
    addr = ShippingAddress.objects.create(
        user=user,
        recipient_name="Carlos Ruiz",
        phone="3009998877",
        street_address="Av 15 #100-20",
        city="Bogotá",
    )
    cat = Category.objects.create(name="Accesorios")
    prod = Product.objects.create(category=cat, name="Bufanda Lana", base_price="45.00")
    var = ProductVariant.objects.create(
        product=prod, sku="BUF-01", size="UNICA", color="Gris", price="45.00", stock=5
    )
    cart = Cart.objects.create(user=user)
    add_item_to_cart(cart=cart, variant_id=var.id, quantity=1)

    order = create_order_from_cart(user=user, shipping_address_id=addr.id)
    assert len(mail.outbox) == 1
    assert order.order_number in mail.outbox[0].subject
    assert len(mail.outbox[0].alternatives) == 1  # Alternativa HTML adjunta

    # Invocar nuevamente para el mismo evento no duplica el correo
    send_order_notification(order=order, event_type=NotificationLog.EventType.ORDER_CREATED)
    assert len(mail.outbox) == 1

    # Transicionar por el ciclo de vida dispara notificaciones distintas
    Payment.objects.create(
        order=order,
        provider=Payment.Provider.FAKE,
        reference=f"PAY-{order.order_number}",
        amount=order.total_amount,
        currency="COP",
        status=Payment.Status.APPROVED,
    )
    transition_order_status(order_number=order.order_number, new_status=Order.Status.PAID)
    transition_order_status(order_number=order.order_number, new_status=Order.Status.PROCESSING)
    transition_order_status(order_number=order.order_number, new_status=Order.Status.SHIPPED)
    transition_order_status(order_number=order.order_number, new_status=Order.Status.DELIVERED)
    assert len(mail.outbox) == 5
    assert NotificationLog.objects.filter(order=order, status=NotificationLog.Status.SENT).count() == 5


@pytest.mark.django_db(transaction=True)
def test_email_failure_does_not_block_checkout_and_logs_error():
    user = User.objects.create_user(email="failmail@example.com", password="Password123!")
    addr = ShippingAddress.objects.create(
        user=user,
        recipient_name="Diana Mora",
        phone="3007776655",
        street_address="Calle 50 #30-10",
        city="Medellín",
    )
    cat = Category.objects.create(name="Sweaters")
    prod = Product.objects.create(category=cat, name="Sweater Tejido", base_price="75.00")
    var = ProductVariant.objects.create(
        product=prod, sku="SWT-01", size="M", color="Azul", price="75.00", stock=4
    )
    cart = Cart.objects.create(user=user)
    add_item_to_cart(cart=cart, variant_id=var.id, quantity=1)

    with patch(
        "apps.notifications.services.EmailMultiAlternatives.send",
        side_effect=RuntimeError("SMTP connection refused"),
    ):
        order = create_order_from_cart(user=user, shipping_address_id=addr.id)

    assert Order.objects.filter(pk=order.pk).exists()
    log = NotificationLog.objects.get(
        order=order, event_type=NotificationLog.EventType.ORDER_CREATED
    )
    assert log.status == NotificationLog.Status.FAILED
    assert "SMTP connection refused" in log.error_message
