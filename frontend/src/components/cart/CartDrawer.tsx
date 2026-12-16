import { ArrowRight, Minus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../../hooks/useCart";
import type { ApiError } from "../../types/api.types";
import { formatCurrency } from "../../utils/formatters";
import { Alert } from "../ui/Alert";
import { EmptyCart } from "./EmptyCart";

export function CartDrawer() {
  const {
    cart,
    isLoading,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    isUpdating,
    isRemoving,
  } = useCart();

  const [drawerError, setDrawerError] = useState<string | null>(null);

  useEffect(() => {
    if (!isDrawerOpen) {
      setDrawerError(null);
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeDrawer();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) {
    return null;
  }

  const items = cart?.items ?? [];
  const busy = isUpdating || isRemoving;

  const handleQty = async (itemId: string, nextQty: number) => {
    setDrawerError(null);
    try {
      if (nextQty <= 0) {
        await removeItem(itemId);
      } else {
        await updateQuantity(itemId, nextQty);
      }
    } catch (err) {
      setDrawerError((err as ApiError).message || "No se pudo actualizar la cantidad.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Mini carrito"
    >
      {/* Backdrop */}
      <button
        type="button"
        onClick={closeDrawer}
        aria-label="Cerrar panel del carrito"
        className="fixed inset-0 bg-atelier-black/45 transition-opacity"
      />

      {/* Panel lateral */}
      <div className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-atelier-border bg-atelier-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-atelier-border px-6 py-5">
          <div>
            <p className="atelier-eyebrow">Bolsa de compra</p>
            <h2 className="mt-1 text-base font-medium text-atelier-black">
              Carrito ({cart?.total_items ?? 0})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Cerrar carrito"
            className="flex h-11 w-11 items-center justify-center text-atelier-charcoal hover:bg-atelier-surface"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {drawerError && (
            <Alert variant="error" className="mb-4">
              {drawerError}
            </Alert>
          )}

          {isLoading ? (
            <p className="py-12 text-center text-xs tracking-[0.14em] text-atelier-muted uppercase">
              Actualizando carrito...
            </p>
          ) : items.length === 0 ? (
            <EmptyCart onAction={closeDrawer} />
          ) : (
            <ul className="divide-y divide-atelier-border">
              {items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-4 first:pt-0">
                  <div className="flex min-w-0 gap-3">
                    <div className="h-20 w-16 shrink-0 overflow-hidden border border-atelier-border bg-atelier-surface">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] text-atelier-muted uppercase">
                          {item.size}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-atelier-black">
                        {item.product_name}
                      </p>
                      <p className="mt-0.5 text-xs text-atelier-muted">
                        Talla {item.size} · {item.color}
                      </p>

                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="inline-flex items-center border border-atelier-border">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQty(item.id, item.quantity - 1)}
                            aria-label={`Disminuir cantidad de ${item.product_name}`}
                            className="flex h-8 w-8 items-center justify-center text-atelier-black hover:bg-atelier-surface disabled:opacity-40"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center text-xs tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQty(item.id, item.quantity + 1)}
                            aria-label={`Aumentar cantidad de ${item.product_name}`}
                            className="flex h-8 w-8 items-center justify-center text-atelier-black hover:bg-atelier-surface disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleQty(item.id, 0)}
                          aria-label={`Eliminar ${item.product_name}`}
                          className="flex h-8 w-8 items-center justify-center text-atelier-muted hover:text-atelier-error-text disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="shrink-0 text-sm font-medium tabular-nums text-atelier-black">
                    {formatCurrency(item.subtotal)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && cart && (
          <div className="border-t border-atelier-border bg-atelier-surface p-6">
            <div className="flex items-center justify-between text-sm font-medium text-atelier-black">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatCurrency(cart.total_amount)}</span>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-2.5">
              <Link
                to="/checkout"
                onClick={closeDrawer}
                className="atelier-btn-primary w-full"
              >
                Finalizar compra
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/cart"
                onClick={closeDrawer}
                className="atelier-btn-secondary w-full"
              >
                Ir al carrito completo
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
