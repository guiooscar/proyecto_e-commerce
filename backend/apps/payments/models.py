import uuid

from django.db import models


class Payment(models.Model):
    class Provider(models.TextChoices):
        WOMPI = "wompi", "Wompi Colombia"
        FAKE = "fake", "Fake Simulator"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pendiente"
        APPROVED = "APPROVED", "Aprobado"
        DECLINED = "DECLINED", "Rechazado"
        VOIDED = "VOIDED", "Anulado"
        ERROR = "ERROR", "Error"

    class VoidReason(models.TextChoices):
        LOCAL_SUPERSEDED = "LOCAL_SUPERSEDED", "Reemplazado localmente"
        ORDER_CANCELLED = "ORDER_CANCELLED", "Orden cancelada"
        GATEWAY = "GATEWAY", "Anulado por pasarela"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.PROTECT,
        related_name="payments",
        verbose_name="orden",
    )
    provider = models.CharField(
        "proveedor", max_length=30, choices=Provider.choices, db_index=True
    )
    reference = models.CharField("referencia", max_length=64, unique=True)
    external_id = models.CharField(
        "ID externo", max_length=128, blank=True, db_index=True
    )
    amount = models.DecimalField("monto", max_digits=12, decimal_places=2)
    currency = models.CharField("moneda", max_length=10, default="COP")
    status = models.CharField(
        "estado", max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    void_reason = models.CharField(
        "motivo de anulación",
        max_length=32,
        choices=VoidReason.choices,
        blank=True,
        default="",
    )
    needs_reconciliation = models.BooleanField(
        "requiere conciliación", default=False, db_index=True
    )
    reconciliation_notes = models.TextField("notas de conciliación", blank=True)
    checkout_url = models.URLField("URL de pago", max_length=500, blank=True)
    raw_request = models.JSONField("solicitud", default=dict, blank=True)
    raw_response = models.JSONField("respuesta", default=dict, blank=True)
    paid_at = models.DateTimeField("fecha de pago", null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "pago"
        verbose_name_plural = "pagos"
        ordering = ("-created_at",)

    def __str__(self):
        return f"{self.reference} ({self.provider} - {self.status})"


class PaymentWebhookEvent(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.CharField("proveedor", max_length=30, db_index=True)
    event_id = models.CharField("ID del evento", max_length=128)
    event_type = models.CharField("tipo de evento", max_length=64, blank=True)
    payment = models.ForeignKey(
        Payment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="webhook_events",
        verbose_name="pago",
    )
    checksum = models.CharField("checksum", max_length=128, blank=True)
    payload = models.JSONField("payload", default=dict)
    processed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "evento webhook de pago"
        verbose_name_plural = "eventos webhook de pago"
        constraints = [
            models.UniqueConstraint(
                fields=["provider", "event_id"],
                name="unique_provider_webhook_event",
            )
        ]
        ordering = ("-processed_at",)

    def __str__(self):
        return f"{self.provider}:{self.event_id}"
