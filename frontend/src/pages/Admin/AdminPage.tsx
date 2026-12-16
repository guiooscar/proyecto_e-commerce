import { PendingPageNotice } from "../../components/common/StatusFeedback";

export function AdminPage() {
  return (
    <PendingPageNotice
      title="Panel administrativo"
      description="La gestión de catálogo, inventario y pedidos administrativos (/api/orders/admin/) se implementará en la fase administrativa."
      phase="Fase Administrativa"
    />
  );
}
