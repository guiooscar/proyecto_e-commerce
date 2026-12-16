import {
  ArrowDownLeft,
  ArrowUpRight,
  History,
  PackageCheck,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { AdminBadge, type BadgeTone } from "../../components/admin/AdminBadge";
import { AdminConfirmDialog } from "../../components/admin/AdminConfirmDialog";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminPagination } from "../../components/admin/AdminPagination";
import { AdminTableSkeleton } from "../../components/admin/AdminTableSkeleton";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { LOW_STOCK_THRESHOLD } from "../../hooks/admin/useAdminDashboard";
import {
  useAdjustInventoryMutation,
  useAdminStockVariants,
  useInventoryMovements,
} from "../../hooks/admin/useAdminInventory";
import { useDebounce } from "../../hooks/admin/useDebounce";
import type {
  InventoryAdjustPayload,
  InventoryMovementType,
  ManualMovementType,
  ProductVariant,
} from "../../types/admin.types";
import type { ApiError } from "../../types/api.types";
import {
  formatDateTime,
  MOVEMENT_TYPE_LABELS,
} from "../../utils/adminPermissions";

const MOVEMENT_TONE: Record<InventoryMovementType, BadgeTone> = {
  IN: "success",
  OUT: "error",
  ADJUSTMENT: "info",
  ORDER_DEDUCTION: "warning",
  ORDER_RELEASE: "success",
};

function getErrorMessage(error: unknown, fallback: string): string {
  const apiErr = error as ApiError | undefined;
  return apiErr?.message || fallback;
}

export function InventoryPage() {
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";

  const [activeTab, setActiveTab] = useState<"stock" | "movements">("stock");

  // Filtros de existencias
  const [stockSearch, setStockSearch] = useState(initialSearch);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [stockPage, setStockPage] = useState(1);

  // Filtros de movimientos
  const [movSearch, setMovSearch] = useState("");
  const [movType, setMovType] = useState<InventoryMovementType | "">("");
  const [movPage, setMovPage] = useState(1);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Modal de ajuste
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    null,
  );
  const [movementType, setMovementType] = useState<ManualMovementType>("IN");
  const [quantityInput, setQuantityInput] = useState("1");
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingPayload, setPendingPayload] =
    useState<InventoryAdjustPayload | null>(null);

  const debouncedStockSearch = useDebounce(stockSearch, 350);
  const debouncedMovSearch = useDebounce(movSearch, 350);

  const stockQuery = useAdminStockVariants({
    search: debouncedStockSearch || undefined,
    ordering: "stock",
    page: stockPage,
  });

  const movementsQuery = useInventoryMovements({
    search: debouncedMovSearch || undefined,
    movement_type: movType || undefined,
    ordering: "-created_at",
    page: movPage,
  });

  const adjustMutation = useAdjustInventoryMutation();

  const rawVariants = stockQuery.data?.results ?? [];
  const visibleVariants = lowStockOnly
    ? rawVariants.filter((v) => v.stock <= LOW_STOCK_THRESHOLD)
    : rawVariants;

  const movements = movementsQuery.data?.results ?? [];

  const openAdjustModal = (variant: ProductVariant) => {
    setSelectedVariant(variant);
    setMovementType("IN");
    setQuantityInput("1");
    setReason("");
    setReference("");
    setFormError(null);
    setPendingPayload(null);
  };

  const computeSignedDelta = (): number => {
    const parsed = Number.parseInt(quantityInput, 10);
    if (Number.isNaN(parsed)) return 0;
    if (movementType === "IN") return Math.abs(parsed);
    if (movementType === "OUT") return -Math.abs(parsed);
    return parsed;
  };

  const previewDelta = computeSignedDelta();
  const previewNewStock = selectedVariant
    ? selectedVariant.stock + previewDelta
    : 0;

  const handlePrepareAdjustment = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!selectedVariant) return;

    const delta = computeSignedDelta();
    const trimmedReason = reason.trim();

    if (delta === 0) {
      setFormError("La variación de cantidad debe ser distinta de 0.");
      return;
    }
    if (selectedVariant.stock + delta < 0) {
      setFormError(
        `El stock resultante no puede ser negativo (actual: ${selectedVariant.stock}).`,
      );
      return;
    }
    if (!trimmedReason) {
      setFormError("El motivo del ajuste es obligatorio.");
      return;
    }

    setPendingPayload({
      variant_id: selectedVariant.id,
      movement_type: movementType,
      quantity_delta: delta,
      reason: trimmedReason,
      reference: reference.trim() || undefined,
    });
  };

  const handleConfirmAdjustment = async () => {
    if (!pendingPayload || !selectedVariant) return;
    setFeedback(null);
    try {
      const movement = await adjustMutation.mutateAsync(pendingPayload);
      setFeedback({
        type: "success",
        text: `Ajuste registrado en ${movement.sku}: ${movement.previous_stock} → ${movement.new_stock} unidades.`,
      });
      setPendingPayload(null);
      setSelectedVariant(null);
    } catch (error) {
      setFormError(
        getErrorMessage(error, "No se pudo aplicar el ajuste de inventario."),
      );
      setPendingPayload(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="atelier-eyebrow">Operación</p>
          <h2 className="mt-1 text-2xl font-light tracking-tight text-atelier-black">
            Control de inventario
          </h2>
        </div>

        <div className="inline-flex border border-atelier-border bg-atelier-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab("stock")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium tracking-[0.1em] uppercase transition-colors ${
              activeTab === "stock"
                ? "bg-atelier-black text-atelier-white"
                : "text-atelier-muted hover:text-atelier-black"
            }`}
          >
            <PackageCheck className="h-3.5 w-3.5" />
            Existencias
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("movements")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium tracking-[0.1em] uppercase transition-colors ${
              activeTab === "movements"
                ? "bg-atelier-black text-atelier-white"
                : "text-atelier-muted hover:text-atelier-black"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Movimientos
          </button>
        </div>
      </div>

      {feedback ? (
        <Alert variant={feedback.type}>{feedback.text}</Alert>
      ) : null}

      {activeTab === "stock" ? (
        <>
          <div className="flex flex-col gap-3 border border-atelier-border bg-atelier-white p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-atelier-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={stockSearch}
                onChange={(e) => {
                  setStockSearch(e.target.value);
                  setStockPage(1);
                }}
                placeholder="Buscar por SKU, color o nombre del producto..."
                className="atelier-input pl-9"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="h-4 w-4 accent-atelier-black"
              />
              <span>Solo bajo stock (≤ {LOW_STOCK_THRESHOLD})</span>
            </label>
          </div>

          {stockQuery.isLoading ? (
            <AdminTableSkeleton rows={6} columns={6} />
          ) : stockQuery.isError ? (
            <Alert variant="error">
              {getErrorMessage(
                stockQuery.error,
                "No se pudieron consultar las existencias.",
              )}
            </Alert>
          ) : visibleVariants.length === 0 ? (
            <div className="border border-atelier-border bg-atelier-white p-10 text-center text-sm text-atelier-muted">
              No se encontraron variantes con los filtros seleccionados.
            </div>
          ) : (
            <div className="border border-atelier-border bg-atelier-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-atelier-border bg-atelier-surface text-[11px] font-medium tracking-[0.12em] text-atelier-muted uppercase">
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Talla / Color</th>
                      <th className="px-4 py-3">Existencia</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-atelier-border">
                    {visibleVariants.map((variant) => (
                      <tr
                        key={variant.id}
                        className="transition-colors hover:bg-atelier-elevated"
                      >
                        <td className="px-4 py-3 font-mono text-xs font-medium text-atelier-black">
                          {variant.sku}
                        </td>
                        <td className="px-4 py-3 text-xs text-atelier-charcoal">
                          Talla {variant.size} · {variant.color}
                        </td>
                        <td className="px-4 py-3">
                          <AdminBadge
                            tone={
                              variant.stock === 0
                                ? "error"
                                : variant.stock <= LOW_STOCK_THRESHOLD
                                  ? "warning"
                                  : "success"
                            }
                          >
                            {variant.stock} uds
                          </AdminBadge>
                        </td>
                        <td className="px-4 py-3">
                          <AdminBadge
                            tone={variant.is_active ? "neutral" : "error"}
                          >
                            {variant.is_active ? "Activa" : "Inactiva"}
                          </AdminBadge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openAdjustModal(variant)}
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                            Ajustar stock
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-4 pb-4">
                <AdminPagination
                  page={stockPage}
                  count={stockQuery.data?.count ?? 0}
                  hasNext={Boolean(stockQuery.data?.next)}
                  hasPrevious={Boolean(stockQuery.data?.previous)}
                  onPageChange={setStockPage}
                />
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 border border-atelier-border bg-atelier-white p-4 sm:grid-cols-12">
            <div className="relative sm:col-span-8">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-atelier-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={movSearch}
                onChange={(e) => {
                  setMovSearch(e.target.value);
                  setMovPage(1);
                }}
                placeholder="Buscar por SKU, motivo o referencia..."
                className="atelier-input pl-9"
              />
            </div>

            <div className="sm:col-span-4">
              <select
                value={movType}
                onChange={(e) => {
                  setMovType(e.target.value as InventoryMovementType | "");
                  setMovPage(1);
                }}
                className="atelier-input"
                aria-label="Filtrar por tipo de movimiento"
              >
                <option value="">Todos los tipos</option>
                {(
                  Object.keys(MOVEMENT_TYPE_LABELS) as InventoryMovementType[]
                ).map((key) => (
                  <option key={key} value={key}>
                    {MOVEMENT_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {movementsQuery.isLoading ? (
            <AdminTableSkeleton rows={6} columns={6} />
          ) : movementsQuery.isError ? (
            <Alert variant="error">
              {getErrorMessage(
                movementsQuery.error,
                "No se pudo cargar el historial de movimientos (verifica permisos de Admin o CatalogManager).",
              )}
            </Alert>
          ) : movements.length === 0 ? (
            <div className="border border-atelier-border bg-atelier-white p-10 text-center text-sm text-atelier-muted">
              No hay movimientos de inventario registrados.
            </div>
          ) : (
            <div className="border border-atelier-border bg-atelier-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-atelier-border bg-atelier-surface text-[11px] font-medium tracking-[0.12em] text-atelier-muted uppercase">
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Tipo</th>
                      <th className="px-4 py-3">Variación</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3">Motivo / Responsable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-atelier-border">
                    {movements.map((mov) => {
                      const isPositive = mov.quantity_delta >= 0;
                      return (
                        <tr
                          key={mov.id}
                          className="transition-colors hover:bg-atelier-elevated"
                        >
                          <td className="px-4 py-3 text-xs text-atelier-muted">
                            {formatDateTime(mov.created_at)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-medium text-atelier-black">
                            {mov.sku}
                          </td>
                          <td className="px-4 py-3">
                            <AdminBadge tone={MOVEMENT_TONE[mov.movement_type]}>
                              {MOVEMENT_TYPE_LABELS[mov.movement_type]}
                            </AdminBadge>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 font-mono text-xs font-medium ${
                                isPositive
                                  ? "text-atelier-success-text"
                                  : "text-atelier-error-text"
                              }`}
                            >
                              {isPositive ? (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              ) : (
                                <ArrowDownLeft className="h-3.5 w-3.5" />
                              )}
                              {isPositive
                                ? `+${mov.quantity_delta}`
                                : mov.quantity_delta}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-atelier-charcoal">
                            {mov.previous_stock} →{" "}
                            <strong className="text-atelier-black">
                              {mov.new_stock}
                            </strong>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <p className="text-atelier-black">{mov.reason}</p>
                            <p className="text-[11px] text-atelier-muted">
                              {mov.reference ? `Ref: ${mov.reference} · ` : ""}
                              {mov.created_by_email ?? "Sistema"}
                            </p>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="px-4 pb-4">
                <AdminPagination
                  page={movPage}
                  count={movementsQuery.data?.count ?? 0}
                  hasNext={Boolean(movementsQuery.data?.next)}
                  hasPrevious={Boolean(movementsQuery.data?.previous)}
                  onPageChange={setMovPage}
                />
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal de formulario de ajuste */}
      <AdminModal
        open={Boolean(selectedVariant)}
        title="Ajustar inventario"
        subtitle={
          selectedVariant
            ? `SKU ${selectedVariant.sku} · Talla ${selectedVariant.size} · ${selectedVariant.color} (Stock actual: ${selectedVariant.stock})`
            : undefined
        }
        onClose={() => setSelectedVariant(null)}
        size="md"
      >
        <form onSubmit={handlePrepareAdjustment} className="space-y-4">
          {formError ? <Alert variant="error">{formError}</Alert> : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inv-type"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Tipo de movimiento *
              </label>
              <select
                id="inv-type"
                value={movementType}
                onChange={(e) =>
                  setMovementType(e.target.value as ManualMovementType)
                }
                className="atelier-input"
              >
                <option value="IN">Entrada (+)</option>
                <option value="OUT">Salida (-)</option>
                <option value="ADJUSTMENT">Ajuste manual (+/-)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="inv-qty"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                {movementType === "ADJUSTMENT"
                  ? "Variación (+/-) *"
                  : "Cantidad *"}
              </label>
              <input
                id="inv-qty"
                type="number"
                required
                step="1"
                min={movementType === "ADJUSTMENT" ? undefined : 1}
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                className="atelier-input font-mono"
              />
            </div>
          </div>

          {selectedVariant ? (
            <div className="flex items-center justify-between border border-atelier-border bg-atelier-surface px-4 py-3 text-xs">
              <span className="text-atelier-muted">Stock proyectado:</span>
              <span
                className={`font-mono font-medium ${
                  previewNewStock < 0
                    ? "text-atelier-error-text"
                    : "text-atelier-black"
                }`}
              >
                {selectedVariant.stock} → {previewNewStock} unidades
              </span>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="inv-reason"
              className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
            >
              Motivo del ajuste *
            </label>
            <input
              id="inv-reason"
              type="text"
              required
              maxLength={255}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="atelier-input"
              placeholder="Ej. Reposición de proveedor / Conteo físico"
            />
          </div>

          <div>
            <label
              htmlFor="inv-ref"
              className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
            >
              Referencia (opcional)
            </label>
            <input
              id="inv-ref"
              type="text"
              maxLength={64}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="atelier-input"
              placeholder="Ej. FAC-2026-0042"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-atelier-border pt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSelectedVariant(null)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Revisar y confirmar
            </Button>
          </div>
        </form>
      </AdminModal>

      {/* Confirmación obligatoria antes de ejecutar el ajuste */}
      <AdminConfirmDialog
        open={Boolean(pendingPayload)}
        title="Confirmar ajuste de inventario"
        loading={adjustMutation.isPending}
        confirmLabel="Aplicar ajuste"
        onCancel={() => setPendingPayload(null)}
        onConfirm={() => void handleConfirmAdjustment()}
        description={
          pendingPayload && selectedVariant ? (
            <div className="space-y-2">
              <p>
                Se registrará un movimiento de tipo{" "}
                <strong>{MOVEMENT_TYPE_LABELS[pendingPayload.movement_type]}</strong>{" "}
                para <strong className="font-mono">{selectedVariant.sku}</strong>.
              </p>
              <p className="font-mono text-xs">
                Variación:{" "}
                {pendingPayload.quantity_delta > 0
                  ? `+${pendingPayload.quantity_delta}`
                  : pendingPayload.quantity_delta}{" "}
                · Stock: {selectedVariant.stock} →{" "}
                {selectedVariant.stock + pendingPayload.quantity_delta}
              </p>
              <p className="text-xs text-atelier-muted">
                Motivo: {pendingPayload.reason}
              </p>
            </div>
          ) : null
        }
      />
    </div>
  );
}
