import { ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { LoadingState } from "../common/StatusFeedback";

export function AdminRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="atelier-container py-20">
        <LoadingState label="Verificando permisos..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return (
      <section className="atelier-container py-20">
        <div className="mx-auto max-w-lg border border-[#E8E8E8] bg-[#FFFFFF] p-8 text-center sm:p-12">
          <ShieldAlert className="mx-auto h-7 w-7 text-[#111111]" />
          <p className="atelier-eyebrow mt-4">Acceso restringido</p>
          <h1 className="mt-2 text-2xl font-light text-[#111111]">
            No tienes permisos administrativos
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#777777]">
            Esta sección está reservada para cuentas con roles de gestión autorizados en ATELIER.
          </p>
          <div className="mt-8">
            <Link to="/" className="atelier-btn-secondary">
              Volver al inicio
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
