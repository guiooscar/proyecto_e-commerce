import logging
import uuid

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.orders.models import Order
from apps.orders.services import (
    confirm_order_payment,
    register_unplanned_payment_refund,
)

from .models import Payment, PaymentWebhookEvent
from .providers import UnsupportedProviderError, get_payment_provider

logger = logging.getLogger(__name__)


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


class InvalidPaymentTransitionError(PaymentServiceError):
    """Se lanza cuando una transición de estado de Payment no está permitida."""


ALLOWED_PAYMENT_TRANSITIONS: dict[str, set[str]] = {
    Payment.Status.PENDING: {
        Payment.Status.PENDING,
        Payment.Status.APPROVED,
        Payment.Status.DECLINED,
        Payment.Status.VOIDED,
        Payment.Status.ERROR,
    },
    Payment.Status.APPROVED: {Payment.Status.APPROVED},
    Payment.Status.DECLINED: {Payment.Status.DECLINED},
    Payment.Status.VOIDED: {Payment.Status.VOIDED},
    Payment.Status.ERROR: {Payment.Status.ERROR},
}


def is_payment_transition_allowed(current_status: str, new_status: str) -> bool:
    return new_status in ALLOWED_PAYMENT_TRANSITIONS.get(current_status, set())


@transaction.atomic
def initiate_order_payment(
    *,
    user,
    order_number: str,
    provider_name: str | None = None,
    redirect_url: str = "",
) -> Payment:
    """Crea o reutiliza un Payment PENDING para una orden pendiente evitando cobros duplicados."""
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

    existing_payments = list(
        Payment.objects.select_for_update()
        .filter(order=order)
        .order_by("-created_at")
    )
    if any(p.status == Payment.Status.APPROVED for p in existing_payments):
        raise OrderNotPayableError(
            f"La orden {order.order_number} ya tiene un pago aprobado."
        )

    try:
        provider = get_payment_provider(provider_name)
    except UnsupportedProviderError as exc:
        raise PaymentServiceError(str(exc)) from exc

    currency = getattr(settings, "DEFAULT_CURRENCY", "COP")
    pending_payments = [p for p in existing_payments if p.status == Payment.Status.PENDING]
    reusable_payment = next(
        (
            p
            for p in pending_payments
            if p.provider == provider.name
            and p.amount == order.total_amount
            and p.currency == currency
        ),
        None,
    )

    if reusable_payment:
        other_pending_ids = [
            p.id for p in pending_payments if p.id != reusable_payment.id
        ]
        if other_pending_ids:
            Payment.objects.filter(id__in=other_pending_ids).update(
                status=Payment.Status.VOIDED,
                void_reason=Payment.VoidReason.LOCAL_SUPERSEDED,
                updated_at=timezone.now(),
            )
        previous_redirect = (reusable_payment.raw_request or {}).get("redirect_url", "")
        if redirect_url != previous_redirect:
            result = provider.initiate_payment(
                payment=reusable_payment, redirect_url=redirect_url
            )
            reusable_payment.checkout_url = result.checkout_url
            reusable_payment.raw_request = {
                "order_number": order.order_number,
                "redirect_url": redirect_url,
            }
            reusable_payment.raw_response = result.raw_response
            reusable_payment.save(
                update_fields=["checkout_url", "raw_request", "raw_response", "updated_at"]
            )
        return reusable_payment

    if pending_payments:
        Payment.objects.filter(id__in=[p.id for p in pending_payments]).update(
            status=Payment.Status.VOIDED,
            void_reason=Payment.VoidReason.LOCAL_SUPERSEDED,
            updated_at=timezone.now(),
        )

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


def _flag_reconciliation(*, payment: Payment, note: str) -> None:
    timestamp = timezone.now().isoformat()
    entry = f"[{timestamp}] {note.strip()}"
    payment.needs_reconciliation = True
    payment.reconciliation_notes = (
        f"{payment.reconciliation_notes}\n{entry}".strip()
        if payment.reconciliation_notes
        else entry
    )
    payment.save(update_fields=["needs_reconciliation", "reconciliation_notes", "updated_at"])


def _save_payment_webhook_update(
    *, payment: Payment, event, approved: bool = False, void_reason: str | None = None
) -> None:
    payment.status = event.status
    if event.external_id:
        payment.external_id = event.external_id
    payment.raw_response = event.raw_payload

    update_fields = ["status", "external_id", "raw_response", "updated_at"]
    if void_reason is not None:
        payment.void_reason = void_reason
        update_fields.append("void_reason")
    if approved and not payment.paid_at:
        payment.paid_at = timezone.now()
        update_fields.append("paid_at")
    payment.save(update_fields=update_fields)


@transaction.atomic
def process_payment_webhook(
    *, provider_name: str, payload: dict, headers: dict
) -> tuple[Payment | None, bool]:
    """
    Valida, verifica idempotencia, aplica la máquina de estados de Payment/Order
    y registra reembolsos automáticos ante pagos tardíos o cobros duplicados.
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

    order_id = (
        Payment.objects.filter(reference=event.reference, provider=provider.name)
        .values_list("order_id", flat=True)
        .first()
    )
    if not order_id:
        raise PaymentNotFoundError(f"Pago no encontrado para referencia '{event.reference}'.")

    # Orden canónico de bloqueo: Order -> Payment.
    order = Order.objects.select_for_update().get(pk=order_id)
    payment = (
        Payment.objects.select_for_update()
        .filter(reference=event.reference, provider=provider.name)
        .first()
    )
    if not payment:
        raise PaymentNotFoundError(f"Pago no encontrado para referencia '{event.reference}'.")

    expected_cents = int((payment.amount * 100).to_integral_value())
    if (
        event.currency.upper() != payment.currency.upper()
        or event.amount_in_cents != expected_cents
        or payment.amount != order.total_amount
    ):
        raise PaymentMismatchError(
            "Inconsistencia entre el monto/moneda del webhook y el pedido registrado."
        )

    # Regla A: un pago ya APPROVED es inmutable frente a webhooks retrasados o repetidos.
    if payment.status == Payment.Status.APPROVED:
        if event.status != Payment.Status.APPROVED:
            logger.warning(
                "Webhook retrasado ignorado para pago APPROVED (reference=%s, incoming=%s, event_id=%s)",
                payment.reference,
                event.status,
                event.event_id,
            )
        webhook_event.payment = payment
        webhook_event.save(update_fields=["payment"])
        return payment, False

    # Regla B: captura APPROVED sobre pago PENDING o VOIDED.
    if event.status == Payment.Status.APPROVED and payment.status in {
        Payment.Status.PENDING,
        Payment.Status.VOIDED,
    }:
        # A2: solo se acepta captura APPROVED sobre VOIDED si fue una anulación local
        # (reemplazo o cancelación ya aplicada). Si fue anulado por la pasarela (o motivo
        # desconocido), no se promueve automáticamente y se marca para conciliación.
        if payment.status == Payment.Status.VOIDED and (
            payment.void_reason
            not in {
                Payment.VoidReason.LOCAL_SUPERSEDED,
                Payment.VoidReason.ORDER_CANCELLED,
            }
            or (
                payment.void_reason == Payment.VoidReason.ORDER_CANCELLED
                and order.status == Order.Status.PENDING
            )
        ):
            _flag_reconciliation(
                payment=payment,
                note=(
                    f"Webhook APPROVED recibido sobre pago VOIDED "
                    f"(void_reason={payment.void_reason or 'UNKNOWN'}, event_id={event.event_id}). "
                    f"Requiere conciliación manual con la pasarela."
                ),
            )
            logger.warning(
                "Webhook APPROVED bloqueado sobre pago VOIDED; marcado para conciliación "
                "(reference=%s, void_reason=%s, event_id=%s)",
                payment.reference,
                payment.void_reason,
                event.event_id,
            )
            webhook_event.payment = payment
            webhook_event.save(update_fields=["payment"])
            return payment, False

        other_approved = (
            Payment.objects.select_for_update()
            .filter(order=order, status=Payment.Status.APPROVED)
            .exclude(pk=payment.pk)
            .order_by("paid_at", "created_at")
            .first()
        )
        _save_payment_webhook_update(payment=payment, event=event, approved=True)

        if order.status == Order.Status.PENDING and other_approved is None:
            Payment.objects.filter(
                order=order, status=Payment.Status.PENDING
            ).exclude(pk=payment.pk).update(
                status=Payment.Status.VOIDED,
                void_reason=Payment.VoidReason.LOCAL_SUPERSEDED,
                updated_at=timezone.now(),
            )
            confirm_order_payment(
                order=order,
                payment=payment,
                reason=f"Pago confirmado vía {provider.name} ({payment.reference})",
            )
        elif order.status == Order.Status.PENDING and other_approved is not None:
            Payment.objects.filter(
                order=order, status=Payment.Status.PENDING
            ).exclude(pk=payment.pk).update(
                status=Payment.Status.VOIDED,
                void_reason=Payment.VoidReason.LOCAL_SUPERSEDED,
                updated_at=timezone.now(),
            )
            if other_approved.amount == order.total_amount:
                order = confirm_order_payment(
                    order=order,
                    payment=other_approved,
                    reason=(
                        f"Pago principal conciliado ({other_approved.reference}) "
                        f"ante cobro duplicado ({payment.reference})"
                    ),
                )
            else:
                _flag_reconciliation(
                    payment=payment,
                    note=(
                        f"Orden PENDING con pago previo {other_approved.reference} "
                        f"(monto={other_approved.amount}) distinto al total ({order.total_amount})."
                    ),
                )
            logger.warning(
                "Cobro duplicado detectado en orden PENDING con pago previo APPROVED "
                "(order=%s, primary=%s, duplicate=%s)",
                order.order_number,
                other_approved.reference,
                payment.reference,
            )
            register_unplanned_payment_refund(
                order=order,
                payment=payment,
                reason=(
                    f"Cobro duplicado vía {provider.name} ({payment.reference}) sobre orden "
                    f"con pago principal ({other_approved.reference})."
                ),
            )
        elif order.status in {Order.Status.CANCELLED, Order.Status.REFUNDED}:
            logger.warning(
                "Pago aprobado tardíamente tras orden %s (order=%s, reference=%s)",
                order.status,
                order.order_number,
                payment.reference,
            )
            register_unplanned_payment_refund(
                order=order,
                payment=payment,
                reason=(
                    f"Pago aprobado tardíamente vía {provider.name} ({payment.reference}) "
                    f"tras orden en estado {order.status}."
                ),
            )
        else:
            logger.warning(
                "Cobro duplicado detectado en orden ya pagada (order=%s, reference=%s)",
                order.order_number,
                payment.reference,
            )
            register_unplanned_payment_refund(
                order=order,
                payment=payment,
                reason=(
                    f"Cobro duplicado vía {provider.name} ({payment.reference}) sobre orden "
                    f"ya pagada ({other_approved.reference if other_approved else order.status})."
                ),
            )

        webhook_event.payment = payment
        webhook_event.save(update_fields=["payment"])
        return payment, True

    # Regla C: transiciones no-APPROVED o desde estados terminales (DECLINED, ERROR, VOIDED).
    if not is_payment_transition_allowed(payment.status, event.status):
        logger.warning(
            "Transición de pago bloqueada (reference=%s, current=%s, incoming=%s, event_id=%s)",
            payment.reference,
            payment.status,
            event.status,
            event.event_id,
        )
        webhook_event.payment = payment
        webhook_event.save(update_fields=["payment"])
        return payment, False

    if payment.status == event.status and payment.status != Payment.Status.PENDING:
        webhook_event.payment = payment
        webhook_event.save(update_fields=["payment"])
        return payment, False

    void_reason = (
        Payment.VoidReason.GATEWAY if event.status == Payment.Status.VOIDED else None
    )
    _save_payment_webhook_update(
        payment=payment, event=event, approved=False, void_reason=void_reason
    )
    webhook_event.payment = payment
    webhook_event.save(update_fields=["payment"])
    return payment, True
