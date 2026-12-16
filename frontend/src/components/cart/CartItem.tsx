import { Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { ApiError } from "../../types/api.types";
import type { CartItem as CartItemType } from "../../types/cart.types";
import { formatCurrency } from "../../utils/formatters";
import { Alert } from "../ui/Alert";

interface CartItemProps {
  item: CartItemType;
  disabled?: boolean;
  onUpdateQuantity: (itemId: string, quantity: number) => Promise<unknown>;
  onRemove: (itemId: string) => Promise<unknown>;
}

export function CartItem({
  item,
  disabled = false,
  onUpdateQuantity,
  onRemove,
}: CartItemProps) {
  const [busy, setBusy] = useState(false);
  const [itemError, setItemError] = useState<string | null>(null);

  const isDisabled = disabled || busy;

  const handleQuantityChange = async (nextQuantity: number) => {
    if (isDisabled) {
      return;
    }
    setItemError(null);
    setBusy(true);
    try {
      if (nextQuantity <= 0) {
        await onRemove(item.id);
      } else {
        await onUpdateQuantity(item.id, nextQuantity);
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setItemError(apiErr.message || "No se pudo actualizar la cantidad.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (isDisabled) {
      return;
    }
    setItemError(null);
    setBusy(true);
    try {
      await onRemove(item.id);
    } catch (err) {
      const apiErr = err as ApiError;
      setItemError(apiErr.message || "No se pudo eliminar el artículo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="border-b border-atelier-border py-6 first:pt-0">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        {/* Información del artículo */}
        <div className="flex gap-4">
          <div className="h-24 w-20 shrink-0 overflow-hidden border border-atelier-border bg-atelier-surface">
            {item.image_url ? (
              <img
                src={item.image_url}
                alt={item.product_name}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[10px] font-medium tracking-[0.14em] text-atelier-muted uppercase">
                {item.size}
              </div>
            )}
          </div>

          <div className="min-w-0">
            {item.product_slug ? (
              <Link
                to={`/products/${item.product_slug}`}
                className="text-sm font-medium text-atelier-black hover:underline"
              >
                {item.product_name}
              </Link>
            ) : (
              <h3 className="text-sm font-medium text-atelier-black">{item.product_name}</h3>
            )}
            <p className="mt-1 text-xs text-atelier-muted">
              Talla {item.size} · {item.color}
            </p>
            <p className="mt-0.5 text-[11px] text-atelier-muted">SKU: {item.sku}</p>
            <p className="mt-2 text-xs tabular-nums text-atelier-charcoal">
              Unitario: {formatCurrency(item.unit_price)}
            </p>
          </div>
        </div>

        {/* Controles de cantidad y subtotal */}
        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
          <p className="text-sm font-medium tabular-nums text-atelier-black">
            {formatCurrency(item.subtotal)}
          </p>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center border border-atelier-border bg-atelier-white">
              <button
                type="button"
                onClick={() => void handleQuantityChange(item.quantity - 1)}
                disabled={isDisabled}
                aria-label={`Disminuir cantidad de ${item.product_name}`}
                className="flex h-11 w-11 items-center justify-center text-atelier-black transition-colors hover:bg-atelier-surface disabled:opacity-40 sm:h-9 sm:w-9"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-9 text-center text-xs tabular-nums text-atelier-black">
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => void handleQuantityChange(item.quantity + 1)}
                disabled={isDisabled}
                aria-label={`Aumentar cantidad de ${item.product_name}`}
                className="flex h-11 w-11 items-center justify-center text-atelier-black transition-colors hover:bg-atelier-surface disabled:opacity-40 sm:h-9 sm:w-9"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleRemove()}
              disabled={isDisabled}
              aria-label={`Eliminar ${item.product_name} del carrito`}
              className="inline-flex h-11 w-11 items-center justify-center border border-atelier-border text-atelier-muted transition-colors hover:border-atelier-error-text hover:bg-atelier-error-bg hover:text-atelier-error-text disabled:opacity-40 sm:h-9 sm:w-9"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {itemError && (
        <Alert variant="error" className="mt-3">
          {itemError}
        </Alert>
      )}
    </article>
  );
}
