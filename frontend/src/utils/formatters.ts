import type { Product } from "../types/catalog.types";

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
