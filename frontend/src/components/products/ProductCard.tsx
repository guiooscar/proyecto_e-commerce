import { ImageOff } from "lucide-react";
import { Link } from "react-router-dom";
import type { Product } from "../../types/catalog.types";
import {
  formatCurrency,
  getPrimaryProductImage,
  getTotalVariantStock,
} from "../../utils/formatters";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const primaryImage = getPrimaryProductImage(product);
  const secondaryImage =
    product.images.find((img) => img.image_url !== primaryImage)?.image_url ?? null;

  const activeVariants = product.variants.filter((v) => v.is_active);
  const hasVariants = activeVariants.length > 0;
  const totalStock = getTotalVariantStock(product);
  const isOutOfStock = hasVariants && totalStock === 0;

  const uniqueColors = Array.from(
    new Map(
      activeVariants
        .filter((v) => Boolean(v.color_hex))
        .map((v) => [v.color_hex.toLowerCase(), { color: v.color, hex: v.color_hex }]),
    ).values(),
  );

  const uniqueSizes = Array.from(new Set(activeVariants.map((v) => v.size)));

  return (
    <article className="group flex flex-col">
      <Link
        to={`/products/${product.slug}`}
        className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-atelier-black"
      >
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-atelier-surface">
          {primaryImage ? (
            <>
              <img
                src={primaryImage}
                alt={product.name}
                loading="lazy"
                className={`h-full w-full object-cover transition-all duration-500 ${
                  secondaryImage ? "group-hover:opacity-0" : "group-hover:scale-[1.03]"
                }`}
              />
              {secondaryImage && (
                <img
                  src={secondaryImage}
                  alt={`${product.name} — vista alternativa`}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-atelier-muted">
              <ImageOff className="h-6 w-6 stroke-[1.5]" />
              <span className="text-[11px] tracking-[0.14em] uppercase">Sin fotografía</span>
            </div>
          )}

          {isOutOfStock && (
            <span className="absolute top-3 left-3 bg-atelier-black px-2.5 py-1 text-[10px] font-medium tracking-[0.16em] text-atelier-white uppercase">
              Agotado
            </span>
          )}
        </div>

        <div className="mt-3.5 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] tracking-[0.14em] text-atelier-muted uppercase">
              {product.category_name}
            </span>
            {uniqueColors.length > 0 && (
              <div className="flex items-center gap-1" aria-label="Colores disponibles">
                {uniqueColors.slice(0, 4).map(({ color, hex }) => (
                  <span
                    key={hex}
                    title={color}
                    className="h-3 w-3 rounded-full border border-atelier-border"
                    style={{ backgroundColor: hex }}
                  />
                ))}
                {uniqueColors.length > 4 && (
                  <span className="text-[10px] text-atelier-muted">
                    +{uniqueColors.length - 4}
                  </span>
                )}
              </div>
            )}
          </div>

          <h3 className="text-sm font-normal text-atelier-black transition-colors group-hover:text-atelier-muted">
            {product.name}
          </h3>

          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p className="text-sm font-medium tabular-nums text-atelier-black">
              {formatCurrency(product.base_price)}
            </p>
            {uniqueSizes.length > 0 && (
              <span className="text-[11px] text-atelier-muted">
                {uniqueSizes.slice(0, 4).join(" · ")}
                {uniqueSizes.length > 4 ? " +" : ""}
              </span>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
