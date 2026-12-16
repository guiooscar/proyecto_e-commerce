import { useQuery } from "@tanstack/react-query";
import {
  getAdminDashboardStats,
  getAdminOrders,
  getAdminVariants,
} from "../../services/admin.service";
import type { AdminCapabilities } from "../../utils/adminPermissions";

export const LOW_STOCK_THRESHOLD = 5;

export function useAdminDashboard(capabilities: AdminCapabilities) {
  const statsQuery = useQuery({
    queryKey: ["admin", "dashboard", "stats"],
    queryFn: () => getAdminDashboardStats(),
    enabled:
      capabilities.canManageCatalog ||
      capabilities.canManageInventory ||
      capabilities.canManageOrders,
  });

  const lowStockVariantsQuery = useQuery({
    queryKey: ["admin", "dashboard", "low-stock"],
    queryFn: () =>
      getAdminVariants({
        is_active: true,
        ordering: "stock",
        page: 1,
      }),
    enabled: capabilities.canManageCatalog || capabilities.canManageInventory,
  });

  const recentOrdersQuery = useQuery({
    queryKey: ["admin", "dashboard", "orders-recent"],
    queryFn: () => getAdminOrders({ ordering: "-created_at", page: 1 }),
    enabled: capabilities.canManageOrders,
  });

  const lowStockVariants = (lowStockVariantsQuery.data?.results ?? []).filter(
    (variant) => variant.stock <= LOW_STOCK_THRESHOLD,
  );

  return {
    statsQuery,
    lowStockVariantsQuery,
    lowStockVariants,
    recentOrdersQuery,
  };
}
