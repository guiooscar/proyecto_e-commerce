from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.cart.models import Cart
from apps.catalog.models import InventoryMovement, ProductVariant
from apps.catalog.services import adjust_variant_stock
from apps.notifications.models import NotificationLog
from apps.notifications.services import schedule_order_notification
from apps.payments.models import Payment

from .models import (
    Order,
    OrderItem,
    OrderStatusHistory,
    RefundRequest,
    Shipment,
    ShipmentEvent,
    ShippingAddress,
)


class OrderServiceError(Exception):
    """Error base de dominio para operaciones de órdenes."""


class EmptyCartError(OrderServiceError):
    """Se lanza cuando se intenta hacer checkout con un carrito vacío."""


class InvalidShippingAddressError(OrderServiceError):
    """Se lanza cuando la dirección de envío no existe o no pertenece al usuario."""


class InsufficientStockError(OrderServiceError):
    """Se lanza cuando una variante no tiene stock suficiente o está inactiva en el checkout."""


class InvalidOrderTransitionError(OrderServiceError):
    """Se lanza cuando una transición de estado de orden no está permitida."""


class OrderNotFoundError(OrderServiceError):
    """Se lanza cuando no se encuentra una orden."""


ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    Order.Status.PENDING: {Order.Status.PAID, Order.Status.CANCELLED},
    Order.Status.PAID: {Order.Status.PROCESSING, Order.Status.CANCELLED},
    Order.Status.PROCESSING: {Order.Status.SHIPPED, Order.Status.CANCELLED},
    Order.Status.SHIPPED: {Order.Status.DELIVERED},
    Order.Status.DELIVERED: set(),
    Order.Status.CANCELLED: {Order.Status.REFUNDED},
    Order.Status.REFUNDED: set(),
}

# Transiciones permitidas desde el flujo administrativo manual.
# PENDING -> PAID exige confirmación de pago aprobada válida y
# CANCELLED -> REFUNDED exige confirm_order_refund() sobre un RefundRequest pendiente.
MANUAL_ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    Order.Status.PENDING: {Order.Status.CANCELLED},
    Order.Status.PAID: {Order.Status.PROCESSING, Order.Status.CANCELLED},
    Order.Status.PROCESSING: {Order.Status.SHIPPED, Order.Status.CANCELLED},
    Order.Status.SHIPPED: {Order.Status.DELIVERED},
    Order.Status.DELIVERED: set(),
    Order.Status.CANCELLED: set(),
    Order.Status.REFUNDED: set(),
}

STATUS_NOTIFICATION_MAP: dict[str, str] = {
    Order.Status.PAID: NotificationLog.EventType.PAYMENT_CONFIRMED,
    Order.Status.PROCESSING: NotificationLog.EventType.ORDER_PROCESSING,
    Order.Status.SHIPPED: NotificationLog.EventType.ORDER_SHIPPED,
    Order.Status.DELIVERED: NotificationLog.EventType.ORDER_DELIVERED,
    Order.Status.CANCELLED: NotificationLog.EventType.ORDER_CANCELLED,
}


@transaction.atomic
def create_order_from_cart(
    *,
    user,
    shipping_address_id,
    notes: str = "",
    shipping_cost: Decimal = Decimal("0.00"),
) -> Order:
    """Convierte el carrito del usuario en una orden, descuenta stock con auditoría y notifica."""
    address = ShippingAddress.objects.filter(id=shipping_address_id, user=user).first()
    if not address:
        raise InvalidShippingAddressError(
            "La dirección de envío no existe o no pertenece al usuario."
        )

    cart = Cart.objects.select_for_update().filter(user=user).first()
    if not cart:
        raise EmptyCartError("El carrito está vacío.")

    cart_items = list(cart.items.select_related("variant__product").order_by("variant_id"))
    if not cart_items:
        raise EmptyCartError("El carrito está vacío.")

    variant_ids = [item.variant_id for item in cart_items]
    # Bloquear variantes en orden determinista de UUID para evitar deadlocks bajo concurrencia.
    locked_variants = {
        v.id: v
        for v in ProductVariant.objects.select_for_update()
        .select_related("product")
        .filter(id__in=variant_ids)
        .order_by("id")
    }

    subtotal = Decimal("0.00")
    order_items_data = []

    for item in cart_items:
        variant = locked_variants.get(item.variant_id)
        if not variant or not variant.is_active or not variant.product.is_active:
            raise InsufficientStockError(
                f"La variante {item.variant.sku} ya no está disponible."
            )
        if item.quantity > variant.stock:
            raise InsufficientStockError(
                f"Stock insuficiente para {variant}. Disponible: {variant.stock}."
            )

        line_subtotal = (variant.price * item.quantity).quantize(Decimal("0.01"))
        subtotal += line_subtotal

        order_items_data.append(
            {
                "variant": variant,
                "product_name": variant.product.name,
                "sku": variant.sku,
                "size": variant.size,
                "color": variant.color,
                "unit_price": variant.price,
                "quantity": item.quantity,
                "subtotal": line_subtotal,
            }
        )

    total_amount = (subtotal + shipping_cost).quantize(Decimal("0.01"))
    order = Order.objects.create(
        user=user,
        shipping_recipient_name=address.recipient_name,
        shipping_phone=address.phone,
        shipping_street_address=address.street_address,
        shipping_city=address.city,
        shipping_state=address.state,
        shipping_postal_code=address.postal_code,
        shipping_country=address.country,
        subtotal=subtotal.quantize(Decimal("0.01")),
        shipping_cost=shipping_cost.quantize(Decimal("0.01")),
        total_amount=total_amount,
        notes=notes,
    )

    for data in order_items_data:
        adjust_variant_stock(
            variant_id=data["variant"].id,
            movement_type=InventoryMovement.MovementType.ORDER_DEDUCTION,
            quantity_delta=-data["quantity"],
            reason=f"Descuento por pedido {order.order_number}",
            reference=order.order_number,
            user=user,
            locked_variant=data["variant"],
        )

    OrderItem.objects.bulk_create(
        [OrderItem(order=order, **data) for data in order_items_data]
    )
    OrderStatusHistory.objects.create(
        order=order,
        previous_status="",
        new_status=Order.Status.PENDING,
        changed_by=user,
        reason="Pedido creado desde carrito",
    )

    cart.items.all().delete()
    cart.save(update_fields=["updated_at"])

    order = Order.objects.prefetch_related("items", "status_history", "refund_requests").get(
        pk=order.pk
    )
    schedule_order_notification(
        order_id=order.pk, event_type=NotificationLog.EventType.ORDER_CREATED
    )
    return order


def _restore_order_stock(*, order: Order, actor, reason: str) -> None:
    if order.stock_restored:
        return
    items = list(order.items.select_related("variant").order_by("variant_id"))
    variant_ids = [item.variant_id for item in items]
    locked_variants = {
        v.id: v
        for v in ProductVariant.objects.select_for_update()
        .filter(id__in=variant_ids)
        .order_by("id")
    }
    for item in items:
        adjust_variant_stock(
            variant_id=item.variant_id,
            movement_type=InventoryMovement.MovementType.ORDER_RELEASE,
            quantity_delta=item.quantity,
            reason=f"Restitución por cancelación {order.order_number}: {reason}",
            reference=order.order_number,
            user=actor,
            locked_variant=locked_variants.get(item.variant_id),
        )
    order.stock_restored = True
    order.save(update_fields=["stock_restored", "updated_at"])


@transaction.atomic
def confirm_order_payment(
    *, order: Order, payment: Payment, reason: str = ""
) -> Order:
    """Confirma el pago de una orden PENDING usando un Payment APPROVED del monto exacto."""
    locked_order = Order.objects.select_for_update().get(pk=order.pk)
    locked_payment = Payment.objects.select_for_update().get(pk=payment.pk)

    if locked_payment.order_id != locked_order.id:
        raise InvalidOrderTransitionError("El pago no corresponde a la orden indicada.")
    if locked_payment.status != Payment.Status.APPROVED:
        raise InvalidOrderTransitionError(
            f"No se puede confirmar la orden con un pago en estado '{locked_payment.status}'."
        )
    if locked_payment.amount != locked_order.total_amount:
        raise InvalidOrderTransitionError(
            "El monto del pago aprobado no coincide con el total de la orden."
        )
    if locked_order.status != Order.Status.PENDING:
        raise InvalidOrderTransitionError(
            f"No se puede confirmar el pago para una orden en estado '{locked_order.status}'."
        )

    locked_order.status = Order.Status.PAID
    locked_order.save(update_fields=["status", "updated_at"])

    OrderStatusHistory.objects.create(
        order=locked_order,
        previous_status=Order.Status.PENDING,
        new_status=Order.Status.PAID,
        reason=reason or f"Pago confirmado ({locked_payment.reference})",
    )

    locked_order = Order.objects.prefetch_related(
        "items", "status_history", "refund_requests"
    ).get(pk=locked_order.pk)
    schedule_order_notification(
        order_id=locked_order.pk,
        event_type=NotificationLog.EventType.PAYMENT_CONFIRMED,
    )
    return locked_order


@transaction.atomic
def register_unplanned_payment_refund(
    *, order: Order, payment: Payment, reason: str
) -> tuple[RefundRequest, bool]:
    """Crea de forma idempotente un RefundRequest por pago tardío o cobro duplicado."""
    if payment.order_id != order.id:
        raise InvalidOrderTransitionError("El pago no corresponde a la orden indicada.")
    if payment.status != Payment.Status.APPROVED:
        raise InvalidOrderTransitionError(
            f"Solo un pago aprobado puede generar un reembolso automático (estado: {payment.status})."
        )

    existing = (
        RefundRequest.objects.select_for_update()
        .filter(
            order=order,
            payment=payment,
            status__in=[
                RefundRequest.Status.REQUESTED,
                RefundRequest.Status.APPROVED,
                RefundRequest.Status.COMPLETED,
            ],
        )
        .order_by("-created_at")
        .first()
    )
    if existing:
        return existing, False

    refund_req = RefundRequest.objects.create(
        order=order,
        payment=payment,
        requested_by=None,
        reason=reason.strip(),
        amount=payment.amount,
        status=RefundRequest.Status.REQUESTED,
    )
    return refund_req, True


@transaction.atomic
def transition_order_status(
    *, order_number: str, new_status: str, actor=None, reason: str = ""
) -> Order:
    """Aplica una transición de estado controlada y registra OrderStatusHistory."""
    order = Order.objects.select_for_update().filter(order_number=order_number).first()
    if not order:
        raise OrderNotFoundError(f"Orden '{order_number}' no encontrada.")

    if new_status == Order.Status.CANCELLED:
        return cancel_order(
            order_number=order_number,
            actor=actor,
            reason=reason or "Cancelación administrativa",
            is_admin=True,
        )

    if new_status == Order.Status.REFUNDED:
        raise InvalidOrderTransitionError(
            "La transición a 'REFUNDED' solo puede realizarse confirmando una solicitud de reembolso válida."
        )

    if new_status == Order.Status.PAID:
        if order.status != Order.Status.PENDING:
            raise InvalidOrderTransitionError(
                f"Transición no permitida de '{order.status}' a '{new_status}'."
            )
        has_valid_payment = Payment.objects.filter(
            order=order,
            status=Payment.Status.APPROVED,
            amount=order.total_amount,
        ).exists()
        if not has_valid_payment:
            raise InvalidOrderTransitionError(
                "No se puede marcar la orden como 'PAID' manualmente sin una confirmación de pago aprobada válida."
            )
    else:
        allowed = MANUAL_ALLOWED_TRANSITIONS.get(order.status, set())
        if new_status not in allowed:
            raise InvalidOrderTransitionError(
                f"Transición no permitida de '{order.status}' a '{new_status}'."
            )

    previous = order.status
    order.status = new_status
    order.save(update_fields=["status", "updated_at"])

    OrderStatusHistory.objects.create(
        order=order,
        previous_status=previous,
        new_status=new_status,
        changed_by=actor if (actor and getattr(actor, "is_authenticated", False)) else None,
        reason=reason,
    )

    order = Order.objects.prefetch_related("items", "status_history", "refund_requests").get(
        pk=order.pk
    )
    event_type = STATUS_NOTIFICATION_MAP.get(new_status)
    if event_type:
        schedule_order_notification(order_id=order.pk, event_type=event_type)
    return order


@transaction.atomic
def cancel_order(
    *, order_number: str, actor, reason: str, is_admin: bool = False
) -> Order:
    """Cancela una orden, restituye el inventario una sola vez y crea un RefundRequest si fue pagada."""
    if not reason or not reason.strip():
        raise OrderServiceError("El motivo de cancelación es obligatorio.")

    query = Order.objects.select_for_update().filter(order_number=order_number)
    if not is_admin:
        query = query.filter(user=actor)
    order = query.first()
    if not order:
        raise OrderNotFoundError(f"Orden '{order_number}' no encontrada.")

    cancellable = (
        {Order.Status.PENDING, Order.Status.PAID, Order.Status.PROCESSING}
        if is_admin
        else {Order.Status.PENDING, Order.Status.PAID}
    )
    if order.status not in cancellable:
        raise InvalidOrderTransitionError(
            f"No se puede cancelar una orden en estado '{order.status}'."
        )

    previous = order.status
    _restore_order_stock(order=order, actor=actor, reason=reason.strip())

    # Bloqueo en orden canónico Order -> Payment para evitar carreras con webhooks concurrentes.
    order_payments = list(
        Payment.objects.select_for_update()
        .filter(order=order)
        .order_by("-paid_at", "-created_at")
    )
    Payment.objects.filter(
        order=order, status=Payment.Status.PENDING
    ).update(
        status=Payment.Status.VOIDED,
        void_reason=Payment.VoidReason.ORDER_CANCELLED,
        updated_at=timezone.now(),
    )

    approved_payments = [
        p for p in order_payments if p.status == Payment.Status.APPROVED
    ]
    actor_or_none = actor if (actor and getattr(actor, "is_authenticated", False)) else None

    if approved_payments:
        # Cada Payment APPROVED debe tener su propio RefundRequest independiente.
        for approved_payment in approved_payments:
            already_covered = RefundRequest.objects.filter(
                order=order,
                payment=approved_payment,
                status__in=[
                    RefundRequest.Status.REQUESTED,
                    RefundRequest.Status.APPROVED,
                    RefundRequest.Status.COMPLETED,
                ],
            ).exists()
            if not already_covered:
                RefundRequest.objects.create(
                    order=order,
                    payment=approved_payment,
                    requested_by=actor_or_none,
                    reason=reason.strip(),
                    amount=approved_payment.amount,
                    status=RefundRequest.Status.REQUESTED,
                )
    elif previous in {Order.Status.PAID, Order.Status.PROCESSING}:
        if not RefundRequest.objects.filter(
            order=order,
            status__in=[
                RefundRequest.Status.REQUESTED,
                RefundRequest.Status.APPROVED,
                RefundRequest.Status.COMPLETED,
            ],
        ).exists():
            RefundRequest.objects.create(
                order=order,
                payment=None,
                requested_by=actor_or_none,
                reason=reason.strip(),
                amount=order.total_amount,
                status=RefundRequest.Status.REQUESTED,
            )

    order.status = Order.Status.CANCELLED
    order.save(update_fields=["status", "updated_at"])

    OrderStatusHistory.objects.create(
        order=order,
        previous_status=previous,
        new_status=Order.Status.CANCELLED,
        changed_by=actor_or_none,
        reason=reason.strip(),
    )

    order = Order.objects.prefetch_related("items", "status_history", "refund_requests").get(
        pk=order.pk
    )
    schedule_order_notification(
        order_id=order.pk, event_type=NotificationLog.EventType.ORDER_CANCELLED
    )
    return order


@transaction.atomic
def confirm_order_refund(
    *, order_number: str, actor, resolution_notes: str = "", refund_request_id=None
) -> RefundRequest:
    """Confirma un RefundRequest específico y solo marca CANCELLED -> REFUNDED si no quedan pendientes."""
    order = Order.objects.select_for_update().filter(order_number=order_number).first()
    if not order:
        raise OrderNotFoundError(f"Orden '{order_number}' no encontrada.")

    pending_refunds = list(
        RefundRequest.objects.select_for_update()
        .select_related("payment")
        .filter(
            order=order,
            status__in=[RefundRequest.Status.REQUESTED, RefundRequest.Status.APPROVED],
        )
        .order_by("created_at", "id")
    )

    if refund_request_id is not None:
        refund_req = next(
            (r for r in pending_refunds if str(r.id) == str(refund_request_id)),
            None,
        )
        if not refund_req:
            raise OrderServiceError(
                "La solicitud de reembolso indicada no existe, no pertenece a esta orden o ya fue procesada."
            )
    else:
        if not pending_refunds:
            if order.status == Order.Status.PENDING:
                raise InvalidOrderTransitionError(
                    "No se puede confirmar un reembolso sobre una orden pendiente de pago."
                )
            raise OrderServiceError(
                "No existe una solicitud de reembolso pendiente para esta orden."
            )
        if len(pending_refunds) > 1:
            raise OrderServiceError(
                "Existen múltiples solicitudes de reembolso pendientes para esta orden; especifica 'refund_request_id'."
            )
        refund_req = pending_refunds[0]

    if order.status == Order.Status.PENDING and (
        refund_req.payment is None or refund_req.payment.status != Payment.Status.APPROVED
    ):
        raise InvalidOrderTransitionError(
            "No se puede confirmar un reembolso sin pago aprobado sobre una orden pendiente de pago."
        )

    refund_req.status = RefundRequest.Status.COMPLETED
    refund_req.processed_by = actor if (actor and getattr(actor, "is_authenticated", False)) else None
    refund_req.processed_at = timezone.now()
    refund_req.resolution_notes = resolution_notes
    refund_req.save(
        update_fields=[
            "status",
            "processed_by",
            "processed_at",
            "resolution_notes",
            "updated_at",
        ]
    )

    if order.status == Order.Status.CANCELLED:
        has_remaining_pending = RefundRequest.objects.filter(
            order=order,
            status__in=[RefundRequest.Status.REQUESTED, RefundRequest.Status.APPROVED],
        ).exists()
        approved_payment_ids = list(
            Payment.objects.select_for_update()
            .filter(order=order, status=Payment.Status.APPROVED)
            .values_list("id", flat=True)
        )
        covered_payment_ids = set(
            RefundRequest.objects.filter(
                order=order,
                payment_id__in=approved_payment_ids,
                status=RefundRequest.Status.COMPLETED,
            ).values_list("payment_id", flat=True)
        )
        uncovered_approved_exists = any(
            pid not in covered_payment_ids for pid in approved_payment_ids
        )

        if not has_remaining_pending and not uncovered_approved_exists:
            previous = order.status
            order.status = Order.Status.REFUNDED
            order.save(update_fields=["status", "updated_at"])

            OrderStatusHistory.objects.create(
                order=order,
                previous_status=previous,
                new_status=Order.Status.REFUNDED,
                changed_by=actor if (actor and getattr(actor, "is_authenticated", False)) else None,
                reason=resolution_notes or "Reembolso confirmado administrativamente",
            )
    return refund_req


@transaction.atomic
def upsert_order_shipment(
    *,
    order_number: str,
    carrier: str,
    tracking_number: str = "",
    shipment_status: str = Shipment.Status.DISPATCHED,
    dispatched_at=None,
    notes: str = "",
    actor=None,
) -> Shipment:
    order = Order.objects.filter(order_number=order_number).first()
    if not order:
        raise OrderNotFoundError(f"Orden '{order_number}' no encontrada.")

    shipment, created = Shipment.objects.get_or_create(
        order=order,
        defaults={
            "carrier": carrier,
            "tracking_number": tracking_number,
            "status": shipment_status,
            "dispatched_at": dispatched_at or (
                timezone.now() if shipment_status == Shipment.Status.DISPATCHED else None
            ),
            "notes": notes,
        },
    )
    if not created:
        shipment.carrier = carrier
        if tracking_number:
            shipment.tracking_number = tracking_number
        shipment.status = shipment_status
        if dispatched_at:
            shipment.dispatched_at = dispatched_at
        elif shipment_status == Shipment.Status.DISPATCHED and not shipment.dispatched_at:
            shipment.dispatched_at = timezone.now()
        if notes:
            shipment.notes = notes
        shipment.save()

    ShipmentEvent.objects.create(
        shipment=shipment,
        status=shipment.status,
        description=(
            f"Envío actualizado ({shipment.carrier}"
            f"{f' - Guía {shipment.tracking_number}' if shipment.tracking_number else ''})"
        ),
        created_by=actor if (actor and getattr(actor, "is_authenticated", False)) else None,
    )
    return shipment


@transaction.atomic
def add_shipment_event(
    *,
    order_number: str,
    event_status: str,
    description: str,
    location: str = "",
    actor=None,
) -> ShipmentEvent:
    order = Order.objects.filter(order_number=order_number).first()
    if not order:
        raise OrderNotFoundError(f"Orden '{order_number}' no encontrada.")
    shipment = getattr(order, "shipment", None)
    if not shipment:
        raise OrderServiceError("La orden aún no tiene un envío registrado.")

    shipment.status = event_status
    if event_status == Shipment.Status.DELIVERED and not shipment.delivered_at:
        shipment.delivered_at = timezone.now()
    shipment.save(update_fields=["status", "delivered_at", "updated_at"])

    return ShipmentEvent.objects.create(
        shipment=shipment,
        status=event_status,
        description=description,
        location=location,
        created_by=actor if (actor and getattr(actor, "is_authenticated", False)) else None,
    )
