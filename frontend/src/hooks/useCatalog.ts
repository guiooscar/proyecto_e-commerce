import { useQuery } from "@tanstack/react-query";
import { getCategories, getProductBySlug, getProducts } from "../services/products.service";
import type { ProductQueryParams } from "../types/catalog.types";

export function useCategories() {
  return useQuery({
    queryKey: ["catalog", "categories"],
    queryFn: getCategories,
    staleTime: 5 * 60 * 1000,
  });
}

export function useProducts(params: ProductQueryParams = {}) {
  return useQuery({
    queryKey: ["catalog", "products", params],
    queryFn: () => getProducts(params),
    staleTime: 60 * 1000,
  });
}

export function useProductDetail(slug: string | undefined) {
  return useQuery({
    queryKey: ["catalog", "product", slug],
    queryFn: () => getProductBySlug(slug!),
    enabled: Boolean(slug),
  });
}
