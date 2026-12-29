// administra el estado del carrito de compras, incluyendo la gestión de los elementos del carrito, la apertura y cierre del cajón del carrito, 
// y la sincronización con el backend.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "../hooks/useAuth";
import {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from "../services/cart.service";
import type { ApiError } from "../types/api.types";
import type { AddCartItemPayload, Cart } from "../types/cart.types";

export interface CartContextValue {
  cart: Cart | undefined;
  isLoading: boolean;
  isError: boolean;
  error: ApiError | null;
  totalItems: number;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (payload: AddCartItemPayload) => Promise<Cart>;
  updateQuantity: (itemId: string, quantity: number) => Promise<Cart>;
  removeItem: (itemId: string) => Promise<Cart>;
  clearAll: () => Promise<Cart>;
  refetchCart: () => Promise<unknown>;
  isAdding: boolean;
  isUpdating: boolean;
  isRemoving: boolean;
  isClearing: boolean;
}

export const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { isAuthenticated, user, isLoading: authLoading } = useAuth();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const cartQueryKey = useMemo(
    () => ["cart", isAuthenticated ? user?.id ?? "auth" : "anonymous"] as const,
    [isAuthenticated, user?.id],
  );

  const cartQuery = useQuery({
    queryKey: cartQueryKey,
    queryFn: getCart,
    enabled: !authLoading,
    staleTime: 30 * 1000,
  });

  // Al cambiar el estado de autenticación (login o logout), refrescar el carrito activo.
  useEffect(() => {
    if (!authLoading) {
      void queryClient.invalidateQueries({ queryKey: ["cart"] });
    }
  }, [authLoading, isAuthenticated, user?.id, queryClient]);

  const syncCartCache = useCallback(
    (updatedCart: Cart) => {
      queryClient.setQueryData(cartQueryKey, updatedCart);
    },
    [queryClient, cartQueryKey],
  );

  const addMutation = useMutation({
    mutationFn: addCartItem,
    onSuccess: syncCartCache,
  });

  const updateMutation = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
      updateCartItem(itemId, { quantity }),
    onSuccess: syncCartCache,
  });

  const removeMutation = useMutation({
    mutationFn: removeCartItem,
    onSuccess: syncCartCache,
  });

  const clearMutation = useMutation({
    mutationFn: clearCart,
    onSuccess: syncCartCache,
  });

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const addItem = useCallback(
    (payload: AddCartItemPayload) => addMutation.mutateAsync(payload),
    [addMutation],
  );

  const updateQuantity = useCallback(
    (itemId: string, quantity: number) =>
      updateMutation.mutateAsync({ itemId, quantity }),
    [updateMutation],
  );

  const removeItem = useCallback(
    (itemId: string) => removeMutation.mutateAsync(itemId),
    [removeMutation],
  );

  const clearAll = useCallback(() => clearMutation.mutateAsync(), [clearMutation]);

  const value = useMemo<CartContextValue>(
    () => ({
      cart: cartQuery.data,
      isLoading: authLoading || cartQuery.isLoading,
      isError: cartQuery.isError,
      error: (cartQuery.error as unknown as ApiError | null) ?? null,
      totalItems: cartQuery.data?.total_items ?? 0,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      addItem,
      updateQuantity,
      removeItem,
      clearAll,
      refetchCart: cartQuery.refetch,
      isAdding: addMutation.isPending,
      isUpdating: updateMutation.isPending,
      isRemoving: removeMutation.isPending,
      isClearing: clearMutation.isPending,
    }),
    [
      cartQuery.data,
      cartQuery.isLoading,
      cartQuery.isError,
      cartQuery.error,
      cartQuery.refetch,
      authLoading,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      addItem,
      updateQuantity,
      removeItem,
      clearAll,
      addMutation.isPending,
      updateMutation.isPending,
      removeMutation.isPending,
      clearMutation.isPending,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCartContext(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart debe utilizarse dentro de un CartProvider.");
  }
  return ctx;
}
