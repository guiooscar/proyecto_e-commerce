export interface CartItem {
  id: string;
  variant_id: string;
  product_name: string;
  product_slug?: string;
  sku: string;
  size: string;
  color: string;
  image_url?: string | null;
  unit_price: string;
  quantity: number;
  subtotal: string;
}

export interface Cart {
  id: string;
  items: CartItem[];
  total_items: number;
  total_amount: string;
  updated_at: string;
}

export interface AddCartItemPayload {
  variant_id: string;
  quantity: number;
}

export interface UpdateCartItemPayload {
  quantity: number;
}
