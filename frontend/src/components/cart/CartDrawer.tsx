import { ArrowRight, Minus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../../hooks/useCart";
import type { ApiError } from "../../types/api.types";
import { formatCurrency } from "../../utils/formatters";
import { Alert } from "../ui/Alert";
import { LinkButton } from "../ui/Button";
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
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isDrawerOpen) {
      setDrawerError(null);
      if (previousFocusRef.current) {
        previousFocusRef.current.focus();
        previousFocusRef.current = null;
      }
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 60);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeDrawer();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDrawerOpen, closeDrawer]);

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
      className={`fixed inset-0 z-50 flex justify-end transition-[visibility] duration-300 ${
        isDrawerOpen ? "visible" : "invisible pointer-events-none"
      }`}
      role="dialog"
      aria-modal="true"
      aria-hidden={!isDrawerOpen}
      aria-label="Mini carrito"
    >
      {/* Backdrop */}
      <button
        type="button"
        onClick={closeDrawer}
        tabIndex={isDrawerOpen ? 0 : -1}
        aria-label="Cerrar panel del carrito"
        className={`fixed inset-0 bg-atelier-black/45 transition-opacity duration-300 ease-out ${
          isDrawerOpen ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Panel lateral */}
      <div
        className={`relative z-10 flex h-full w-full max-w-md flex-col border-l border-atelier-border bg-atelier-white shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isDrawerOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-atelier-border px-6 py-5">
          <div>
            <p className="atelier-eyebrow">Bolsa de compra</p>
            <h2 className="mt-1 text-base font-medium text-atelier-black">
              Carrito ({cart?.total_items ?? 0})
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeDrawer}
            tabIndex={isDrawerOpen ? 0 : -1}
            aria-label="Cerrar carrito"
            className="flex h-11 w-11 items-center justify-center text-atelier-charcoal transition-[background-color,transform] duration-150 hover:bg-atelier-surface active:scale-95"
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
                      {item.product_slug ? (
                        <Link
                          to={`/products/${item.product_slug}`}
                          onClick={closeDrawer}
                          className="block truncate text-sm font-medium text-atelier-black hover:underline"
                        >
                          {item.product_name}
                        </Link>
                      ) : (
                        <p className="truncate text-sm font-medium text-atelier-black">
                          {item.product_name}
                        </p>
                      )}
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
                            className="flex h-8 w-8 items-center justify-center text-atelier-black transition-[background-color,transform] duration-150 hover:bg-atelier-surface active:scale-95 disabled:opacity-40"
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
                            className="flex h-8 w-8 items-center justify-center text-atelier-black transition-[background-color,transform] duration-150 hover:bg-atelier-surface active:scale-95 disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleQty(item.id, 0)}
                          aria-label={`Eliminar ${item.product_name}`}
                          className="flex h-8 w-8 items-center justify-center text-atelier-muted transition-colors duration-150 hover:text-atelier-error-text disabled:opacity-40"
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
              <LinkButton
                to="/checkout"
                variant="primary"
                fullWidth
                onClick={closeDrawer}
              >
                Finalizar compra
                <ArrowRight className="h-4 w-4" />
              </LinkButton>
              <LinkButton
                to="/cart"
                variant="secondary"
                fullWidth
                onClick={closeDrawer}
              >
                Ir al carrito completo
              </LinkButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
