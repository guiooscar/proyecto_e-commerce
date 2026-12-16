import uuid

from django.core.exceptions import ObjectDoesNotExist
from django.db import transaction

from apps.catalog.models import ProductVariant

from .models import Cart, CartItem


class CartServiceError(Exception):
    """Error base de dominio para operaciones del carrito."""


class InsufficientStockError(CartServiceError):
    """Se lanza cuando la cantidad solicitada supera el stock disponible de la variante."""


class VariantNotAvailableError(CartServiceError):
    """Se lanza cuando una variante de producto no existe o está inactiva."""


def _parse_uuid(value: str | None) -> uuid.UUID | None:
    if not value:
        return None
    try:
        return uuid.UUID(str(value))
    except (ValueError, TypeError):
        return None


def get_or_create_cart(*, user=None, cart_id: str | None = None) -> Cart:
    """Resuelve el carrito activo para un usuario autenticado o un X-Cart-ID anónimo."""
    if user and user.is_authenticated:
        cart, _ = Cart.objects.get_or_create(user=user)
        return cart

    parsed_id = _parse_uuid(cart_id)
    if parsed_id:
        cart = Cart.objects.filter(id=parsed_id, user__isnull=True).first()
        if cart:
            return cart

    return Cart.objects.create()


@transaction.atomic
def add_item_to_cart(*, cart: Cart, variant_id, quantity: int) -> CartItem:
    if quantity <= 0:
        raise CartServiceError("La cantidad debe ser mayor a 0.")

    variant = ProductVariant.objects.filter(
        id=variant_id, is_active=True, product__is_active=True
    ).first()
    if not variant:
        raise VariantNotAvailableError("La variante seleccionada no existe o no está disponible.")

    item = CartItem.objects.filter(cart=cart, variant=variant).first()
    new_quantity = (item.quantity if item else 0) + quantity

    if new_quantity > variant.stock:
        raise InsufficientStockError(
            f"Stock insuficiente para {variant}. Disponible: {variant.stock}."
        )

    if item:
        item.quantity = new_quantity
        item.save(update_fields=["quantity", "updated_at"])
    else:
        item = CartItem.objects.create(cart=cart, variant=variant, quantity=new_quantity)

    cart.save(update_fields=["updated_at"])
    return item


@transaction.atomic
def update_cart_item(*, cart: Cart, item_id, quantity: int) -> CartItem | None:
    try:
        item = CartItem.objects.select_related("variant").get(id=item_id, cart=cart)
    except ObjectDoesNotExist as exc:
        raise CartServiceError("El ítem no existe en este carrito.") from exc

    if quantity <= 0:
        item.delete()
        cart.save(update_fields=["updated_at"])
        return None

    if quantity > item.variant.stock:
        raise InsufficientStockError(
            f"Stock insuficiente para {item.variant}. Disponible: {item.variant.stock}."
        )

    item.quantity = quantity
    item.save(update_fields=["quantity", "updated_at"])
    cart.save(update_fields=["updated_at"])
    return item


@transaction.atomic
def remove_cart_item(*, cart: Cart, item_id) -> None:
    deleted, _ = CartItem.objects.filter(id=item_id, cart=cart).delete()
    if not deleted:
        raise CartServiceError("El ítem no existe en este carrito.")
    cart.save(update_fields=["updated_at"])


@transaction.atomic
def clear_cart(*, cart: Cart) -> None:
    cart.items.all().delete()
    cart.save(update_fields=["updated_at"])


@transaction.atomic
def merge_carts(*, anonymous_cart_id: str, user) -> Cart | None:
    """Fusiona un carrito anónimo en el carrito del usuario autenticado, limitando al stock disponible."""
    parsed_id = _parse_uuid(anonymous_cart_id)
    if not parsed_id:
        return None

    anon_cart = Cart.objects.filter(id=parsed_id, user__isnull=True).first()
    if not anon_cart:
        return None

    user_cart, _ = Cart.objects.get_or_create(user=user)

    for anon_item in anon_cart.items.select_related("variant"):
        variant = anon_item.variant
        if not variant.is_active or variant.stock <= 0:
            continue

        existing = CartItem.objects.filter(cart=user_cart, variant=variant).first()
        if existing:
            merged_qty = min(existing.quantity + anon_item.quantity, variant.stock)
            existing.quantity = merged_qty
            existing.save(update_fields=["quantity", "updated_at"])
        else:
            capped_qty = min(anon_item.quantity, variant.stock)
            CartItem.objects.create(cart=user_cart, variant=variant, quantity=capped_qty)

    anon_cart.delete()
    user_cart.save(update_fields=["updated_at"])
    return user_cart
