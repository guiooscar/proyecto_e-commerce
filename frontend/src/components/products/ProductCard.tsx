import { ArrowUpRight, ImageOff } from "lucide-react";
import { Link } from "react-router-dom";
import type { Product } from "../../types/catalog.types";
import {
  formatCurrency,
  getPrimaryProductImage,
  getTotalVariantStock,
  sortSizes,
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

  const uniqueSizes = sortSizes(Array.from(new Set(activeVariants.map((v) => v.size))));

  return (
    <article className="group flex flex-col transition-transform duration-200 ease-out hover:-translate-y-0.5 focus-within:-translate-y-0.5">
      <Link
        to={`/products/${product.slug}`}
        className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-atelier-black"
      >
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-atelier-surface transition-shadow duration-200 group-hover:shadow-[0_10px_28px_-16px_rgba(17,17,17,0.22)]">
          {primaryImage ? (
            <>
              <img
                src={primaryImage}
                alt={product.name}
                loading="lazy"
                className={`h-full w-full object-cover transition-[transform,opacity] duration-400 ease-out group-hover:scale-[1.03] ${
                  secondaryImage ? "group-hover:opacity-0" : ""
                }`}
              />
              {secondaryImage && (
                <img
                  src={secondaryImage}
                  alt={`${product.name} — vista alternativa`}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover opacity-0 transition-[transform,opacity] duration-400 ease-out group-hover:scale-[1.03] group-hover:opacity-100"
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

          {/* Acción adicional discreta en escritorio (hover/focus); en móvil toda la tarjeta es táctil */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 bottom-3 hidden items-center gap-1 border border-atelier-border bg-atelier-white/95 px-2.5 py-1.5 text-[10px] font-medium tracking-[0.16em] text-atelier-black uppercase backdrop-blur-xs transition-[opacity,transform] duration-200 ease-out lg:inline-flex lg:translate-y-1 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:group-focus-within:translate-y-0 lg:group-focus-within:opacity-100"
          >
            Ver prenda
            <ArrowUpRight className="h-3 w-3" />
          </span>
        </div>

        <div className="mt-2.5 flex flex-col gap-1 sm:mt-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[10px] tracking-[0.12em] text-atelier-muted uppercase sm:text-[11px] sm:tracking-[0.14em]">
              {product.category_name}
            </span>
            {uniqueColors.length > 0 && (
              <div className="flex shrink-0 items-center gap-1" aria-label="Colores disponibles">
                {uniqueColors.slice(0, 4).map(({ color, hex }) => (
                  <span
                    key={hex}
                    title={color}
                    className="h-2.5 w-2.5 rounded-full border border-atelier-border transition-transform duration-150 group-hover:scale-105 sm:h-3 sm:w-3"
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

          <h3 className="line-clamp-2 text-[13px] font-normal leading-snug text-atelier-black transition-colors duration-200 group-hover:text-atelier-muted sm:text-sm">
            {product.name}
          </h3>

          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
            <p className="text-[13px] font-medium tabular-nums text-atelier-black sm:text-sm">
              {formatCurrency(product.base_price)}
            </p>
            {uniqueSizes.length > 0 && (
              <span className="text-[10px] text-atelier-muted sm:text-[11px]">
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
