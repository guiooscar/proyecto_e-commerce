import { ShoppingBag } from "lucide-react";
import { useCart } from "../../hooks/useCart";

export function CartBadge() {
  const { totalItems, openDrawer } = useCart();

  return (
    <button
      type="button"
      onClick={openDrawer}
      aria-label={`Abrir carrito, ${totalItems} artículos`}
      className="group inline-flex items-center gap-2 py-1 text-xs font-medium tracking-[0.14em] text-[#111111] uppercase transition-colors hover:text-[#777777]"
    >
      <ShoppingBag className="h-4 w-4 stroke-[1.75]" />
      <span className="hidden sm:inline">Carrito</span>
      <span className="inline-flex h-5 min-w-5 items-center justify-center border border-[#E8E8E8] bg-[#F5F5F3] px-1 text-[11px] tabular-nums text-[#111111] transition-colors group-hover:border-[#111111]">
        {totalItems}
      </span>
    </button>
  );
}
