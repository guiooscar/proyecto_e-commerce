import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { AdminModal } from "./AdminModal";
import { Button } from "../ui/Button";

interface AdminConfirmDialogProps {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AdminConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: AdminConfirmDialogProps) {
  return (
    <AdminModal open={open} title={title} onClose={onCancel} size="md">
      <div className="flex items-start gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center border ${
            danger
              ? "border-atelier-error-border bg-atelier-error-bg text-atelier-error-text"
              : "border-atelier-warning-border bg-atelier-warning-bg text-atelier-warning-text"
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 text-sm leading-6 text-atelier-charcoal">
          {description}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-atelier-border pt-4">
        <Button
          variant="secondary"
          size="sm"
          onClick={onCancel}
          disabled={loading}
        >
          {cancelLabel}
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          size="sm"
          onClick={onConfirm}
          loading={loading}
          loadingText="Procesando..."
        >
          {confirmLabel}
        </Button>
      </div>
    </AdminModal>
  );
}
