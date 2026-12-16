import { apiClient } from "./api";
import type { PaginatedResponse } from "../types/api.types";
import type { Category, Product, ProductQueryParams } from "../types/catalog.types";

export async function getCategories(): Promise<PaginatedResponse<Category>> {
  const { data } = await apiClient.get<PaginatedResponse<Category>>("/catalog/categories/");
  return data;
}

export async function getProducts(
  params: ProductQueryParams = {},
): Promise<PaginatedResponse<Product>> {
  const cleanParams: Record<string, string | number | boolean> = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      cleanParams[key] = value;
    }
  });

  const { data } = await apiClient.get<PaginatedResponse<Product>>("/catalog/products/", {
    params: cleanParams,
  });
  return data;
}

export async function getProductBySlug(slug: string): Promise<Product> {
  const { data } = await apiClient.get<Product>(`/catalog/products/${encodeURIComponent(slug)}/`);
  return data;
}
