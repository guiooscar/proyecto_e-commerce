import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  DollarSign,
  Package,
  PackageCheck,
  ShoppingBag,
} from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { AdminBadge, type BadgeTone } from "../../components/admin/AdminBadge";
import { AdminStatCard } from "../../components/admin/AdminStatCard";
import { AdminTableSkeleton } from "../../components/admin/AdminTableSkeleton";
import { Alert } from "../../components/ui/Alert";
import {
  LOW_STOCK_THRESHOLD,
  useAdminDashboard,
} from "../../hooks/admin/useAdminDashboard";
import { useAuth } from "../../hooks/useAuth";
import type { OrderStatus } from "../../types/admin.types";
import {
  formatShortDate,
  getAdminCapabilities,
  ORDER_STATUS_LABELS,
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

export function DashboardPage() {
  const { user } = useAuth();
  const capabilities = useMemo(() => getAdminCapabilities(user), [user]);

  const {
    statsQuery,
    lowStockVariantsQuery,
    lowStockVariants,
    recentOrdersQuery,
  } = useAdminDashboard(capabilities);

  const stats = statsQuery.data;
  const recentOrders = recentOrdersQuery.data?.results.slice(0, 8) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="atelier-eyebrow">Resumen operativo</p>
          <h2 className="mt-1 text-2xl font-light tracking-tight text-atelier-black">
            Estado general de la tienda
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {capabilities.canManageCatalog ? (
            <Link
              to="/admin/products"
              className="inline-flex min-h-9 items-center gap-1.5 border border-atelier-black bg-atelier-black px-4 py-2 text-[11px] font-medium tracking-[0.14em] text-atelier-white uppercase transition-colors hover:bg-atelier-charcoal"
            >
              Gestionar catálogo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
          {capabilities.canManageOrders ? (
            <Link
              to="/admin/orders"
              className="inline-flex min-h-9 items-center gap-1.5 border border-atelier-black bg-transparent px-4 py-2 text-[11px] font-medium tracking-[0.14em] text-atelier-black uppercase transition-colors hover:bg-atelier-black hover:text-atelier-white"
            >
              Ver pedidos
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      </div>

      {statsQuery.isError ? (
        <Alert variant="error">
          No se pudieron cargar las métricas agregadas del dashboard. Verifica
          tu conexión o permisos administrativos.
        </Alert>
      ) : null}

      {/* Tarjetas de indicadores reales */}
      <section
        aria-label="Indicadores principales"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {capabilities.canManageCatalog ? (
          <>
            <AdminStatCard
              label="Total de productos"
              value={stats?.total_products ?? 0}
              helper={`${stats?.total_categories ?? 0} categorías registradas`}
              icon={Package}
              loading={statsQuery.isLoading}
            />
            <AdminStatCard
              label="Productos activos"
              value={stats?.active_products ?? 0}
              helper="Visibles actualmente en la tienda"
              icon={PackageCheck}
              tone="success"
              loading={statsQuery.isLoading}
            />
            <AdminStatCard
              label={`Bajo inventario (≤ ${LOW_STOCK_THRESHOLD})`}
              value={stats?.low_stock_variants ?? 0}
              helper="Variantes activas por reponer"
              icon={AlertTriangle}
              tone={(stats?.low_stock_variants ?? 0) > 0 ? "warning" : "success"}
              loading={statsQuery.isLoading}
            />
          </>
        ) : null}

        {capabilities.canManageOrders ? (
          <>
            <AdminStatCard
              label="Ventas totales"
              value={formatCurrency(stats?.total_sales ?? "0")}
              helper="Pedidos pagados, en curso y entregados"
              icon={DollarSign}
              tone="success"
              loading={statsQuery.isLoading}
            />
            <AdminStatCard
              label="Total de pedidos"
              value={stats?.total_orders ?? 0}
              helper="Histórico completo de órdenes"
              icon={ShoppingBag}
              loading={statsQuery.isLoading}
            />
            <AdminStatCard
              label="Pedidos pendientes"
              value={stats?.pending_orders ?? 0}
              helper="Esperando confirmación de pago"
              icon={Clock}
              tone={(stats?.pending_orders ?? 0) > 0 ? "warning" : "default"}
              loading={statsQuery.isLoading}
            />
            <AdminStatCard
              label="Pedidos pagados"
              value={stats?.paid_orders ?? 0}
              helper="Listos para preparación y despacho"
              icon={CheckCircle2}
              tone="success"
              loading={statsQuery.isLoading}
            />
          </>
        ) : null}
      </section>

      {/* Paneles inferiores: Últimos pedidos y Alertas de bajo inventario */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {capabilities.canManageOrders ? (
          <section className="space-y-3 xl:col-span-7">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium tracking-[0.16em] text-atelier-black uppercase">
                Últimos pedidos registrados
              </h3>
              <Link
                to="/admin/orders"
                className="text-xs text-atelier-muted underline-offset-4 hover:text-atelier-black hover:underline"
              >
                Ver todos
              </Link>
            </div>

            {recentOrdersQuery.isLoading ? (
              <AdminTableSkeleton rows={5} columns={4} />
            ) : recentOrdersQuery.isError ? (
              <Alert variant="error">
                No se pudieron cargar los pedidos recientes. Verifica tus permisos en el
                módulo de pedidos.
              </Alert>
            ) : recentOrders.length === 0 ? (
              <div className="border border-atelier-border bg-atelier-white p-8 text-center text-sm text-atelier-muted">
                Aún no hay pedidos registrados.
              </div>
            ) : (
              <div className="overflow-x-auto border border-atelier-border bg-atelier-white">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-atelier-border bg-atelier-surface text-[11px] font-medium tracking-[0.12em] text-atelier-muted uppercase">
                      <th className="px-4 py-3">Pedido</th>
                      <th className="px-4 py-3">Cliente</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-atelier-border">
                    {recentOrders.map((order) => (
                      <tr
                        key={order.id}
                        className="transition-colors hover:bg-atelier-elevated"
                      >
                        <td className="px-4 py-3">
                          <Link
                            to={`/admin/orders?search=${encodeURIComponent(order.order_number)}`}
                            className="font-mono text-xs font-medium text-atelier-black hover:underline"
                          >
                            {order.order_number}
                          </Link>
                          <p className="text-[11px] text-atelier-muted">
                            {formatShortDate(order.created_at)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="truncate text-xs font-medium text-atelier-black">
                            {order.shipping_recipient_name}
                          </p>
                          <p className="truncate text-[11px] text-atelier-muted">
                            {order.customer_email}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <AdminBadge tone={ORDER_STATUS_TONE[order.status]}>
                            {ORDER_STATUS_LABELS[order.status]}
                          </AdminBadge>
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-medium text-atelier-black">
                          {formatCurrency(order.total_amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : null}

        {capabilities.canManageCatalog || capabilities.canManageInventory ? (
          <section className="space-y-3 xl:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium tracking-[0.16em] text-atelier-black uppercase">
                Alertas de bajo inventario
              </h3>
              {capabilities.canManageInventory ? (
                <Link
                  to="/admin/inventory"
                  className="text-xs text-atelier-muted underline-offset-4 hover:text-atelier-black hover:underline"
                >
                  Ajustar stock
                </Link>
              ) : null}
            </div>

            {lowStockVariantsQuery.isLoading ? (
              <AdminTableSkeleton rows={5} columns={3} />
            ) : lowStockVariantsQuery.isError ? (
              <Alert variant="error">
                No se pudo consultar el estado del inventario.
              </Alert>
            ) : lowStockVariants.length === 0 ? (
              <div className="border border-atelier-border bg-atelier-white p-8 text-center text-sm text-atelier-muted">
                No hay variantes activas con stock igual o inferior a{" "}
                {LOW_STOCK_THRESHOLD} unidades.
              </div>
            ) : (
              <div className="divide-y divide-atelier-border border border-atelier-border bg-atelier-white">
                {lowStockVariants.slice(0, 8).map((variant) => {
                  const targetUrl = capabilities.canManageInventory
                    ? `/admin/inventory?search=${encodeURIComponent(variant.sku)}`
                    : `/admin/products?search=${encodeURIComponent(variant.sku)}`;

                  return (
                    <Link
                      key={variant.id}
                      to={targetUrl}
                      title={
                        capabilities.canManageInventory
                          ? `Ajustar inventario de ${variant.sku}`
                          : `Ver producto de ${variant.sku}`
                      }
                      className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-atelier-elevated"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs font-medium text-atelier-black group-hover:underline">
                          {variant.sku}
                        </p>
                        <p className="text-xs text-atelier-muted">
                          Talla {variant.size} · {variant.color}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <AdminBadge
                          tone={variant.stock === 0 ? "error" : "warning"}
                        >
                          {variant.stock === 0
                            ? "Sin stock"
                            : `${variant.stock} uds`}
                        </AdminBadge>
                        <ChevronRight
                          className="h-4 w-4 text-atelier-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-atelier-black"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
