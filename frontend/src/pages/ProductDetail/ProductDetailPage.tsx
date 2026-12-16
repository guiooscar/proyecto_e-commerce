import { ArrowLeft, ImageOff, Loader2, Minus, Plus, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "../../components/common/StatusFeedback";
import { Alert } from "../../components/ui/Alert";
import { useCart } from "../../hooks/useCart";
import { useProductDetail } from "../../hooks/useCatalog";
import type { ApiError } from "../../types/api.types";
import { formatCurrency, getPrimaryProductImage } from "../../utils/formatters";

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: product, isLoading, isError, error, refetch } = useProductDetail(id);
  const { addItem, isAdding, openDrawer } = useCart();

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [cartFeedback, setCartFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Reiniciar estado local al navegar entre distintos productos
  useEffect(() => {
    setSelectedVariantId(null);
    setSelectedImageUrl(null);
    setQuantity(1);
    setCartFeedback(null);
  }, [id]);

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
            onRetry={() => void refetch()}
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
    activeVariants.find((v) => v.id === selectedVariantId) ??
    activeVariants.find((v) => v.stock > 0) ??
    activeVariants[0] ??
    null;

  const uniqueSizes = Array.from(new Set(activeVariants.map((v) => v.size)));
  const uniqueColors = Array.from(
    new Map(
      activeVariants.map((v) => [
        v.color.toLowerCase(),
        { color: v.color, hex: v.color_hex },
      ]),
    ).values(),
  );

  const isSizeOutOfStock = (size: string) =>
    activeVariants.filter((v) => v.size === size).every((v) => v.stock <= 0);

  const isColorOutOfStock = (color: string) =>
    activeVariants
      .filter((v) => v.color.toLowerCase() === color.toLowerCase())
      .every((v) => v.stock <= 0);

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
      setCartFeedback(null);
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
      setCartFeedback(null);
    }
  };

  const mainImage = selectedImageUrl ?? getPrimaryProductImage(product);
  const maxStock = currentVariant?.stock ?? 0;
  const isOutOfStock = currentVariant ? currentVariant.stock <= 0 : true;
  const isLowStock = !isOutOfStock && maxStock <= 3;

  const handleAddToCart = async () => {
    if (!currentVariant || isOutOfStock || isAdding) {
      return;
    }
    setCartFeedback(null);
    try {
      await addItem({ variant_id: currentVariant.id, quantity });
      setCartFeedback({
        type: "success",
        message: "Prenda agregada a tu carrito.",
      });
      openDrawer();
    } catch (err) {
      const apiErr = err as ApiError;
      setCartFeedback({
        type: "error",
        message: apiErr.message || "No fue posible agregar esta prenda al carrito.",
      });
    }
  };

  return (
    <div className="atelier-container py-8 sm:py-14">
      {/* Breadcrumb */}
      <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-2 text-xs text-atelier-muted">
        <Link to="/" className="hover:text-atelier-black">
          Inicio
        </Link>
        <span>/</span>
        <Link to="/catalog" className="hover:text-atelier-black">
          Catálogo
        </Link>
        <span>/</span>
        <span className="text-atelier-black">{product.name}</span>
      </nav>

      <div className="mt-6 grid grid-cols-1 gap-10 lg:mt-8 lg:grid-cols-12 lg:gap-16">
        {/* Galería de imágenes */}
        <div className="lg:col-span-7">
          <div className="aspect-[3/4] w-full overflow-hidden bg-atelier-surface">
            {mainImage ? (
              <img
                src={mainImage}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-atelier-muted">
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
                    className={`aspect-[3/4] overflow-hidden border bg-atelier-surface transition-colors ${
                      isActive ? "border-atelier-black" : "border-atelier-border hover:border-atelier-muted"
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

        {/* Columna de compra (sticky en escritorio) */}
        <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
          <p className="atelier-eyebrow">{product.category_name}</p>
          <h1 className="mt-2 text-2xl font-light tracking-tight text-atelier-black sm:text-3xl">
            {product.name}
          </h1>
          <p className="mt-4 text-xl font-medium tabular-nums text-atelier-black">
            {formatCurrency(currentVariant ? currentVariant.price : product.base_price)}
          </p>

          {product.description && (
            <p className="mt-5 text-sm leading-7 text-atelier-muted">{product.description}</p>
          )}

          {/* Selección de talla */}
          {uniqueSizes.length > 0 && (
            <div className="mt-8 border-t border-atelier-border pt-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium tracking-[0.14em] text-atelier-black uppercase">
                  Talla
                </span>
                {currentVariant && (
                  <span className="text-xs text-atelier-muted">{currentVariant.size}</span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {uniqueSizes.map((size) => {
                  const isSelected = currentVariant?.size === size;
                  const soldOut = isSizeOutOfStock(size);
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handleSelectSize(size)}
                      aria-pressed={isSelected}
                      className={`min-h-11 min-w-12 border px-3.5 py-2 text-xs font-medium transition-colors ${
                        isSelected
                          ? "border-atelier-black bg-atelier-black text-atelier-white"
                          : soldOut
                            ? "border-atelier-border bg-atelier-surface text-atelier-muted line-through"
                            : "border-atelier-border bg-atelier-white text-atelier-black hover:border-atelier-black"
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
                <span className="text-xs font-medium tracking-[0.14em] text-atelier-black uppercase">
                  Color
                </span>
                {currentVariant && (
                  <span className="text-xs text-atelier-muted">{currentVariant.color}</span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {uniqueColors.map(({ color, hex }) => {
                  const isSelected =
                    currentVariant?.color.toLowerCase() === color.toLowerCase();
                  const soldOut = isColorOutOfStock(color);
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => handleSelectColor(color)}
                      aria-pressed={isSelected}
                      className={`inline-flex min-h-11 items-center gap-2 border px-3.5 py-2 text-xs transition-colors ${
                        isSelected
                          ? "border-atelier-black bg-atelier-black text-atelier-white"
                          : soldOut
                            ? "border-atelier-border bg-atelier-surface text-atelier-muted line-through"
                            : "border-atelier-border bg-atelier-white text-atelier-black hover:border-atelier-black"
                      }`}
                    >
                      {hex && (
                        <span
                          className="h-3 w-3 rounded-full border border-atelier-border"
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

          {/* Disponibilidad, cantidad y CTA principal */}
          <div className="mt-8 border-t border-atelier-border pt-6">
            {currentVariant ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-atelier-muted">SKU: {currentVariant.sku}</span>
                  <span
                    className={
                      isOutOfStock
                        ? "font-medium text-atelier-error-text"
                        : isLowStock
                          ? "font-medium text-atelier-warning-text"
                          : "font-medium text-atelier-success-text"
                    }
                  >
                    {isOutOfStock
                      ? "Variante agotada"
                      : isLowStock
                        ? `Últimas ${currentVariant.stock} unidades`
                        : `${currentVariant.stock} unidad(es) disponibles`}
                  </span>
                </div>

                {!isOutOfStock && (
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-medium tracking-[0.14em] text-atelier-black uppercase">
                      Cantidad
                    </span>
                    <div className="inline-flex items-center border border-atelier-border">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={quantity <= 1}
                        aria-label="Disminuir cantidad"
                        className="flex h-11 w-11 items-center justify-center text-atelier-black hover:bg-atelier-surface disabled:opacity-30"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-10 text-center text-sm tabular-nums">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                        disabled={quantity >= maxStock}
                        aria-label="Aumentar cantidad"
                        className="flex h-11 w-11 items-center justify-center text-atelier-black hover:bg-atelier-surface disabled:opacity-30"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {isOutOfStock ? (
                  <Alert variant="warning">
                    Esta combinación de talla y color no tiene existencias disponibles actualmente.
                  </Alert>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleAddToCart()}
                    disabled={isAdding}
                    className="atelier-btn-primary w-full"
                  >
                    {isAdding ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Agregando...
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-4 w-4" />
                        Agregar al carrito
                      </>
                    )}
                  </button>
                )}

                {cartFeedback && (
                  <Alert variant={cartFeedback.type}>{cartFeedback.message}</Alert>
                )}
              </div>
            ) : (
              <p className="text-sm text-atelier-muted">
                Este producto no tiene variantes activas registradas.
              </p>
            )}
          </div>

          <div className="mt-8">
            <Link to="/catalog" className="atelier-btn-tertiary">
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al catálogo
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
