import { ArrowLeft, ImageOff, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "../../components/common/StatusFeedback";
import { useProductDetail } from "../../hooks/useCatalog";
import type { ApiError } from "../../types/api.types";
import { formatCurrency, getPrimaryProductImage } from "../../utils/formatters";

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: product, isLoading, isError, error, refetch } = useProductDetail(id);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(1);

  if (isLoading) {
    return (
      <div className="atelier-container py-20">
        <LoadingState label="Cargando prenda..." />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="atelier-container py-16">
        <div className="mx-auto max-w-xl">
          <ErrorState
            message={
              (error as unknown as ApiError)?.message ??
              "No se encontró el producto solicitado."
            }
            onRetry={() => refetch()}
          />
          <div className="mt-8 text-center">
            <Link to="/catalog" className="atelier-btn-secondary">
              Volver al catálogo
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeVariants = product.variants.filter((v) => v.is_active);
  const currentVariant =
    activeVariants.find((v) => v.id === selectedVariantId) ?? activeVariants[0] ?? null;

  const uniqueSizes = Array.from(new Set(activeVariants.map((v) => v.size)));
  const uniqueColors = Array.from(
    new Map(
      activeVariants.map((v) => [
        v.color.toLowerCase(),
        { color: v.color, hex: v.color_hex },
      ]),
    ).values(),
  );

  const handleSelectSize = (size: string) => {
    const matchWithCurrentColor = currentVariant
      ? activeVariants.find(
          (v) =>
            v.size === size &&
            v.color.toLowerCase() === currentVariant.color.toLowerCase(),
        )
      : undefined;
    const fallback = activeVariants.find((v) => v.size === size);
    const chosen = matchWithCurrentColor ?? fallback ?? null;
    if (chosen) {
      setSelectedVariantId(chosen.id);
      setQuantity(1);
    }
  };

  const handleSelectColor = (color: string) => {
    const matchWithCurrentSize = currentVariant
      ? activeVariants.find(
          (v) =>
            v.color.toLowerCase() === color.toLowerCase() &&
            v.size === currentVariant.size,
        )
      : undefined;
    const fallback = activeVariants.find(
      (v) => v.color.toLowerCase() === color.toLowerCase(),
    );
    const chosen = matchWithCurrentSize ?? fallback ?? null;
    if (chosen) {
      setSelectedVariantId(chosen.id);
      setQuantity(1);
    }
  };

  const mainImage = selectedImageUrl ?? getPrimaryProductImage(product);
  const maxStock = currentVariant?.stock ?? 0;
  const isOutOfStock = currentVariant ? currentVariant.stock <= 0 : true;

  return (
    <div className="atelier-container py-10 sm:py-14">
      {/* Breadcrumb */}
      <nav aria-label="Ruta de navegación" className="flex items-center gap-2 text-xs text-[#777777]">
        <Link to="/" className="hover:text-[#111111]">
          Inicio
        </Link>
        <span>/</span>
        <Link to="/catalog" className="hover:text-[#111111]">
          Catálogo
        </Link>
        <span>/</span>
        <span className="text-[#111111]">{product.name}</span>
      </nav>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
        {/* Galería de imágenes */}
        <div className="lg:col-span-7">
          <div className="aspect-[3/4] w-full overflow-hidden bg-[#F5F5F3]">
            {mainImage ? (
              <img
                src={mainImage}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#777777]">
                <ImageOff className="h-8 w-8 stroke-[1.5]" />
                <span className="text-xs tracking-[0.16em] uppercase">Sin fotografía</span>
              </div>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-5">
              {product.images.map((img, idx) => {
                const isActive = mainImage === img.image_url;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImageUrl(img.image_url)}
                    aria-label={`Ver imagen ${idx + 1} de ${product.name}`}
                    className={`aspect-[3/4] overflow-hidden border bg-[#F5F5F3] transition-colors ${
                      isActive ? "border-[#111111]" : "border-[#E8E8E8] hover:border-[#777777]"
                    }`}
                  >
                    <img
                      src={img.image_url}
                      alt={`${product.name} — vista ${idx + 1}`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Información de producto */}
        <div className="lg:col-span-5">
          <p className="atelier-eyebrow">{product.category_name}</p>
          <h1 className="mt-2 text-2xl font-light tracking-tight text-[#111111] sm:text-3xl">
            {product.name}
          </h1>
          <p className="mt-4 text-xl font-medium tabular-nums text-[#111111]">
            {formatCurrency(currentVariant ? currentVariant.price : product.base_price)}
          </p>

          {product.description && (
            <p className="mt-6 text-sm leading-7 text-[#777777]">{product.description}</p>
          )}

          {/* Selección de talla */}
          {uniqueSizes.length > 0 && (
            <div className="mt-8 border-t border-[#E8E8E8] pt-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium tracking-[0.14em] text-[#111111] uppercase">
                  Talla
                </span>
                {currentVariant && (
                  <span className="text-xs text-[#777777]">{currentVariant.size}</span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {uniqueSizes.map((size) => {
                  const isSelected = currentVariant?.size === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handleSelectSize(size)}
                      aria-pressed={isSelected}
                      className={`min-w-12 border px-3.5 py-2 text-xs font-medium transition-colors ${
                        isSelected
                          ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                          : "border-[#E8E8E8] bg-[#FFFFFF] text-[#111111] hover:border-[#111111]"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selección de color */}
          {uniqueColors.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium tracking-[0.14em] text-[#111111] uppercase">
                  Color
                </span>
                {currentVariant && (
                  <span className="text-xs text-[#777777]">{currentVariant.color}</span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {uniqueColors.map(({ color, hex }) => {
                  const isSelected =
                    currentVariant?.color.toLowerCase() === color.toLowerCase();
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => handleSelectColor(color)}
                      aria-pressed={isSelected}
                      className={`inline-flex items-center gap-2 border px-3.5 py-2 text-xs transition-colors ${
                        isSelected
                          ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                          : "border-[#E8E8E8] bg-[#FFFFFF] text-[#111111] hover:border-[#111111]"
                      }`}
                    >
                      {hex && (
                        <span
                          className="h-3 w-3 rounded-full border border-[#E8E8E8]"
                          style={{ backgroundColor: hex }}
                        />
                      )}
                      <span>{color}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Disponibilidad y cantidad */}
          <div className="mt-8 border-t border-[#E8E8E8] pt-6">
            {currentVariant ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#777777]">SKU: {currentVariant.sku}</span>
                  <span
                    className={
                      isOutOfStock
                        ? "font-medium text-[#333333]"
                        : "font-medium text-[#111111]"
                    }
                  >
                    {isOutOfStock
                      ? "Variante agotada"
                      : `${currentVariant.stock} unidad(es) disponibles`}
                  </span>
                </div>

                {!isOutOfStock && (
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-medium tracking-[0.14em] text-[#111111] uppercase">
                      Cantidad
                    </span>
                    <div className="inline-flex items-center border border-[#E8E8E8]">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={quantity <= 1}
                        aria-label="Disminuir cantidad"
                        className="flex h-10 w-10 items-center justify-center text-[#111111] hover:bg-[#F5F5F3] disabled:opacity-30"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-10 text-center text-sm tabular-nums">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                        disabled={quantity >= maxStock}
                        aria-label="Aumentar cantidad"
                        className="flex h-10 w-10 items-center justify-center text-[#111111] hover:bg-[#F5F5F3] disabled:opacity-30"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                <p className="border border-[#E8E8E8] bg-[#F5F5F3] px-4 py-3 text-xs leading-5 text-[#777777]">
                  {isOutOfStock
                    ? "Esta combinación de talla y color no tiene existencias disponibles actualmente."
                    : "El servicio interactivo de carrito se habilitará en la próxima fase de integración."}
                </p>
              </div>
            ) : (
              <p className="text-sm text-[#777777]">
                Este producto no tiene variantes activas registradas.
              </p>
            )}
          </div>

          <div className="mt-8">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.16em] text-[#777777] uppercase hover:text-[#111111]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al catálogo
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
