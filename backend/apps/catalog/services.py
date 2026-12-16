from django.db import transaction

from .models import InventoryMovement, ProductVariant


class InventoryError(Exception):
    """Error base de dominio para operaciones de inventario."""


class InsufficientStockError(InventoryError):
    """Se lanza cuando una operación dejaría el stock de la variante en negativo."""


@transaction.atomic
def adjust_variant_stock(
    *,
    variant_id,
    movement_type: str,
    quantity_delta: int,
    reason: str,
    user=None,
    reference: str = "",
    locked_variant: ProductVariant | None = None,
) -> InventoryMovement:
    """Actualiza atómicamente el stock de la variante y registra un InventoryMovement."""
    if quantity_delta == 0:
        raise InventoryError("La variación de cantidad debe ser distinta de 0.")
    if not reason or not reason.strip():
        raise InventoryError("El motivo del movimiento es obligatorio.")

    variant = locked_variant or (
        ProductVariant.objects.select_for_update().filter(id=variant_id).first()
    )
    if not variant:
        raise InventoryError("La variante de producto no existe.")

    previous_stock = variant.stock
    new_stock = previous_stock + quantity_delta
    if new_stock < 0:
        raise InsufficientStockError(
            f"Stock insuficiente para {variant}. Disponible: {previous_stock}."
        )

    variant.stock = new_stock
    variant.save(update_fields=["stock", "updated_at"])

    return InventoryMovement.objects.create(
        variant=variant,
        movement_type=movement_type,
        quantity_delta=quantity_delta,
        previous_stock=previous_stock,
        new_stock=new_stock,
        reason=reason.strip(),
        reference=reference,
        created_by=user if (user and getattr(user, "is_authenticated", False)) else None,
    )
