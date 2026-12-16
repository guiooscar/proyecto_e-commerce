import uuid

from django.db import models


class NotificationLog(models.Model):
    class EventType(models.TextChoices):
        ORDER_CREATED = "ORDER_CREATED", "Registro de compra"
        PAYMENT_CONFIRMED = "PAYMENT_CONFIRMED", "Confirmación de pago"
        ORDER_PROCESSING = "ORDER_PROCESSING", "Pedido en preparación"
        ORDER_SHIPPED = "ORDER_SHIPPED", "Pedido enviado"
        ORDER_DELIVERED = "ORDER_DELIVERED", "Pedido entregado"
        ORDER_CANCELLED = "ORDER_CANCELLED", "Pedido cancelado"

    class Status(models.TextChoices):
        SENT = "SENT", "Enviado"
        FAILED = "FAILED", "Fallido"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.CASCADE,
        related_name="notifications",
        verbose_name="orden",
    )
    event_type = models.CharField(
        "tipo de evento", max_length=32, choices=EventType.choices, db_index=True
    )
    recipient_email = models.EmailField("correo destinatario")
    subject = models.CharField("asunto", max_length=255)
    status = models.CharField(
        "estado", max_length=16, choices=Status.choices, db_index=True
    )
    error_message = models.TextField("mensaje de error", blank=True)
    sent_at = models.DateTimeField("fecha de envío", null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "registro de notificación"
        verbose_name_plural = "registros de notificaciones"
        constraints = [
            models.UniqueConstraint(
                fields=["order", "event_type"],
                name="unique_order_notification_event",
            )
        ]
        ordering = ("-created_at",)

    def __str__(self):
        return f"{self.order.order_number} - {self.event_type} ({self.status})"
