import { PendingPageNotice } from "../../components/common/StatusFeedback";

export function CheckoutPage() {
  return (
    <PendingPageNotice
      title="Checkout y pagos"
      description="La selección de dirección de envío, creación de orden (/api/orders/checkout/) e integración con Wompi (/api/payments/initiate/) se implementarán en una fase posterior."
      phase="Fase de Checkout y Pagos"
    />
  );
}
