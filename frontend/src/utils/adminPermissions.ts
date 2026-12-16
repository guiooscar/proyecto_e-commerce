import type { AuthUser } from "../types/auth.types";
import type {
  InventoryMovementType,
  OrderStatus,
  RefundStatus,
  ShipmentStatus,
} from "../types/admin.types";

export interface AdminCapabilities {
  canManageCatalog: boolean;
  canManageInventory: boolean;
  canManageOrders: boolean;
}

/**
 * Refleja los grupos y permisos reales del backend para ajustar la UI.
 * La autorización definitiva siempre se valida en Django REST Framework.
 */
export function getAdminCapabilities(user: AuthUser | null): AdminCapabilities {
  if (!user) {
    return {
      canManageCatalog: false,
      canManageInventory: false,
      canManageOrders: false,
    };
  }

  const groups = new Set(user.groups);
  const perms = new Set(user.permissions);

  const isSuperOrAdminGroup =
    groups.has("Admin") ||
    // Un superuser en Django recibe todos los permisos en get_all_permissions()
    (perms.has("catalog.change_product") &&
      perms.has("orders.change_order") &&
      perms.has("users.change_user"));

  const canManageCatalog =
    isSuperOrAdminGroup ||
    groups.has("CatalogManager") ||
    perms.has("catalog.add_product") ||
    perms.has("catalog.change_product") ||
    perms.has("catalog.change_category");

  const canManageInventory =
    isSuperOrAdminGroup || groups.has("CatalogManager");

  const canManageOrders =
    isSuperOrAdminGroup || groups.has("OrderManager");

  return {
    canManageCatalog,
    canManageInventory,
    canManageOrders,
  };
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Pendiente de pago",
  PAID: "Pago confirmado",
  PROCESSING: "En preparación",
  SHIPPED: "Enviado",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
  REFUNDED: "Reembolsado",
};

export const ORDER_ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: ["REFUNDED"],
  REFUNDED: [],
};

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  PENDING: "Pendiente de despacho",
  DISPATCHED: "Despachado",
  IN_TRANSIT: "En tránsito",
  DELIVERED: "Entregado",
  ISSUE: "Con novedad",
};

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  REQUESTED: "Solicitado",
  APPROVED: "Aprobado",
  REJECTED: "Rechazado",
  COMPLETED: "Completado",
};

export const MOVEMENT_TYPE_LABELS: Record<InventoryMovementType, string> = {
  IN: "Entrada",
  OUT: "Salida",
  ADJUSTMENT: "Ajuste manual",
  ORDER_DEDUCTION: "Descuento por pedido",
  ORDER_RELEASE: "Restitución por cancelación",
};

export function formatDateTime(isoString: string | null | undefined): string {
  if (!isoString) {
    return "—";
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatShortDate(isoString: string | null | undefined): string {
  if (!isoString) {
    return "—";
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
  }).format(date);
}
