import type { LucideIcon } from "lucide-react";

interface AdminStatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon: LucideIcon;
  loading?: boolean;
  tone?: "default" | "warning" | "success" | "muted";
}

const ICON_TONE: Record<NonNullable<AdminStatCardProps["tone"]>, string> = {
  default: "bg-atelier-surface text-atelier-black",
  warning: "bg-atelier-warning-bg text-atelier-warning-text",
  success: "bg-atelier-success-bg text-atelier-success-text",
  muted: "bg-atelier-surface text-atelier-muted",
};

export function AdminStatCard({
  label,
  value,
  helper,
  icon: Icon,
  loading = false,
  tone = "default",
}: AdminStatCardProps) {
  return (
    <article className="border border-atelier-border bg-atelier-white p-5 transition-colors duration-200 hover:border-atelier-black/30">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-[0.14em] text-atelier-muted uppercase">
            {label}
          </p>
          {loading ? (
            <div className="mt-3 h-7 w-20 animate-pulse bg-atelier-surface" />
          ) : (
            <p className="mt-2 text-2xl font-light tracking-tight text-atelier-black">
              {value}
            </p>
          )}
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center border border-atelier-border ${ICON_TONE[tone]}`}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>
      {helper ? (
        <p className="mt-3 text-xs leading-5 text-atelier-muted">{helper}</p>
      ) : null}
    </article>
  );
}
