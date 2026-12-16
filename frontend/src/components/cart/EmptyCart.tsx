import { ShoppingBag } from "lucide-react";
import { LinkButton } from "../ui/Button";

export function EmptyCart({ onAction }: { onAction?: () => void }) {
  return (
    <div className="border border-atelier-border bg-atelier-surface/60 px-6 py-16 text-center">
      <ShoppingBag className="mx-auto h-7 w-7 stroke-[1.5] text-atelier-muted" />
      <h2 className="mt-4 text-lg font-medium text-atelier-black">Tu carrito está vacío</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-atelier-muted">
        Explora nuestra colección para agregar prendas con disponibilidad en tiempo real.
      </p>
      <div className="mt-8">
        <LinkButton to="/catalog" variant="primary" onClick={onAction}>
          Explorar catálogo
        </LinkButton>
      </div>
    </div>
  );
}
