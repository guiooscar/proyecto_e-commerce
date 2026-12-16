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

  const hasVariants = product.variants.length > 0;
  const totalStock = getTotalVariantStock(product);
  const isOutOfStock = hasVariants && totalStock === 0;

  return (
    <article className="group flex flex-col">
      <Link
        to={`/products/${product.slug}`}
        className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
      >
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F5F5F3]">
          {primaryImage ? (
            <>
              <img
                src={primaryImage}
                alt={product.name}
                loading="lazy"
                className={`h-full w-full object-cover transition-all duration-500 ${
                  secondaryImage
                    ? "group-hover:opacity-0"
                    : "group-hover:scale-[1.03]"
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
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#777777]">
              <ImageOff className="h-6 w-6 stroke-[1.5]" />
              <span className="text-[11px] tracking-[0.14em] uppercase">Sin fotografía</span>
            </div>
          )}

          {isOutOfStock && (
            <span className="absolute top-3 left-3 bg-[#111111] px-2.5 py-1 text-[10px] font-medium tracking-[0.16em] text-[#FFFFFF] uppercase">
              Agotado
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] tracking-[0.14em] text-[#777777] uppercase">
              {product.category_name}
            </span>
            {hasVariants && !isOutOfStock && (
              <span className="text-[11px] text-[#777777]">Disponible</span>
            )}
          </div>

          <h3 className="text-sm font-normal text-[#111111] transition-colors group-hover:text-[#777777]">
            {product.name}
          </h3>

          <p className="mt-0.5 text-sm font-medium tabular-nums text-[#111111]">
            {formatCurrency(product.base_price)}
          </p>
        </div>
      </Link>
    </article>
  );
}
