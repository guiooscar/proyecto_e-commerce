import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

interface AdminModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  size?: "md" | "lg" | "xl";
  children: ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<AdminModalProps["size"]>, string> = {
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

export function AdminModal({
  open,
  title,
  subtitle,
  onClose,
  size = "lg",
  children,
}: AdminModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-atelier-black/45 p-4 backdrop-blur-[1px] motion-safe:animate-[atelier-fade-in_180ms_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col border border-atelier-border bg-atelier-white shadow-xl motion-safe:animate-[atelier-hero-in_220ms_ease-out] ${SIZE_CLASSES[size]}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-atelier-border px-6 py-4">
          <div className="min-w-0">
            <h2
              id="admin-modal-title"
              className="text-base font-medium tracking-tight text-atelier-black"
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-atelier-muted">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="flex h-8 w-8 shrink-0 items-center justify-center border border-transparent text-atelier-muted transition-colors hover:border-atelier-border hover:text-atelier-black"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
