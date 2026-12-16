import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createAdminCategory,
  createAdminImage,
  createAdminProduct,
  createAdminVariant,
  deleteAdminCategory,
  deleteAdminImage,
  deleteAdminProduct,
  deleteAdminVariant,
  getAdminCategories,
  getAdminImages,
  getAdminProducts,
  getAdminVariants,
  updateAdminCategory,
  updateAdminImage,
  updateAdminProduct,
  updateAdminVariant,
} from "../../services/admin.service";
import type {
  AdminCategoryPayload,
  AdminCategoryQueryParams,
  AdminImagePayload,
  AdminImageQueryParams,
  AdminProductPayload,
  AdminProductQueryParams,
  AdminVariantCreatePayload,
  AdminVariantQueryParams,
  AdminVariantUpdatePayload,
} from "../../types/admin.types";

// ============================================================
// Categorías
// ============================================================

export function useAdminCategories(params: AdminCategoryQueryParams = {}) {
  return useQuery({
    queryKey: ["admin", "categories", params],
    queryFn: () => getAdminCategories(params),
  });
}

export function useAdminCategoryMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog", "categories"] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: AdminCategoryPayload) => createAdminCategory(payload),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      slug,
      payload,
    }: {
      slug: string;
      payload: Partial<AdminCategoryPayload>;
    }) => updateAdminCategory(slug, payload),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (slug: string) => deleteAdminCategory(slug),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}

// ============================================================
// Productos
// ============================================================

export function useAdminProducts(params: AdminProductQueryParams = {}) {
  return useQuery({
    queryKey: ["admin", "products", params],
    queryFn: () => getAdminProducts(params),
  });
}

export function useAdminProductMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog", "products"] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: AdminProductPayload) => createAdminProduct(payload),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      slug,
      payload,
    }: {
      slug: string;
      payload: Partial<AdminProductPayload>;
    }) => updateAdminProduct(slug, payload),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (slug: string) => deleteAdminProduct(slug),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}

// ============================================================
// Variantes
// ============================================================

export function useAdminVariants(params: AdminVariantQueryParams = {}) {
  return useQuery({
    queryKey: ["admin", "variants", params],
    queryFn: () => getAdminVariants(params),
  });
}

export function useAdminVariantMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "variants"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog", "products"] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: AdminVariantCreatePayload) =>
      createAdminVariant(payload),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: AdminVariantUpdatePayload;
    }) => updateAdminVariant(id, payload),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAdminVariant(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}

// ============================================================
// Imágenes
// ============================================================

export function useAdminImages(params: AdminImageQueryParams = {}) {
  return useQuery({
    queryKey: ["admin", "images", params],
    queryFn: () => getAdminImages(params),
  });
}

export function useAdminImageMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "images"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog", "products"] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: AdminImagePayload) => createAdminImage(payload),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<AdminImagePayload>;
    }) => updateAdminImage(id, payload),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAdminImage(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}
