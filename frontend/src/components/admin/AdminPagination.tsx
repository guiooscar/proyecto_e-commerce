import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../ui/Button";

interface AdminPaginationProps {
  page: number;
  count: number;
  pageSize?: number;
  hasNext: boolean;
  hasPrevious: boolean;
  onPageChange: (nextPage: number) => void;
}

export function AdminPagination({
  page,
  count,
  pageSize = 20,
  hasNext,
  hasPrevious,
  onPageChange,
}: AdminPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  if (count === 0) {
    return null;
  }

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, count);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-atelier-border pt-4 sm:flex-row">
      <p className="text-xs text-atelier-muted">
        Mostrando <span className="font-medium text-atelier-black">{start}</span>–
        <span className="font-medium text-atelier-black">{end}</span> de{" "}
        <span className="font-medium text-atelier-black">{count}</span> registros ·
        Página {page} de {totalPages}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={!hasPrevious || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Anterior
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={!hasNext || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Siguiente
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
