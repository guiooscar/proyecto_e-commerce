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
        PENDING = "PENDING", "Pendiente de pago"
        PAID = "PAID", "Pago confirmado"
        PROCESSING = "PROCESSING", "En preparación"
        SHIPPED = "SHIPPED", "Enviado"
        DELIVERED = "DELIVERED", "Entregado"
        CANCELLED = "CANCELLED", "Cancelado"
        REFUNDED = "REFUNDED", "Reembolsado"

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

    # Instantánea de la dirección de envío al momento del checkout
    shipping_recipient_name = models.CharField("destinatario", max_length=150)
    shipping_phone = models.CharField("teléfono", max_length=30)
    shipping_street_address = models.CharField("dirección", max_length=255)
    shipping_city = models.CharField("ciudad", max_length=100)
    shipping_state = models.CharField("departamento / estado", max_length=100, blank=True)
    shipping_postal_code = models.CharField("código postal", max_length=20, blank=True)
    shipping_country = models.CharField("país", max_length=80)

    subtotal = models.DecimalField("subtotal", max_digits=12, decimal_places=2)
    discount_amount = models.DecimalField(
        "descuento", max_digits=12, decimal_places=2, default=Decimal("0.00")
    )
    shipping_cost = models.DecimalField(
        "costo de envío", max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    total_amount = models.DecimalField("total", max_digits=12, decimal_places=2)
    stock_restored = models.BooleanField("inventario restituido", default=False)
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


class OrderStatusHistory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="status_history",
        verbose_name="orden",
    )
    previous_status = models.CharField(
        "estado anterior", max_length=20, choices=Order.Status.choices, blank=True
    )
    new_status = models.CharField(
        "nuevo estado", max_length=20, choices=Order.Status.choices
    )
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_status_changes",
        verbose_name="usuario responsable",
    )
    reason = models.CharField("motivo", max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "historial de estado"
        verbose_name_plural = "historial de estados"
        ordering = ("created_at",)

    def __str__(self):
        return f"{self.order.order_number}: {self.previous_status or 'INIT'} -> {self.new_status}"


class Shipment(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pendiente de despacho"
        DISPATCHED = "DISPATCHED", "Despachado"
        IN_TRANSIT = "IN_TRANSIT", "En tránsito"
        DELIVERED = "DELIVERED", "Entregado"
        ISSUE = "ISSUE", "Con novedad"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.OneToOneField(
        Order,
        on_delete=models.CASCADE,
        related_name="shipment",
        verbose_name="orden",
    )
    carrier = models.CharField("transportadora", max_length=120)
    tracking_number = models.CharField(
        "número de guía", max_length=120, blank=True, db_index=True
    )
    status = models.CharField(
        "estado del envío", max_length=24, choices=Status.choices, default=Status.PENDING
    )
    dispatched_at = models.DateTimeField("fecha de despacho", null=True, blank=True)
    delivered_at = models.DateTimeField("fecha de entrega", null=True, blank=True)
    notes = models.TextField("notas", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "envío"
        verbose_name_plural = "envíos"

    def __str__(self):
        return f"Envío {self.order.order_number} ({self.carrier})"


class ShipmentEvent(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    shipment = models.ForeignKey(
        Shipment,
        on_delete=models.CASCADE,
        related_name="events",
        verbose_name="envío",
    )
    status = models.CharField(
        "estado", max_length=24, choices=Shipment.Status.choices
    )
    description = models.CharField("novedad / descripción", max_length=255)
    location = models.CharField("ubicación", max_length=120, blank=True)
    occurred_at = models.DateTimeField("fecha del evento", default=timezone.now)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="shipment_events",
        verbose_name="registrado por",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "novedad de envío"
        verbose_name_plural = "novedades de envío"
        ordering = ("occurred_at",)

    def __str__(self):
        return f"{self.shipment.order.order_number} - {self.description}"


class RefundRequest(models.Model):
    class Status(models.TextChoices):
        REQUESTED = "REQUESTED", "Solicitado"
        APPROVED = "APPROVED", "Aprobado"
        REJECTED = "REJECTED", "Rechazado"
        COMPLETED = "COMPLETED", "Completado"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(
        Order,
        on_delete=models.PROTECT,
        related_name="refund_requests",
        verbose_name="orden",
    )
    payment = models.ForeignKey(
        "payments.Payment",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="refund_requests",
        verbose_name="pago",
    )
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="requested_refunds",
        verbose_name="solicitado por",
    )
    reason = models.TextField("motivo")
    amount = models.DecimalField("monto", max_digits=12, decimal_places=2)
    status = models.CharField(
        "estado", max_length=20, choices=Status.choices, default=Status.REQUESTED, db_index=True
    )
    processed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="processed_refunds",
        verbose_name="procesado por",
    )
    processed_at = models.DateTimeField("fecha de procesamiento", null=True, blank=True)
    resolution_notes = models.TextField("notas de resolución", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "solicitud de reembolso"
        verbose_name_plural = "solicitudes de reembolso"
        ordering = ("-created_at",)

    def __str__(self):
        return f"Reembolso {self.order.order_number} ({self.status})"
