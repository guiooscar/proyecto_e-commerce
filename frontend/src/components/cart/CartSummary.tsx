import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { Cart } from "../../types/cart.types";
import { formatCurrency } from "../../utils/formatters";

interface CartSummaryProps {
  cart: Cart;
}

export function CartSummary({ cart }: CartSummaryProps) {
  return (
    <aside className="border border-atelier-border bg-atelier-surface p-6 sm:p-8 lg:sticky lg:top-28">
      <p className="atelier-eyebrow">Resumen</p>
      <h2 className="mt-2 text-lg font-medium text-atelier-black">Tu compra</h2>

      <dl className="mt-6 space-y-4 border-t border-atelier-border pt-6 text-sm">
        <div className="flex items-center justify-between">
          <dt className="text-atelier-muted">Artículos</dt>
          <dd className="tabular-nums text-atelier-black">{cart.total_items}</dd>
        </div>

        <div className="flex items-center justify-between">
          <dt className="text-atelier-muted">Subtotal</dt>
          <dd className="tabular-nums text-atelier-black">{formatCurrency(cart.total_amount)}</dd>
        </div>

        <div className="flex items-center justify-between">
          <dt className="text-atelier-muted">Envío</dt>
          <dd className="text-xs text-atelier-muted">Calculado en checkout</dd>
        </div>

        <div className="flex items-center justify-between border-t border-atelier-border pt-4 text-base font-medium text-atelier-black">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatCurrency(cart.total_amount)}</dd>
        </div>
      </dl>

      <div className="mt-8 space-y-3">
        <Link to="/checkout" className="atelier-btn-primary w-full">
          Finalizar compra
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/catalog" className="atelier-btn-secondary w-full">
          Continuar comprando
        </Link>
      </div>
    </aside>
  );
}
