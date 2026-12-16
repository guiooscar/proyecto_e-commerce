import { apiClient } from "./api";
import type { PaginatedResponse } from "../types/api.types";
import type {
  AdminCategoryPayload,
  AdminCategoryQueryParams,
  AdminDashboardStats,
  AdminImagePayload,
  AdminImageQueryParams,
  AdminOrder,
  AdminOrderQueryParams,
  AdminProductPayload,
  AdminProductQueryParams,
  AdminRefundRequest,
  AdminShipment,
  AdminShipmentEvent,
  AdminVariantCreatePayload,
  AdminVariantQueryParams,
  AdminVariantUpdatePayload,
  Category,
  InventoryAdjustPayload,
  InventoryMovement,
  InventoryMovementQueryParams,
  OrderCancelPayload,
  OrderTransitionPayload,
  Product,
  ProductImage,
  ProductVariant,
  RefundConfirmPayload,
  ShipmentEventPayload,
  ShipmentUpsertPayload,
} from "../types/admin.types";

function cleanQueryParams<T extends object>(
  params: T,
): Record<string, string | number | boolean> {
  const cleaned: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      cleaned[key] = value as string | number | boolean;
    }
  }
  return cleaned;
}

// ============================================================
// Categorías (/api/catalog/categories/) — lookup: slug
// ============================================================

export async function getAdminCategories(
  params: AdminCategoryQueryParams = {},
): Promise<PaginatedResponse<Category>> {
  const { data } = await apiClient.get<PaginatedResponse<Category>>(
    "/catalog/categories/",
    { params: cleanQueryParams(params) },
  );
  return data;
}

export async function createAdminCategory(
  payload: AdminCategoryPayload,
): Promise<Category> {
  const { data } = await apiClient.post<Category>(
    "/catalog/categories/",
    payload,
  );
  return data;
}

export async function updateAdminCategory(
  slug: string,
  payload: Partial<AdminCategoryPayload>,
): Promise<Category> {
  const { data } = await apiClient.patch<Category>(
    `/catalog/categories/${encodeURIComponent(slug)}/`,
    payload,
  );
  return data;
}

export async function deleteAdminCategory(slug: string): Promise<void> {
  await apiClient.delete(`/catalog/categories/${encodeURIComponent(slug)}/`);
}

// ============================================================
// Productos (/api/catalog/products/) — lookup: slug
// ============================================================

export async function getAdminProducts(
  params: AdminProductQueryParams = {},
): Promise<PaginatedResponse<Product>> {
  const { data } = await apiClient.get<PaginatedResponse<Product>>(
    "/catalog/products/",
    { params: cleanQueryParams(params) },
  );
  return data;
}

export async function createAdminProduct(
  payload: AdminProductPayload,
): Promise<Product> {
  const { data } = await apiClient.post<Product>("/catalog/products/", payload);
  return data;
}

export async function updateAdminProduct(
  slug: string,
  payload: Partial<AdminProductPayload>,
): Promise<Product> {
  const { data } = await apiClient.patch<Product>(
    `/catalog/products/${encodeURIComponent(slug)}/`,
    payload,
  );
  return data;
}

export async function deleteAdminProduct(slug: string): Promise<void> {
  await apiClient.delete(`/catalog/products/${encodeURIComponent(slug)}/`);
}

// ============================================================
// Variantes (/api/catalog/variants/) — lookup: id (UUID)
// ============================================================

export async function getAdminVariants(
  params: AdminVariantQueryParams = {},
): Promise<PaginatedResponse<ProductVariant>> {
  const { data } = await apiClient.get<PaginatedResponse<ProductVariant>>(
    "/catalog/variants/",
    { params: cleanQueryParams(params) },
  );
  return data;
}

export async function createAdminVariant(
  payload: AdminVariantCreatePayload,
): Promise<ProductVariant> {
  const { data } = await apiClient.post<ProductVariant>(
    "/catalog/variants/",
    payload,
  );
  return data;
}

export async function updateAdminVariant(
  id: string,
  payload: AdminVariantUpdatePayload,
): Promise<ProductVariant> {
  const { data } = await apiClient.patch<ProductVariant>(
    `/catalog/variants/${encodeURIComponent(id)}/`,
    payload,
  );
  return data;
}

export async function deleteAdminVariant(id: string): Promise<void> {
  await apiClient.delete(`/catalog/variants/${encodeURIComponent(id)}/`);
}

// ============================================================
// Imágenes (/api/catalog/images/) — lookup: id (UUID)
// ============================================================

export async function getAdminImages(
  params: AdminImageQueryParams = {},
): Promise<PaginatedResponse<ProductImage>> {
  const { data } = await apiClient.get<PaginatedResponse<ProductImage>>(
    "/catalog/images/",
    { params: cleanQueryParams(params) },
  );
  return data;
}

export async function createAdminImage(
  payload: AdminImagePayload,
): Promise<ProductImage> {
  const { data } = await apiClient.post<ProductImage>(
    "/catalog/images/",
    payload,
  );
  return data;
}

export async function updateAdminImage(
  id: string,
  payload: Partial<AdminImagePayload>,
): Promise<ProductImage> {
  const { data } = await apiClient.patch<ProductImage>(
    `/catalog/images/${encodeURIComponent(id)}/`,
    payload,
  );
  return data;
}

export async function deleteAdminImage(id: string): Promise<void> {
  await apiClient.delete(`/catalog/images/${encodeURIComponent(id)}/`);
}

// ============================================================
// Inventario (/api/catalog/inventory/)
// ============================================================

export async function getInventoryMovements(
  params: InventoryMovementQueryParams = {},
): Promise<PaginatedResponse<InventoryMovement>> {
  const { data } = await apiClient.get<PaginatedResponse<InventoryMovement>>(
    "/catalog/inventory/movements/",
    { params: cleanQueryParams(params) },
  );
  return data;
}

export async function adjustInventory(
  payload: InventoryAdjustPayload,
): Promise<InventoryMovement> {
  const { data } = await apiClient.post<InventoryMovement>(
    "/catalog/inventory/adjust/",
    payload,
  );
  return data;
}

// ============================================================
// Pedidos Administrativos (/api/orders/admin/) — lookup: order_number
// ============================================================

export async function getAdminOrders(
  params: AdminOrderQueryParams = {},
): Promise<PaginatedResponse<AdminOrder>> {
  const { data } = await apiClient.get<PaginatedResponse<AdminOrder>>(
    "/orders/admin/",
    { params: cleanQueryParams(params) },
  );
  return data;
}

export async function getAdminOrderDetail(
  orderNumber: string,
): Promise<AdminOrder> {
  const { data } = await apiClient.get<AdminOrder>(
    `/orders/admin/${encodeURIComponent(orderNumber)}/`,
  );
  return data;
}

export async function transitionAdminOrder(
  orderNumber: string,
  payload: OrderTransitionPayload,
): Promise<AdminOrder> {
  const { data } = await apiClient.post<AdminOrder>(
    `/orders/admin/${encodeURIComponent(orderNumber)}/transition/`,
    payload,
  );
  return data;
}

export async function cancelAdminOrder(
  orderNumber: string,
  payload: OrderCancelPayload,
): Promise<AdminOrder> {
  const { data } = await apiClient.post<AdminOrder>(
    `/orders/admin/${encodeURIComponent(orderNumber)}/cancel/`,
    payload,
  );
  return data;
}

export async function upsertAdminOrderShipment(
  orderNumber: string,
  payload: ShipmentUpsertPayload,
): Promise<AdminShipment> {
  const { data } = await apiClient.post<AdminShipment>(
    `/orders/admin/${encodeURIComponent(orderNumber)}/shipment/`,
    payload,
  );
  return data;
}

export async function addAdminOrderShipmentEvent(
  orderNumber: string,
  payload: ShipmentEventPayload,
): Promise<AdminShipmentEvent> {
  const { data } = await apiClient.post<AdminShipmentEvent>(
    `/orders/admin/${encodeURIComponent(orderNumber)}/shipment-events/`,
    payload,
  );
  return data;
}

export async function confirmAdminOrderRefund(
  orderNumber: string,
  payload: RefundConfirmPayload,
): Promise<AdminRefundRequest> {
  const { data } = await apiClient.post<AdminRefundRequest>(
    `/orders/admin/${encodeURIComponent(orderNumber)}/refund-confirm/`,
    payload,
  );
  return data;
}

// ============================================================
// Dashboard (/api/orders/admin/dashboard-stats/)
// ============================================================

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const { data } = await apiClient.get<AdminDashboardStats>(
    "/orders/admin/dashboard-stats/",
  );
  return data;
}
