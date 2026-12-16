from decimal import Decimal

from django.db import transaction

from apps.cart.models import Cart
from apps.catalog.models import ProductVariant

from .models import Order, OrderItem, ShippingAddress


class OrderServiceError(Exception):
    """Base domain error for order operations."""


class EmptyCartError(OrderServiceError):
    """Raised when attempting checkout with an empty cart."""


class InvalidShippingAddressError(OrderServiceError):
    """Raised when the shipping address does not exist or does not belong to the user."""


class InsufficientStockError(OrderServiceError):
    """Raised when a variant lacks sufficient stock or is inactive at checkout."""


@transaction.atomic
def create_order_from_cart(
    *,
    user,
    shipping_address_id,
    notes: str = "",
    shipping_cost: Decimal = Decimal("0.00"),
) -> Order:
    """Convert the user's cart into an Order and safely deduct variant stock."""
    address = ShippingAddress.objects.filter(id=shipping_address_id, user=user).first()
    if not address:
        raise InvalidShippingAddressError(
            "La dirección de envío no existe o no pertenece al usuario."
        )

    cart = Cart.objects.filter(user=user).first()
    if not cart:
        raise EmptyCartError("El carrito está vacío.")

    cart_items = list(cart.items.select_related("variant__product").order_by("variant_id"))
    if not cart_items:
        raise EmptyCartError("El carrito está vacío.")

    variant_ids = [item.variant_id for item in cart_items]
    # Lock variants in deterministic UUID order to prevent deadlocks under concurrency.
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

        variant.stock -= item.quantity
        variant.save(update_fields=["stock", "updated_at"])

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

    OrderItem.objects.bulk_create(
        [OrderItem(order=order, **data) for data in order_items_data]
    )

    cart.items.all().delete()
    cart.save(update_fields=["updated_at"])

    return Order.objects.prefetch_related("items").get(pk=order.pk)
