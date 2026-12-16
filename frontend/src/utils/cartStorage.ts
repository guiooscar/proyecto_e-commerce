const CART_ID_STORAGE_KEY = "atelier_cart_id";

export function getStoredCartId(): string | null {
  try {
    return window.localStorage.getItem(CART_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredCartId(cartId: string): void {
  try {
    window.localStorage.setItem(CART_ID_STORAGE_KEY, cartId);
  } catch {
    // Ignorar si storage no está disponible
  }
}

export function clearStoredCartId(): void {
  try {
    window.localStorage.removeItem(CART_ID_STORAGE_KEY);
  } catch {
    // Ignorar si storage no está disponible
  }
}
