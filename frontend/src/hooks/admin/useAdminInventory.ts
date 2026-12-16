import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adjustInventory,
  getAdminVariants,
  getInventoryMovements,
} from "../../services/admin.service";
import type {
  AdminVariantQueryParams,
  InventoryAdjustPayload,
  InventoryMovementQueryParams,
} from "../../types/admin.types";

export function useAdminStockVariants(params: AdminVariantQueryParams = {}) {
  return useQuery({
    queryKey: ["admin", "inventory", "variants", params],
    queryFn: () => getAdminVariants(params),
  });
}

export function useInventoryMovements(
  params: InventoryMovementQueryParams = {},
) {
  return useQuery({
    queryKey: ["admin", "inventory", "movements", params],
    queryFn: () => getInventoryMovements(params),
  });
}

export function useAdjustInventoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: InventoryAdjustPayload) => adjustInventory(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "inventory"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "variants"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["catalog", "products"] });
    },
  });
}
