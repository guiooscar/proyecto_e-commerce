import { ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";

export function EmptyCart({ onAction }: { onAction?: () => void }) {
  return (
    <div className="border border-[#E8E8E8] bg-[#F5F5F3]/60 px-6 py-16 text-center">
      <ShoppingBag className="mx-auto h-7 w-7 stroke-[1.5] text-[#777777]" />
      <h2 className="mt-4 text-lg font-medium text-[#111111]">Tu carrito está vacío</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#777777]">
        Explora nuestra colección para agregar prendas con disponibilidad en tiempo real.
      </p>
      <div className="mt-8">
        <Link to="/catalog" onClick={onAction} className="atelier-btn-primary">
          Explorar catálogo
        </Link>
      </div>
    </div>
  );
}
