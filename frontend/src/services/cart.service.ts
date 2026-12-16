import { apiClient, getAccessToken } from "./api";
import { getStoredCartId, setStoredCartId } from "../utils/cartStorage";
import type {
  AddCartItemPayload,
  Cart,
  UpdateCartItemPayload,
} from "../types/cart.types";

function buildCartHeaders(): Record<string, string> | undefined {
  // Para visitantes anónimos se envía X-Cart-ID; usuarios autenticados usan su JWT.
  if (getAccessToken()) {
    return undefined;
  }
  const cartId = getStoredCartId();
  return cartId ? { "X-Cart-ID": cartId } : undefined;
}

function persistAnonymousCartId(cart: Cart, headerCartId?: string): void {
  if (getAccessToken()) {
    return;
  }
  const resolvedId = headerCartId || cart.id;
  if (resolvedId) {
    setStoredCartId(resolvedId);
  }
}

export async function getCart(): Promise<Cart> {
  const response = await apiClient.get<Cart>("/cart/", {
    headers: buildCartHeaders(),
  });
  persistAnonymousCartId(
    response.data,
    response.headers["x-cart-id"] as string | undefined,
  );
  return response.data;
}

export async function addCartItem(payload: AddCartItemPayload): Promise<Cart> {
  const response = await apiClient.post<Cart>("/cart/items/", payload, {
    headers: buildCartHeaders(),
  });
  persistAnonymousCartId(
    response.data,
    response.headers["x-cart-id"] as string | undefined,
  );
  return response.data;
}

export async function updateCartItem(
  itemId: string,
  payload: UpdateCartItemPayload,
): Promise<Cart> {
  const response = await apiClient.patch<Cart>(
    `/cart/items/${encodeURIComponent(itemId)}/`,
    payload,
    { headers: buildCartHeaders() },
  );
  persistAnonymousCartId(
    response.data,
    response.headers["x-cart-id"] as string | undefined,
  );
  return response.data;
}

export async function removeCartItem(itemId: string): Promise<Cart> {
  const response = await apiClient.delete<Cart>(
    `/cart/items/${encodeURIComponent(itemId)}/`,
    { headers: buildCartHeaders() },
  );
  persistAnonymousCartId(
    response.data,
    response.headers["x-cart-id"] as string | undefined,
  );
  return response.data;
}

export async function clearCart(): Promise<Cart> {
  const response = await apiClient.delete<Cart>("/cart/", {
    headers: buildCartHeaders(),
  });
  persistAnonymousCartId(
    response.data,
    response.headers["x-cart-id"] as string | undefined,
  );
  return response.data;
}
