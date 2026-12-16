import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { CartItem } from "../../components/cart/CartItem";
import { CartSummary } from "../../components/cart/CartSummary";
import { EmptyCart } from "../../components/cart/EmptyCart";
import { ErrorState, LoadingState } from "../../components/common/StatusFeedback";
import { Alert } from "../../components/ui/Alert";
import { useCart } from "../../hooks/useCart";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import type { ApiError } from "../../types/api.types";

export function CartPage() {
  useDocumentTitle("Tu carrito");
  const {
    cart,
    isLoading,
    isError,
    error,
    updateQuantity,
    removeItem,
    clearAll,
    refetchCart,
    isClearing,
  } = useCart();

  const [confirmingClear, setConfirmingClear] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);

  const handleConfirmClear = async () => {
    if (isClearing) {
      return;
    }
    setClearError(null);
    try {
      await clearAll();
      setConfirmingClear(false);
    } catch (err) {
      const apiErr = err as ApiError;
      setClearError(apiErr.message || "No se pudo vaciar el carrito.");
    }
  };

  if (isLoading) {
    return (
      <section className="atelier-container py-20">
        <LoadingState label="Cargando carrito..." />
      </section>
    );
  }

  if (isError || !cart) {
    return (
      <section className="atelier-container py-16">
        <div className="mx-auto max-w-xl">
          <ErrorState
            message={error?.message ?? "No pudimos cargar tu carrito en este momento."}
            onRetry={() => void refetchCart()}
          />
        </div>
      </section>
    );
  }

  return (
    <section className="atelier-container py-10 sm:py-16">
      <div className="flex flex-col justify-between gap-4 border-b border-atelier-border pb-8 sm:flex-row sm:items-end">
        <div>
          <p className="atelier-eyebrow">Bolsa de compra</p>
          <h1 className="mt-2 text-3xl font-light tracking-tight text-atelier-black sm:text-4xl">
            Tu carrito
          </h1>
        </div>

        {cart.items.length > 0 &&
          (!confirmingClear ? (
            <button
              type="button"
              onClick={() => setConfirmingClear(true)}
              disabled={isClearing}
              className="atelier-btn-danger self-start sm:self-auto"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Vaciar carrito
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <span className="text-xs text-atelier-error-text">¿Vaciar todo?</span>
              <button
                type="button"
                onClick={() => void handleConfirmClear()}
                disabled={isClearing}
                className="atelier-btn-danger border-atelier-error-text bg-atelier-error-bg"
              >
                {isClearing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmingClear(false)}
                disabled={isClearing}
                className="atelier-btn-tertiary px-2"
              >
                Cancelar
              </button>
            </div>
          ))}
      </div>

      {clearError && (
        <Alert variant="error" className="mt-6">
          {clearError}
        </Alert>
      )}

      <div className="mt-10">
        {cart.items.length === 0 ? (
          <EmptyCart />
        ) : (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-8">
              {cart.items.map((item) => (
                <CartItem
                  key={item.id}
                  item={item}
                  disabled={isClearing}
                  onUpdateQuantity={updateQuantity}
                  onRemove={removeItem}
                />
              ))}
            </div>

            <div className="lg:col-span-4">
              <CartSummary cart={cart} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
