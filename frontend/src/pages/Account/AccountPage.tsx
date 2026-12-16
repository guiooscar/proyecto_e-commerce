import { PendingPageNotice } from "../../components/common/StatusFeedback";

export function AccountPage() {
  return (
    <PendingPageNotice
      title="Cuenta del cliente"
      description="La consulta de perfil (/api/auth/me/), historial de pedidos (/api/orders/) y gestión de direcciones se implementarán en una fase posterior."
      phase="Fase de Cuenta y Pedidos"
    />
  );
}
