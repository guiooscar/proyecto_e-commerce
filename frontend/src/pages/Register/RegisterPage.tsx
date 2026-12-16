import { PendingPageNotice } from "../../components/common/StatusFeedback";

export function RegisterPage() {
  return (
    <PendingPageNotice
      title="Registro de cuenta"
      description="El registro de nuevos clientes (/api/auth/register/) se integrará junto con el módulo de autenticación."
      phase="Fase de Autenticación"
    />
  );
}
