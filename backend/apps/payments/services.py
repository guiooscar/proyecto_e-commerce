import uuid

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.notifications.models import NotificationLog
from apps.notifications.services import send_order_notification
from apps.orders.models import Order, OrderStatusHistory

from .models import Payment, PaymentWebhookEvent
from .providers import UnsupportedProviderError, get_payment_provider


class PaymentServiceError(Exception):
    """Error base de dominio para operaciones de pago."""


class OrderNotPayableError(PaymentServiceError):
    """Se lanza cuando la orden no existe o no puede ser pagada."""


class InvalidWebhookSignatureError(PaymentServiceError):
    """Se lanza cuando falla la verificación criptográfica de la firma del webhook."""


class PaymentNotFoundError(PaymentServiceError):
    """Se lanza cuando un webhook referencia un Payment desconocido."""


class PaymentMismatchError(PaymentServiceError):
    """Se lanza cuando el monto, moneda o referencia del webhook no coincide con la orden."""


@transaction.atomic
def initiate_order_payment(
    *,
    user,
    order_number: str,
    provider_name: str | None = None,
    redirect_url: str = "",
) -> Payment:
    """Crea un Payment para una orden pendiente del usuario usando totales verificados en backend."""
    order = (
        Order.objects.select_for_update()
        .filter(order_number=order_number, user=user)
        .first()
    )
    if not order:
        raise OrderNotPayableError("La orden no existe o no pertenece al usuario.")
    if order.status != Order.Status.PENDING:
        raise OrderNotPayableError(
            f"La orden {order.order_number} no está pendiente de pago (estado: {order.status})."
        )

    try:
        provider = get_payment_provider(provider_name)
    except UnsupportedProviderError as exc:
        raise PaymentServiceError(str(exc)) from exc

    currency = getattr(settings, "DEFAULT_CURRENCY", "COP")
    reference = f"{order.order_number}-{uuid.uuid4().hex[:8].upper()}"

    payment = Payment.objects.create(
        order=order,
        provider=provider.name,
        reference=reference,
        amount=order.total_amount,
        currency=currency,
        status=Payment.Status.PENDING,
        raw_request={"order_number": order.order_number, "redirect_url": redirect_url},
    )

    result = provider.initiate_payment(payment=payment, redirect_url=redirect_url)
    payment.external_id = result.external_id
    payment.checkout_url = result.checkout_url
    payment.raw_response = result.raw_response
    payment.save(update_fields=["external_id", "checkout_url", "raw_response", "updated_at"])
    return payment


@transaction.atomic
def process_payment_webhook(
    *, provider_name: str, payload: dict, headers: dict
) -> tuple[Payment | None, bool]:
    """
    Valida, verifica idempotencia, contrasta montos/moneda/referencia
    y actualiza los estados de Payment y Order desde un webhook auténtico del proveedor.
    Retorna (payment, processed_now).
    """
    try:
        provider = get_payment_provider(provider_name)
    except UnsupportedProviderError as exc:
        raise PaymentServiceError(str(exc)) from exc

    if not provider.verify_webhook(payload=payload, headers=headers):
        raise InvalidWebhookSignatureError("Firma criptográfica de webhook inválida.")

    event = provider.parse_webhook(payload=payload, headers=headers)
    if not event.event_id or not event.reference:
        raise PaymentServiceError("El evento webhook no contiene event_id o reference.")

    try:
        webhook_event, created = PaymentWebhookEvent.objects.get_or_create(
            provider=provider.name,
            event_id=event.event_id,
            defaults={
                "event_type": event.event_type,
                "checksum": event.checksum,
                "payload": event.raw_payload,
            },
        )
    except IntegrityError:
        existing = PaymentWebhookEvent.objects.select_related("payment").get(
            provider=provider.name, event_id=event.event_id
        )
        return existing.payment, False

    if not created:
        return webhook_event.payment, False

    payment = (
        Payment.objects.select_for_update()
        .select_related("order")
        .filter(reference=event.reference, provider=provider.name)
        .first()
    )
    if not payment:
        raise PaymentNotFoundError(f"Pago no encontrado para referencia '{event.reference}'.")

    expected_cents = int((payment.amount * 100).to_integral_value())
    if (
        event.currency.upper() != payment.currency.upper()
        or event.amount_in_cents != expected_cents
        or payment.amount != payment.order.total_amount
    ):
        raise PaymentMismatchError(
            "Inconsistencia entre el monto/moneda del webhook y el pedido registrado."
        )

    payment.status = event.status
    if event.external_id:
        payment.external_id = event.external_id
    payment.raw_response = event.raw_payload

    update_fields = ["status", "external_id", "raw_response", "updated_at"]
    if event.status == Payment.Status.APPROVED and not payment.paid_at:
        payment.paid_at = timezone.now()
        update_fields.append("paid_at")

    payment.save(update_fields=update_fields)

    if event.status == Payment.Status.APPROVED and payment.order.status == Order.Status.PENDING:
        payment.order.status = Order.Status.PAID
        payment.order.save(update_fields=["status", "updated_at"])
        OrderStatusHistory.objects.create(
            order=payment.order,
            previous_status=Order.Status.PENDING,
            new_status=Order.Status.PAID,
            reason=f"Pago confirmado vía {provider.name} ({payment.reference})",
        )
        send_order_notification(
            order=payment.order,
            event_type=NotificationLog.EventType.PAYMENT_CONFIRMED,
        )

    webhook_event.payment = payment
    webhook_event.save(update_fields=["payment"])
    return payment, True
