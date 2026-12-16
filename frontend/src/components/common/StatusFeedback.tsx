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
      className="flex flex-col items-center justify-center py-20 text-atelier-muted"
    >
      <Loader2 className="h-5 w-5 animate-spin text-atelier-black" />
      <p className="mt-3 text-xs tracking-[0.14em] uppercase">{label}</p>
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Cargando productos"
      className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-3 xl:grid-cols-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="animate-pulse">
          <div className="aspect-[3/4] w-full bg-atelier-surface" />
          <div className="mt-4 h-3 w-20 bg-atelier-surface" />
          <div className="mt-2 h-4 w-3/4 bg-atelier-surface" />
          <div className="mt-2 h-4 w-1/3 bg-atelier-surface" />
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="border border-atelier-error-border bg-atelier-error-bg px-6 py-12 text-center"
    >
      <AlertCircle className="mx-auto h-6 w-6 text-atelier-error-text" />
      <p className="mx-auto mt-3 max-w-md text-sm text-atelier-error-text">{message}</p>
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
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}) {
  return (
    <div className="border border-atelier-border bg-atelier-surface/60 px-6 py-16 text-center">
      <PackageOpen className="mx-auto h-6 w-6 text-atelier-muted" />
      <h3 className="mt-4 text-base font-medium text-atelier-black">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-atelier-muted">{description}</p>
      {actionLabel && actionTo && (
        <Link to={actionTo} className="atelier-btn-secondary mt-6">
          {actionLabel}
        </Link>
      )}
      {actionLabel && !actionTo && onAction && (
        <button type="button" onClick={onAction} className="atelier-btn-secondary mt-6">
          {actionLabel}
        </button>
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
      <div className="mx-auto max-w-xl border border-atelier-border bg-atelier-white p-8 sm:p-12">
        <p className="atelier-eyebrow">{phase}</p>
        <h1 className="mt-3 text-2xl font-light tracking-tight text-atelier-black sm:text-3xl">
          {title}
        </h1>
        <p className="mt-4 text-sm leading-6 text-atelier-muted">{description}</p>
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
