import uuid
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.catalog.models import ProductVariant


def generate_order_number() -> str:
    date_part = timezone.now().strftime("%Y%m%d")
    random_part = uuid.uuid4().hex[:8].upper()
    return f"ORD-{date_part}-{random_part}"


class ShippingAddress(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="shipping_addresses",
        verbose_name="usuario",
    )
    recipient_name = models.CharField("destinatario", max_length=150)
    phone = models.CharField("teléfono", max_length=30)
    street_address = models.CharField("dirección", max_length=255)
    city = models.CharField("ciudad", max_length=100)
    state = models.CharField("departamento / estado", max_length=100, blank=True)
    postal_code = models.CharField("código postal", max_length=20, blank=True)
    country = models.CharField("país", max_length=80, default="Colombia")
    is_default = models.BooleanField("predeterminada", default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "dirección de envío"
        verbose_name_plural = "direcciones de envío"
        ordering = ("-is_default", "-created_at")

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if self.is_default:
            ShippingAddress.objects.filter(user=self.user, is_default=True).exclude(
                pk=self.pk
            ).update(is_default=False)

    def __str__(self):
        return f"{self.recipient_name} - {self.street_address}, {self.city}"


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pendiente"
        PAID = "PAID", "Pagado"
        PROCESSING = "PROCESSING", "En preparación"
        SHIPPED = "SHIPPED", "Enviado"
        DELIVERED = "DELIVERED", "Entregado"
        CANCELLED = "CANCELLED", "Cancelado"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order_number = models.CharField(
        "número de orden", max_length=32, unique=True, default=generate_order_number, editable=False
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="orders",
        verbose_name="usuario",
    )
    status = models.CharField(
        "estado", max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )

    # Snapshot of shipping address at checkout time
    shipping_recipient_name = models.CharField("destinatario", max_length=150)
    shipping_phone = models.CharField("teléfono", max_length=30)
    shipping_street_address = models.CharField("dirección", max_length=255)
    shipping_city = models.CharField("ciudad", max_length=100)
    shipping_state = models.CharField("departamento / estado", max_length=100, blank=True)
    shipping_postal_code = models.CharField("código postal", max_length=20, blank=True)
    shipping_country = models.CharField("país", max_length=80)

    subtotal = models.DecimalField("subtotal", max_digits=12, decimal_places=2)
    shipping_cost = models.DecimalField(
        "costo de envío", max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    total_amount = models.DecimalField("total", max_digits=12, decimal_places=2)
    notes = models.TextField("notas", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "orden"
        verbose_name_plural = "órdenes"
        ordering = ("-created_at",)

    def __str__(self):
        return f"{self.order_number} ({self.get_status_display()})"


class OrderItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
        verbose_name="orden",
    )
    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.PROTECT,
        related_name="order_items",
        verbose_name="variante",
    )
    product_name = models.CharField("producto", max_length=200)
    sku = models.CharField("SKU", max_length=64)
    size = models.CharField("talla", max_length=16)
    color = models.CharField("color", max_length=50)
    unit_price = models.DecimalField("precio unitario", max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField("cantidad")
    subtotal = models.DecimalField("subtotal", max_digits=12, decimal_places=2)

    class Meta:
        verbose_name = "ítem de orden"
        verbose_name_plural = "ítems de orden"

    def __str__(self):
        return f"{self.quantity}x {self.product_name} ({self.size} - {self.color})"
