import { PendingPageNotice } from "../../components/common/StatusFeedback";

export function LoginPage() {
  return (
    <PendingPageNotice
      title="Inicio de sesión"
      description="El flujo completo de autenticación JWT (/api/auth/login/) y fusión de carrito anónimo se implementará en la siguiente fase."
      phase="Fase de Autenticación"
    />
  );
}
