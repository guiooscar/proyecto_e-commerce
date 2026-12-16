import { ArrowRight, ShieldCheck } from "lucide-react";
import type { Cart } from "../../types/cart.types";
import { formatCurrency } from "../../utils/formatters";
import { LinkButton } from "../ui/Button";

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
        <LinkButton to="/checkout" variant="primary" fullWidth>
          Finalizar compra
          <ArrowRight className="h-4 w-4" />
        </LinkButton>
        <LinkButton to="/catalog" variant="secondary" fullWidth>
          Continuar comprando
        </LinkButton>
      </div>

      <p className="mt-6 flex items-start gap-2 border-t border-atelier-border pt-5 text-[11px] leading-5 text-atelier-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-atelier-black stroke-[1.6]" />
        <span>
          Pago seguro con tarjeta, PSE o Nequi vía Wompi. Cambios y devoluciones dentro de 30 días.
        </span>
      </p>
    </aside>
  );
}
