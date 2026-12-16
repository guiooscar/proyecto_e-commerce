import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone

from .models import NotificationLog

logger = logging.getLogger(__name__)

EVENT_MESSAGES = {
    NotificationLog.EventType.ORDER_CREATED: (
        "Confirmación de registro de pedido",
        "Hemos registrado tu pedido correctamente.",
    ),
    NotificationLog.EventType.PAYMENT_CONFIRMED: (
        "Confirmación de pago recibido",
        "Tu pago ha sido confirmado exitosamente.",
    ),
    NotificationLog.EventType.ORDER_PROCESSING: (
        "Tu pedido está en preparación",
        "Estamos alistando tus prendas para el despacho.",
    ),
    NotificationLog.EventType.ORDER_SHIPPED: (
        "Tu pedido ha sido enviado",
        "Tu pedido ya salió hacia tu dirección de entrega.",
    ),
    NotificationLog.EventType.ORDER_DELIVERED: (
        "Tu pedido ha sido entregado",
        "Confirmamos la entrega de tu pedido.",
    ),
    NotificationLog.EventType.ORDER_CANCELLED: (
        "Tu pedido ha sido cancelado",
        "Tu pedido ha sido cancelado.",
    ),
}


def send_order_notification(*, order, event_type: str) -> NotificationLog:
    """
    Envía un correo HTML + texto para un evento del ciclo de vida del pedido sin duplicar
    notificaciones enviadas previamente y sin fallar al invocador ante errores SMTP.
    """
    existing = NotificationLog.objects.filter(order=order, event_type=event_type).first()
    if existing and existing.status == NotificationLog.Status.SENT:
        return existing

    title, headline = EVENT_MESSAGES.get(
        event_type, ("Actualización de pedido", "Tu pedido ha sido actualizado.")
    )
    subject = f"{title} - {order.order_number}"
    recipient = order.user.email
    shipment = getattr(order, "shipment", None)

    context = {
        "order": order,
        "shipment": shipment,
        "subject": subject,
        "headline": headline,
        "event_type": event_type,
    }
    text_body = render_to_string("notifications/order_notification.txt", context)
    html_body = render_to_string("notifications/order_notification.html", context)

    log_entry = existing or NotificationLog(
        order=order,
        event_type=event_type,
        recipient_email=recipient,
        subject=subject,
        status=NotificationLog.Status.FAILED,
    )

    try:
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "no-reply@ecommerce.local"),
            to=[recipient],
        )
        msg.attach_alternative(html_body, "text/html")
        msg.send(fail_silently=False)
        log_entry.status = NotificationLog.Status.SENT
        log_entry.error_message = ""
        log_entry.sent_at = timezone.now()
    except Exception as exc:  # pragma: no cover - captura defensiva de errores
        logger.exception("Error enviando notificación %s para %s", event_type, order.order_number)
        log_entry.status = NotificationLog.Status.FAILED
        log_entry.error_message = str(exc)

    log_entry.save()
    return log_entry
