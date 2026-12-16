import type { Product } from "../types/catalog.types";

const SIZE_ORDER: Record<string, number> = {
  XXS: 0,
  XS: 1,
  S: 2,
  M: 3,
  L: 4,
  XL: 5,
  XXL: 6,
  XXXL: 7,
  UNICA: 8,
};

export function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const orderA = SIZE_ORDER[a.toUpperCase()];
    const orderB = SIZE_ORDER[b.toUpperCase()];
    if (orderA !== undefined && orderB !== undefined) {
      return orderA - orderB;
    }
    if (orderA !== undefined) {
      return -1;
    }
    if (orderB !== undefined) {
      return 1;
    }
    return a.localeCompare(b, "es");
  });
}

export function formatCurrency(value: string | number): string {
  const numeric = typeof value === "string" ? Number.parseFloat(value) : value;
  if (Number.isNaN(numeric)) {
    return "$0";
  }
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(numeric);
}

export function getPrimaryProductImage(product: Product): string | null {
  if (!product.images || product.images.length === 0) {
    return null;
  }
  const primary = product.images.find((img) => img.is_primary);
  return (primary ?? product.images[0]).image_url;
}

export function getTotalVariantStock(product: Product): number {
  return product.variants
    .filter((variant) => variant.is_active)
    .reduce((acc, variant) => acc + variant.stock, 0);
}
