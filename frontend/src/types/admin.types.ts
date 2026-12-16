import type {
  Category,
  Product,
  ProductImage,
  ProductVariant,
} from "./catalog.types";

export type VariantSize = ProductVariant["size"];

export const VARIANT_SIZES: VariantSize[] = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "UNICA",
];

// ============================================================
// Catálogo — Payloads y consultas administrativas
// ============================================================

export interface AdminCategoryPayload {
  name: string;
  slug?: string;
  parent?: string | null;
  is_active: boolean;
}

export interface AdminCategoryQueryParams {
  search?: string;
  ordering?: string;
  page?: number;
}

export interface AdminProductPayload {
  category: string;
  name: string;
  slug?: string;
  description: string;
  base_price: string;
  is_active: boolean;
}

export interface AdminProductQueryParams {
  category?: string;
  size?: string;
  color?: string;
  min_price?: string;
  max_price?: string;
  in_stock?: boolean;
  is_active?: boolean;
  search?: string;
  ordering?: string;
  page?: number;
}

export interface AdminDashboardStats {
  total_products: number | null;
  active_products: number | null;
  total_categories: number | null;
  low_stock_variants: number | null;
  total_orders: number | null;
  pending_orders: number | null;
  paid_orders: number | null;
  total_sales: string | null;
}

export interface AdminVariantCreatePayload {
  product: string;
  sku: string;
  size: VariantSize;
  color: string;
  color_hex: string;
  price: string;
  stock: number;
  is_active: boolean;
}

export interface AdminVariantUpdatePayload {
  product?: string;
  sku?: string;
  size?: VariantSize;
  color?: string;
  color_hex?: string;
  price?: string;
  is_active?: boolean;
}

export interface AdminVariantQueryParams {
  product?: string;
  size?: string;
  color?: string;
  is_active?: boolean;
  search?: string;
  ordering?: string;
  page?: number;
}

export interface AdminImagePayload {
  product: string;
  variant?: string | null;
  image_url: string;
  is_primary: boolean;
  order: number;
}

export interface AdminImageQueryParams {
  product?: string;
  variant?: string;
  is_primary?: boolean;
  ordering?: string;
  page?: number;
}

// ============================================================
// Inventario
// ============================================================

export type InventoryMovementType =
  | "IN"
  | "OUT"
  | "ADJUSTMENT"
  | "ORDER_DEDUCTION"
  | "ORDER_RELEASE";

export type ManualMovementType = "IN" | "OUT" | "ADJUSTMENT";

export interface InventoryMovement {
  id: string;
  variant: string;
  sku: string;
  movement_type: InventoryMovementType;
  quantity_delta: number;
  previous_stock: number;
  new_stock: number;
  reason: string;
  reference: string;
  created_by: string | null;
  created_by_email: string | null;
  created_at: string;
}

export interface InventoryAdjustPayload {
  variant_id: string;
  movement_type: ManualMovementType;
  quantity_delta: number;
  reason: string;
  reference?: string;
}

export interface InventoryMovementQueryParams {
  variant?: string;
  movement_type?: InventoryMovementType | "";
  reference?: string;
  search?: string;
  ordering?: string;
  page?: number;
}

// ============================================================
// Pedidos Administrativos
// ============================================================

export type OrderStatus =
  | "PENDING"
  | "PAID"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "REFUNDED";

export type ShipmentStatus =
  | "PENDING"
  | "DISPATCHED"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "ISSUE";

export type RefundStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "COMPLETED";

export interface AdminOrderItem {
  id: string;
  variant: string;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  unit_price: string;
  quantity: number;
  subtotal: string;
}

export interface AdminOrderStatusHistory {
  id: string;
  previous_status: OrderStatus | "";
  new_status: OrderStatus;
  reason: string;
  created_at: string;
}

export interface AdminShipmentEvent {
  id: string;
  status: ShipmentStatus;
  description: string;
  location: string;
  occurred_at: string;
}

export interface AdminShipment {
  id: string;
  carrier: string;
  tracking_number: string;
  status: ShipmentStatus;
  dispatched_at: string | null;
  delivered_at: string | null;
  notes: string;
  events: AdminShipmentEvent[];
}

export interface AdminRefundRequest {
  id: string;
  reason: string;
  amount: string;
  status: RefundStatus;
  resolution_notes: string;
  processed_at: string | null;
  created_at: string;
}

export interface AdminOrder {
  id: string;
  order_number: string;
  customer_email: string;
  status: OrderStatus;
  shipping_recipient_name: string;
  shipping_phone: string;
  shipping_street_address: string;
  shipping_city: string;
  shipping_state: string;
  shipping_postal_code: string;
  shipping_country: string;
  subtotal: string;
  discount_amount: string;
  shipping_cost: string;
  total_amount: string;
  notes: string;
  items: AdminOrderItem[];
  status_history: AdminOrderStatusHistory[];
  shipment: AdminShipment | null;
  refund_requests: AdminRefundRequest[];
  created_at: string;
  updated_at: string;
}

export interface AdminOrderQueryParams {
  status?: OrderStatus | "";
  created_after?: string;
  created_before?: string;
  search?: string;
  ordering?: string;
  page?: number;
}

export interface OrderTransitionPayload {
  status: OrderStatus;
  reason?: string;
}

export interface OrderCancelPayload {
  reason: string;
}

export interface ShipmentUpsertPayload {
  carrier: string;
  tracking_number?: string;
  status: ShipmentStatus;
  dispatched_at?: string | null;
  notes?: string;
}

export interface ShipmentEventPayload {
  status: ShipmentStatus;
  description: string;
  location?: string;
}

export interface RefundConfirmPayload {
  resolution_notes?: string;
}

// Re-exportaciones convenientes para evitar importaciones duplicadas
export type { Category, Product, ProductImage, ProductVariant };
