import { ShoppingBag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCart } from "../../hooks/useCart";

export function CartBadge() {
  const { totalItems, openDrawer } = useCart();
  const prevTotalRef = useRef(totalItems);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (totalItems !== prevTotalRef.current) {
      prevTotalRef.current = totalItems;
      setAnimating(true);
      const timer = window.setTimeout(() => setAnimating(false), 300);
      return () => window.clearTimeout(timer);
    }
  }, [totalItems]);

  const itemLabel = totalItems === 1 ? "artículo" : "artículos";

  return (
    <button
      type="button"
      onClick={openDrawer}
      aria-label={`Carrito ${totalItems} ${itemLabel}`}
      className="group inline-flex min-h-11 items-center gap-2 px-1 py-1 text-xs font-medium tracking-[0.14em] text-atelier-black uppercase transition-[color,transform] duration-150 hover:text-atelier-muted active:scale-[0.97]"
    >
      <ShoppingBag
        className={`h-4 w-4 stroke-[1.75] transition-transform duration-200 ${
          animating ? "scale-110" : "group-hover:-translate-y-0.5"
        }`}
      />
      <span className="hidden sm:inline">Carrito</span>
      <span
        className={`inline-flex h-5 min-w-5 items-center justify-center border px-1 text-[11px] font-medium tabular-nums transition-colors duration-200 ${
          animating
            ? "atelier-badge-pop border-atelier-black bg-atelier-black text-atelier-white"
            : "border-atelier-border bg-atelier-surface text-atelier-black group-hover:border-atelier-black"
        }`}
      >
        {totalItems}
      </span>
    </button>
  );
}
