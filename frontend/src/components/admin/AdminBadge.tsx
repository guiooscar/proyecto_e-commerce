import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "success" | "warning" | "error" | "info";

interface AdminBadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "border-atelier-border bg-atelier-surface text-atelier-charcoal",
  success:
    "border-atelier-success-border bg-atelier-success-bg text-atelier-success-text",
  warning:
    "border-atelier-warning-border bg-atelier-warning-bg text-atelier-warning-text",
  error:
    "border-atelier-error-border bg-atelier-error-bg text-atelier-error-text",
  info: "border-atelier-black/20 bg-atelier-white text-atelier-black",
};

export function AdminBadge({
  tone = "neutral",
  children,
  className = "",
}: AdminBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[11px] font-medium tracking-[0.06em] uppercase ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
