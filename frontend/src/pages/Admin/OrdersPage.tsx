import {
  Ban,
  Eye,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  Truck,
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
import {
  useAdminOrderDetail,
  useAdminOrderMutations,
  useAdminOrders,
} from "../../hooks/admin/useAdminOrders";
import { useDebounce } from "../../hooks/admin/useDebounce";
import type {
  AdminOrder,
  OrderStatus,
  ShipmentStatus,
} from "../../types/admin.types";
import type { ApiError } from "../../types/api.types";
import {
  formatDateTime,
  formatShortDate,
  ORDER_ALLOWED_TRANSITIONS,
  ORDER_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  SHIPMENT_STATUS_LABELS,
} from "../../utils/adminPermissions";
import { formatCurrency } from "../../utils/formatters";

const ORDER_STATUS_TONE: Record<OrderStatus, BadgeTone> = {
  PENDING: "warning",
  PAID: "success",
  PROCESSING: "info",
  SHIPPED: "info",
  DELIVERED: "success",
  CANCELLED: "error",
  REFUNDED: "neutral",
};

const ALL_ORDER_STATUSES: OrderStatus[] = [
  "PENDING",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

const ALL_SHIPMENT_STATUSES: ShipmentStatus[] = [
  "PENDING",
  "DISPATCHED",
  "IN_TRANSIT",
  "DELIVERED",
  "ISSUE",
];

function getErrorMessage(error: unknown, fallback: string): string {
  const apiErr = error as ApiError | undefined;
  return apiErr?.message || fallback;
}

export function OrdersPage() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("search") ?? "");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "">("");
  const [createdAfter, setCreatedAfter] = useState("");
  const [createdBefore, setCreatedBefore] = useState("");
  const [ordering, setOrdering] = useState("-created_at");
  const [page, setPage] = useState(1);

  const [selectedOrderNumber, setSelectedOrderNumber] = useState<string | null>(
    null,
  );
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Formularios dentro del detalle de pedido
  const [nextStatus, setNextStatus] = useState<OrderStatus | "">("");
  const [transitionReason, setTransitionReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const [carrier, setCarrier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [shipmentStatus, setShipmentStatus] =
    useState<ShipmentStatus>("DISPATCHED");
  const [shipmentNotes, setShipmentNotes] = useState("");

  const [eventStatus, setEventStatus] = useState<ShipmentStatus>("IN_TRANSIT");
  const [eventDescription, setEventDescription] = useState("");
  const [eventLocation, setEventLocation] = useState("");

  const [refundNotes, setRefundNotes] = useState("");
  const [confirmRefundOpen, setConfirmRefundOpen] = useState(false);

  const debouncedSearch = useDebounce(search, 350);

  const ordersQuery = useAdminOrders({
    search: debouncedSearch || undefined,
    status: statusFilter || undefined,
    created_after: createdAfter || undefined,
    created_before: createdBefore || undefined,
    ordering,
    page,
  });

  const detailQuery = useAdminOrderDetail(selectedOrderNumber);
  const {
    transitionMutation,
    cancelMutation,
    shipmentMutation,
    shipmentEventMutation,
    refundConfirmMutation,
  } = useAdminOrderMutations();

  const orders = ordersQuery.data?.results ?? [];
  const activeOrder: AdminOrder | undefined = detailQuery.data;

  const openOrderDetail = (order: AdminOrder) => {
    setSelectedOrderNumber(order.order_number);
    setActionFeedback(null);
    setNextStatus("");
    setTransitionReason("");
    setCancelReason("");
    setCarrier(order.shipment?.carrier ?? "");
    setTrackingNumber(order.shipment?.tracking_number ?? "");
    setShipmentStatus(order.shipment?.status ?? "DISPATCHED");
    setShipmentNotes(order.shipment?.notes ?? "");
    setEventDescription("");
    setEventLocation("");
    setRefundNotes("");
  };

  const allowedTransitions = activeOrder
    ? ORDER_ALLOWED_TRANSITIONS[activeOrder.status].filter(
        (st) => st !== "CANCELLED",
      )
    : [];

  const canCancelOrder = activeOrder
    ? ORDER_ALLOWED_TRANSITIONS[activeOrder.status].includes("CANCELLED")
    : false;

  const hasPendingRefund = Boolean(
    activeOrder?.refund_requests.some(
      (ref) => ref.status === "REQUESTED" || ref.status === "APPROVED",
    ),
  );

  const handleTransition = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeOrder || !nextStatus) return;
    setActionFeedback(null);
    try {
      await transitionMutation.mutateAsync({
        orderNumber: activeOrder.order_number,
        payload: {
          status: nextStatus,
          reason: transitionReason.trim() || undefined,
        },
      });
      setActionFeedback({
        type: "success",
        text: `Estado actualizado a "${ORDER_STATUS_LABELS[nextStatus]}".`,
      });
      setNextStatus("");
      setTransitionReason("");
    } catch (error) {
      setActionFeedback({
        type: "error",
        text: getErrorMessage(
          error,
          "No se pudo cambiar el estado del pedido.",
        ),
      });
    }
  };

  const handleConfirmCancel = async () => {
    if (!activeOrder || !cancelReason.trim()) return;
    setActionFeedback(null);
    try {
      await cancelMutation.mutateAsync({
        orderNumber: activeOrder.order_number,
        payload: { reason: cancelReason.trim() },
      });
      setActionFeedback({
        type: "success",
        text: `Pedido ${activeOrder.order_number} cancelado correctamente.`,
      });
      setCancelReason("");
      setConfirmCancelOpen(false);
    } catch (error) {
      setActionFeedback({
        type: "error",
        text: getErrorMessage(error, "No se pudo cancelar el pedido."),
      });
      setConfirmCancelOpen(false);
    }
  };

  const handleUpsertShipment = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeOrder || !carrier.trim()) return;
    setActionFeedback(null);
    try {
      await shipmentMutation.mutateAsync({
        orderNumber: activeOrder.order_number,
        payload: {
          carrier: carrier.trim(),
          tracking_number: trackingNumber.trim(),
          status: shipmentStatus,
          notes: shipmentNotes.trim(),
        },
      });
      setActionFeedback({
        type: "success",
        text: "Información de envío guardada correctamente.",
      });
    } catch (error) {
      setActionFeedback({
        type: "error",
        text: getErrorMessage(
          error,
          "No se pudo guardar la información del envío.",
        ),
      });
    }
  };

  const handleAddShipmentEvent = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeOrder || !eventDescription.trim()) return;
    setActionFeedback(null);
    try {
      await shipmentEventMutation.mutateAsync({
        orderNumber: activeOrder.order_number,
        payload: {
          status: eventStatus,
          description: eventDescription.trim(),
          location: eventLocation.trim(),
        },
      });
      setActionFeedback({
        type: "success",
        text: "Evento de seguimiento registrado.",
      });
      setEventDescription("");
      setEventLocation("");
    } catch (error) {
      setActionFeedback({
        type: "error",
        text: getErrorMessage(
          error,
          "No se pudo registrar el evento de envío.",
        ),
      });
    }
  };

  const handleConfirmRefund = async () => {
    if (!activeOrder) return;
    setActionFeedback(null);
    try {
      await refundConfirmMutation.mutateAsync({
        orderNumber: activeOrder.order_number,
        payload: { resolution_notes: refundNotes.trim() },
      });
      setActionFeedback({
        type: "success",
        text: "Reembolso confirmado correctamente.",
      });
      setRefundNotes("");
      setConfirmRefundOpen(false);
    } catch (error) {
      setActionFeedback({
        type: "error",
        text: getErrorMessage(error, "No se pudo confirmar el reembolso."),
      });
      setConfirmRefundOpen(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="atelier-eyebrow">Ventas y logística</p>
        <h2 className="mt-1 text-2xl font-light tracking-tight text-atelier-black">
          Gestión de pedidos
        </h2>
      </div>

      {/* Filtros de pedidos */}
      <div className="grid grid-cols-1 gap-3 border border-atelier-border bg-atelier-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-atelier-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por número, correo o destinatario..."
            className="atelier-input pl-9"
          />
        </div>

        <div className="md:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as OrderStatus | "");
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Filtrar por estado"
          >
            <option value="">Todos los estados</option>
            {ALL_ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {ORDER_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <input
            type="date"
            value={createdAfter}
            onChange={(e) => {
              setCreatedAfter(e.target.value);
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Fecha desde"
            title="Desde"
          />
        </div>

        <div className="md:col-span-2">
          <input
            type="date"
            value={createdBefore}
            onChange={(e) => {
              setCreatedBefore(e.target.value);
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Fecha hasta"
            title="Hasta"
          />
        </div>

        <div className="md:col-span-2">
          <select
            value={ordering}
            onChange={(e) => {
              setOrdering(e.target.value);
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Ordenar pedidos"
          >
            <option value="-created_at">Más recientes</option>
            <option value="created_at">Más antiguos</option>
            <option value="-total_amount">Mayor total</option>
            <option value="total_amount">Menor total</option>
          </select>
        </div>
      </div>

      {/* Tabla de pedidos */}
      {ordersQuery.isLoading ? (
        <AdminTableSkeleton rows={6} columns={6} />
      ) : ordersQuery.isError ? (
        <Alert variant="error">
          {getErrorMessage(
            ordersQuery.error,
            "No se pudieron cargar los pedidos (verifica permisos de Admin u OrderManager).",
          )}
        </Alert>
      ) : orders.length === 0 ? (
        <div className="border border-atelier-border bg-atelier-white p-10 text-center text-sm text-atelier-muted">
          No se encontraron pedidos con los criterios seleccionados.
        </div>
      ) : (
        <div className="border border-atelier-border bg-atelier-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-atelier-border bg-atelier-surface text-[11px] font-medium tracking-[0.12em] text-atelier-muted uppercase">
                  <th className="px-4 py-3">Pedido</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3 text-right">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-atelier-border">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition-colors hover:bg-atelier-elevated"
                  >
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-medium text-atelier-black">
                        {order.order_number}
                      </p>
                      <p className="text-[11px] text-atelier-muted">
                        {order.items.length} ítem(s)
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-atelier-black">
                        {order.shipping_recipient_name}
                      </p>
                      <p className="text-[11px] text-atelier-muted">
                        {order.customer_email}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-atelier-muted">
                      {formatShortDate(order.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <AdminBadge tone={ORDER_STATUS_TONE[order.status]}>
                        {ORDER_STATUS_LABELS[order.status]}
                      </AdminBadge>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-atelier-black">
                      {formatCurrency(order.total_amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openOrderDetail(order)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Gestionar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 pb-4">
            <AdminPagination
              page={page}
              count={ordersQuery.data?.count ?? 0}
              hasNext={Boolean(ordersQuery.data?.next)}
              hasPrevious={Boolean(ordersQuery.data?.previous)}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      {/* Modal de detalle y gestión de pedido */}
      <AdminModal
        open={Boolean(selectedOrderNumber)}
        title={
          activeOrder
            ? `Pedido ${activeOrder.order_number}`
            : `Cargando ${selectedOrderNumber ?? ""}...`
        }
        subtitle={
          activeOrder
            ? `Registrado el ${formatDateTime(activeOrder.created_at)}`
            : undefined
        }
        onClose={() => setSelectedOrderNumber(null)}
        size="xl"
      >
        {detailQuery.isLoading || !activeOrder ? (
          <AdminTableSkeleton rows={4} columns={3} />
        ) : (
          <div className="space-y-6">
            {actionFeedback ? (
              <Alert variant={actionFeedback.type}>{actionFeedback.text}</Alert>
            ) : null}

            {/* Cabecera de estado y resumen */}
            <div className="grid grid-cols-1 gap-4 border border-atelier-border bg-atelier-surface p-4 sm:grid-cols-3">
              <div>
                <p className="text-[11px] tracking-[0.12em] text-atelier-muted uppercase">
                  Estado actual
                </p>
                <div className="mt-1.5">
                  <AdminBadge tone={ORDER_STATUS_TONE[activeOrder.status]}>
                    {ORDER_STATUS_LABELS[activeOrder.status]}
                  </AdminBadge>
                </div>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-atelier-muted uppercase">
                  Cliente
                </p>
                <p className="mt-1 text-xs font-medium text-atelier-black">
                  {activeOrder.shipping_recipient_name}
                </p>
                <p className="text-xs text-atelier-muted">
                  {activeOrder.customer_email} · {activeOrder.shipping_phone}
                </p>
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] text-atelier-muted uppercase">
                  Dirección de envío
                </p>
                <p className="mt-1 text-xs text-atelier-charcoal">
                  {activeOrder.shipping_street_address}
                </p>
                <p className="text-xs text-atelier-muted">
                  {activeOrder.shipping_city}
                  {activeOrder.shipping_state
                    ? `, ${activeOrder.shipping_state}`
                    : ""}{" "}
                  · {activeOrder.shipping_country}
                </p>
              </div>
            </div>

            {/* Ítems del pedido */}
            <div>
              <h3 className="mb-2 text-xs font-medium tracking-[0.14em] text-atelier-black uppercase">
                Artículos ({activeOrder.items.length})
              </h3>
              <div className="overflow-x-auto border border-atelier-border">
                <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-atelier-border bg-atelier-surface text-[11px] text-atelier-muted uppercase">
                      <th className="px-3 py-2">Producto / SKU</th>
                      <th className="px-3 py-2">Variante</th>
                      <th className="px-3 py-2 text-right">Cant.</th>
                      <th className="px-3 py-2 text-right">Unitario</th>
                      <th className="px-3 py-2 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-atelier-border">
                    {activeOrder.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-atelier-black">
                            {item.product_name}
                          </p>
                          <p className="font-mono text-[11px] text-atelier-muted">
                            {item.sku}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-atelier-charcoal">
                          {item.size} · {item.color}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {item.quantity}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {formatCurrency(item.unit_price)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium text-atelier-black">
                          {formatCurrency(item.subtotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 flex flex-col items-end gap-1 text-xs text-atelier-charcoal">
                <p>Subtotal: {formatCurrency(activeOrder.subtotal)}</p>
                {Number.parseFloat(activeOrder.discount_amount) > 0 ? (
                  <p>Descuento: -{formatCurrency(activeOrder.discount_amount)}</p>
                ) : null}
                <p>Envío: {formatCurrency(activeOrder.shipping_cost)}</p>
                <p className="text-sm font-medium text-atelier-black">
                  Total: {formatCurrency(activeOrder.total_amount)}
                </p>
              </div>
            </div>

            {/* Acciones de estado (transición y cancelación) */}
            {allowedTransitions.length > 0 || canCancelOrder ? (
              <div className="grid grid-cols-1 gap-4 border-t border-atelier-border pt-5 lg:grid-cols-2">
                {allowedTransitions.length > 0 ? (
                  <form
                    onSubmit={handleTransition}
                    className="space-y-3 border border-atelier-border p-4"
                  >
                    <p className="flex items-center gap-1.5 text-xs font-medium tracking-[0.12em] text-atelier-black uppercase">
                      <RefreshCw className="h-3.5 w-3.5" />
                      Avanzar estado
                    </p>
                    <select
                      required
                      value={nextStatus}
                      onChange={(e) =>
                        setNextStatus(e.target.value as OrderStatus | "")
                      }
                      className="atelier-input"
                    >
                      <option value="">Selecciona nuevo estado</option>
                      {allowedTransitions.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      maxLength={255}
                      value={transitionReason}
                      onChange={(e) => setTransitionReason(e.target.value)}
                      placeholder="Nota opcional del cambio..."
                      className="atelier-input"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={!nextStatus}
                      loading={transitionMutation.isPending}
                      loadingText="Actualizando..."
                    >
                      Aplicar transición
                    </Button>
                  </form>
                ) : null}

                {canCancelOrder ? (
                  <div className="space-y-3 border border-atelier-error-border bg-atelier-error-bg/30 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-medium tracking-[0.12em] text-atelier-error-text uppercase">
                      <Ban className="h-3.5 w-3.5" />
                      Cancelar pedido
                    </p>
                    <input
                      type="text"
                      maxLength={500}
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Motivo obligatorio de cancelación..."
                      className="atelier-input"
                    />
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={!cancelReason.trim()}
                      onClick={() => setConfirmCancelOpen(true)}
                    >
                      Cancelar pedido
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Gestión de envío y eventos */}
            <div className="grid grid-cols-1 gap-4 border-t border-atelier-border pt-5 lg:grid-cols-2">
              <form
                onSubmit={handleUpsertShipment}
                className="space-y-3 border border-atelier-border p-4"
              >
                <p className="flex items-center gap-1.5 text-xs font-medium tracking-[0.12em] text-atelier-black uppercase">
                  <Truck className="h-3.5 w-3.5" />
                  {activeOrder.shipment ? "Actualizar envío" : "Registrar envío"}
                </p>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  placeholder="Transportadora * (ej. Coordinadora)"
                  className="atelier-input"
                />
                <input
                  type="text"
                  maxLength={120}
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="Número de guía (opcional)"
                  className="atelier-input font-mono"
                />
                <select
                  value={shipmentStatus}
                  onChange={(e) =>
                    setShipmentStatus(e.target.value as ShipmentStatus)
                  }
                  className="atelier-input"
                >
                  {ALL_SHIPMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {SHIPMENT_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={shipmentNotes}
                  onChange={(e) => setShipmentNotes(e.target.value)}
                  placeholder="Notas de despacho..."
                  className="atelier-input"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  loading={shipmentMutation.isPending}
                  loadingText="Guardando..."
                >
                  Guardar envío
                </Button>
              </form>

              {activeOrder.shipment ? (
                <form
                  onSubmit={handleAddShipmentEvent}
                  className="space-y-3 border border-atelier-border p-4"
                >
                  <p className="flex items-center gap-1.5 text-xs font-medium tracking-[0.12em] text-atelier-black uppercase">
                    <MapPin className="h-3.5 w-3.5" />
                    Agregar evento de envío
                  </p>
                  <select
                    value={eventStatus}
                    onChange={(e) =>
                      setEventStatus(e.target.value as ShipmentStatus)
                    }
                    className="atelier-input"
                  >
                    {ALL_SHIPMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {SHIPMENT_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    maxLength={255}
                    value={eventDescription}
                    onChange={(e) => setEventDescription(e.target.value)}
                    placeholder="Descripción de novedad *"
                    className="atelier-input"
                  />
                  <input
                    type="text"
                    maxLength={120}
                    value={eventLocation}
                    onChange={(e) => setEventLocation(e.target.value)}
                    placeholder="Ubicación (opcional, ej. Bogotá)"
                    className="atelier-input"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    loading={shipmentEventMutation.isPending}
                    loadingText="Registrando..."
                  >
                    Registrar evento
                  </Button>
                </form>
              ) : null}
            </div>

            {/* Reembolsos */}
            {activeOrder.refund_requests.length > 0 ? (
              <div className="space-y-3 border-t border-atelier-border pt-5">
                <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-atelier-black uppercase">
                  <RotateCcw className="h-3.5 w-3.5" />
                  Solicitudes de reembolso
                </h3>
                <div className="space-y-2">
                  {activeOrder.refund_requests.map((ref) => (
                    <div
                      key={ref.id}
                      className="flex flex-wrap items-center justify-between gap-2 border border-atelier-border bg-atelier-surface px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-medium text-atelier-black">
                          {formatCurrency(ref.amount)} ·{" "}
                          {REFUND_STATUS_LABELS[ref.status]}
                        </p>
                        <p className="text-atelier-muted">{ref.reason}</p>
                      </div>
                      <span className="text-[11px] text-atelier-muted">
                        {formatDateTime(ref.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
                {hasPendingRefund ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={refundNotes}
                      onChange={(e) => setRefundNotes(e.target.value)}
                      placeholder="Notas de resolución del reembolso (opcional)..."
                      className="atelier-input flex-1"
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setConfirmRefundOpen(true)}
                    >
                      Confirmar reembolso
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Historial de estados */}
            {activeOrder.status_history.length > 0 ? (
              <div className="space-y-2 border-t border-atelier-border pt-5">
                <h3 className="text-xs font-medium tracking-[0.14em] text-atelier-black uppercase">
                  Historial de estados
                </h3>
                <div className="divide-y divide-atelier-border border border-atelier-border text-xs">
                  {activeOrder.status_history.map((hist) => (
                    <div
                      key={hist.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div>
                        <span className="font-medium text-atelier-black">
                          {hist.previous_status
                            ? `${ORDER_STATUS_LABELS[hist.previous_status]} → `
                            : ""}
                          {ORDER_STATUS_LABELS[hist.new_status]}
                        </span>
                        {hist.reason ? (
                          <span className="ml-2 text-atelier-muted">
                            ({hist.reason})
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[11px] text-atelier-muted">
                        {formatDateTime(hist.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={confirmCancelOpen}
        title="Confirmar cancelación de pedido"
        danger
        loading={cancelMutation.isPending}
        confirmLabel="Sí, cancelar pedido"
        onCancel={() => setConfirmCancelOpen(false)}
        onConfirm={() => void handleConfirmCancel()}
        description={
          <p>
            ¿Seguro que deseas cancelar el pedido{" "}
            <strong className="font-mono">{activeOrder?.order_number}</strong>?
            El backend ejecutará las reglas de restitución de stock y reembolso
            correspondientes.
          </p>
        }
      />

      <AdminConfirmDialog
        open={confirmRefundOpen}
        title="Confirmar reembolso"
        loading={refundConfirmMutation.isPending}
        confirmLabel="Confirmar reembolso"
        onCancel={() => setConfirmRefundOpen(false)}
        onConfirm={() => void handleConfirmRefund()}
        description={
          <p>
            ¿Confirmas que el reembolso del pedido{" "}
            <strong className="font-mono">{activeOrder?.order_number}</strong> ha
            sido procesado?
          </p>
        }
      />
    </div>
  );
}
