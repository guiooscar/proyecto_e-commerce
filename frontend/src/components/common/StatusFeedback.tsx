import { AlertCircle, Loader2, PackageOpen } from "lucide-react";
import { Link } from "react-router-dom";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function LoadingState({ label = "Cargando..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center py-20 text-[#777777]"
    >
      <Loader2 className="h-5 w-5 animate-spin text-[#111111]" />
      <p className="mt-3 text-xs tracking-[0.14em] uppercase">{label}</p>
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Cargando productos"
      className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="animate-pulse">
          <div className="aspect-[3/4] w-full bg-[#F5F5F3]" />
          <div className="mt-4 h-3 w-20 bg-[#F5F5F3]" />
          <div className="mt-2 h-4 w-3/4 bg-[#F5F5F3]" />
          <div className="mt-2 h-4 w-1/3 bg-[#F5F5F3]" />
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="border border-[#E8E8E8] bg-[#F5F5F3] px-6 py-12 text-center"
    >
      <AlertCircle className="mx-auto h-6 w-6 text-[#333333]" />
      <p className="mx-auto mt-3 max-w-md text-sm text-[#333333]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="atelier-btn-secondary mt-6"
        >
          Reintentar
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionTo,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
}) {
  return (
    <div className="border border-[#E8E8E8] bg-[#F5F5F3]/60 px-6 py-16 text-center">
      <PackageOpen className="mx-auto h-6 w-6 text-[#777777]" />
      <h3 className="mt-4 text-base font-medium text-[#111111]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#777777]">{description}</p>
      {actionLabel && actionTo && (
        <Link to={actionTo} className="atelier-btn-secondary mt-6">
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

export function PendingPageNotice({
  title,
  description,
  phase = "Próxima fase",
}: {
  title: string;
  description: string;
  phase?: string;
}) {
  return (
    <section className="atelier-container py-20 sm:py-28">
      <div className="mx-auto max-w-xl border border-[#E8E8E8] bg-[#FFFFFF] p-8 sm:p-12">
        <p className="atelier-eyebrow">{phase}</p>
        <h1 className="mt-3 text-2xl font-medium tracking-tight text-[#111111] sm:text-3xl">
          {title}
        </h1>
        <p className="mt-4 text-sm leading-6 text-[#777777]">{description}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/catalog" className="atelier-btn-primary">
            Explorar colección
          </Link>
          <Link to="/" className="atelier-btn-secondary">
            Volver al inicio
          </Link>
        </div>
      </div>
    </section>
  );
}
