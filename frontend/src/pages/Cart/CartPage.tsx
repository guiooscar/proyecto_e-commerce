import { PendingPageNotice } from "../../components/common/StatusFeedback";

export function CartPage() {
  return (
    <PendingPageNotice
      title="Carrito de compras"
      description="La gestión de carrito anónimo (X-Cart-ID) y autenticado (/api/cart/) se implementará en la siguiente fase."
      phase="Fase de Carrito y Checkout"
    />
  );
}
