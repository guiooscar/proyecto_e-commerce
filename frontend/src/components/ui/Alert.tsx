import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import type { ReactNode } from "react";

type AlertVariant = "success" | "warning" | "error" | "info";

interface AlertProps {
  variant: AlertVariant;
  children: ReactNode;
  className?: string;
}

const VARIANT_STYLES: Record<AlertVariant, string> = {
  success:
    "border-atelier-success-border bg-atelier-success-bg text-atelier-success-text",
  warning:
    "border-atelier-warning-border bg-atelier-warning-bg text-atelier-warning-text",
  error:
    "border-atelier-error-border bg-atelier-error-bg text-atelier-error-text",
  info: "border-atelier-border bg-atelier-surface text-atelier-charcoal",
};

const VARIANT_ICONS: Record<AlertVariant, typeof Info> = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
  info: Info,
};

export function Alert({ variant, children, className = "" }: AlertProps) {
  const Icon = VARIANT_ICONS[variant];
  const role = variant === "error" || variant === "warning" ? "alert" : "status";

  return (
    <div
      role={role}
      className={`flex items-start gap-2.5 border px-4 py-3 text-xs leading-5 ${VARIANT_STYLES[variant]} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
