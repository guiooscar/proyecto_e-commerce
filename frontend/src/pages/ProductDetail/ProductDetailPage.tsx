import {
  ArrowLeft,
  ImageOff,
  Minus,
  Plus,
  RefreshCw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "../../components/common/StatusFeedback";
import { ProductGrid } from "../../components/products/ProductGrid";
import { SizeGuideModal } from "../../components/products/SizeGuideModal";
import { Alert } from "../../components/ui/Alert";
import { Button, LinkButton } from "../../components/ui/Button";
import { useCart } from "../../hooks/useCart";
import { useCategories, useProductDetail, useProducts } from "../../hooks/useCatalog";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import type { ApiError } from "../../types/api.types";
import {
  formatCurrency,
  getPrimaryProductImage,
  sortSizes,
} from "../../utils/formatters";

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: product, isLoading, isError, error, refetch } = useProductDetail(id);
  const categoriesQuery = useCategories();
  const { addItem, isAdding, openDrawer } = useCart();

  useDocumentTitle(product?.name ?? "Detalle de prenda");

  const matchedCategorySlug = categoriesQuery.data?.results.find(
    (c) => c.id === product?.category,
  )?.slug;

  const relatedQuery = useProducts({
    category: matchedCategorySlug || undefined,
    ordering: "-created_at",
    page: 1,
  });

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [isPrimaryCtaVisible, setIsPrimaryCtaVisible] = useState(true);
  const [cartFeedback, setCartFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const primaryCtaRef = useRef<HTMLDivElement | null>(null);
  const addedTimerRef = useRef<number | null>(null);

  // Reiniciar estado local al navegar entre distintos productos
  useEffect(() => {
    setSelectedVariantId(null);
    setSelectedImageUrl(null);
    setQuantity(1);
    setJustAdded(false);
    setCartFeedback(null);
  }, [id]);

  // Limpiar temporizador al desmontar
  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  // Detectar visibilidad del CTA principal para evitar duplicación en móviles
  useEffect(() => {
    const target = primaryCtaRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsPrimaryCtaVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [product?.id, selectedVariantId]);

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
            <LinkButton to="/catalog" variant="secondary">
              Volver al catálogo
            </LinkButton>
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

  const uniqueSizes = sortSizes(Array.from(new Set(activeVariants.map((v) => v.size))));
  const showSizeGuide =
    uniqueSizes.length > 0 &&
    !(uniqueSizes.length === 1 && uniqueSizes[0].toUpperCase() === "UNICA");
  const relatedProducts = (relatedQuery.data?.results ?? [])
    .filter((item) => item.id !== product.id)
    .slice(0, 4);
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
      setJustAdded(false);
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
      setJustAdded(false);
      setCartFeedback(null);
    }
  };

  const mainImage = selectedImageUrl ?? getPrimaryProductImage(product);
  const maxStock = currentVariant?.stock ?? 0;
  const isOutOfStock = currentVariant ? currentVariant.stock <= 0 : true;
  const isLowStock = !isOutOfStock && maxStock <= 3;
  const canAddToCart = Boolean(currentVariant) && !isOutOfStock;
  const displayPrice = formatCurrency(
    currentVariant ? currentVariant.price : product.base_price,
  );

  const handleAddToCart = async () => {
    if (!canAddToCart || !currentVariant || isAdding) {
      return;
    }
    setCartFeedback(null);
    try {
      await addItem({ variant_id: currentVariant.id, quantity });
      setJustAdded(true);
      setCartFeedback({
        type: "success",
        message: "Prenda agregada a tu carrito.",
      });
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
      addedTimerRef.current = window.setTimeout(() => {
        setJustAdded(false);
      }, 2200);
      openDrawer();
    } catch (err) {
      const apiErr = err as ApiError;
      setJustAdded(false);
      setCartFeedback({
        type: "error",
        message: apiErr.message || "No fue posible agregar esta prenda al carrito.",
      });
    }
  };

  const showMobileStickyBar = !isPrimaryCtaVisible;

  return (
    <div className="atelier-container pt-8 pb-28 sm:pt-14 lg:pb-14">
      {/* Breadcrumb */}
      <nav
        aria-label="Ruta de navegación"
        className="flex flex-wrap items-center gap-2 text-xs text-atelier-muted"
      >
        <Link to="/" className="transition-colors hover:text-atelier-black">
          Inicio
        </Link>
        <span>/</span>
        <Link to="/catalog" className="transition-colors hover:text-atelier-black">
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
                key={mainImage}
                src={mainImage}
                alt={product.name}
                className="atelier-image-fade h-full w-full object-cover"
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
                    aria-pressed={isActive}
                    className={`aspect-[3/4] overflow-hidden border bg-atelier-surface transition-[border-color,transform,opacity] duration-150 active:scale-[0.97] ${
                      isActive
                        ? "border-atelier-black ring-1 ring-atelier-black"
                        : "border-atelier-border opacity-80 hover:border-atelier-muted hover:opacity-100"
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
            {displayPrice}
          </p>

          {product.description && (
            <p className="mt-5 text-sm leading-7 text-atelier-muted">{product.description}</p>
          )}

          {/* Selección de talla */}
          {uniqueSizes.length > 0 && (
            <div className="mt-8 border-t border-atelier-border pt-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium tracking-[0.14em] text-atelier-black uppercase">
                    Talla
                  </span>
                  {currentVariant && (
                    <span className="text-xs text-atelier-muted">· {currentVariant.size}</span>
                  )}
                </div>
                {showSizeGuide && (
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.12em] text-atelier-muted uppercase underline underline-offset-4 transition-colors hover:text-atelier-black"
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    Guía de tallas
                  </button>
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
                      className={`min-h-11 min-w-12 border px-3.5 py-2 text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] ${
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
                      className={`inline-flex min-h-11 items-center gap-2 border px-3.5 py-2 text-xs transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] ${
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
          <div ref={primaryCtaRef} className="mt-8 border-t border-atelier-border pt-6">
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
                    <div className="inline-flex items-center border border-atelier-border bg-atelier-white">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={quantity <= 1 || isAdding}
                        aria-label="Disminuir cantidad"
                        className="flex h-11 w-11 items-center justify-center text-atelier-black transition-[background-color,transform] duration-150 hover:bg-atelier-surface active:scale-95 disabled:opacity-30"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span
                        aria-live="polite"
                        className="w-10 text-center text-sm font-medium tabular-nums"
                      >
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                        disabled={quantity >= maxStock || isAdding}
                        aria-label="Aumentar cantidad"
                        className="flex h-11 w-11 items-center justify-center text-atelier-black transition-[background-color,transform] duration-150 hover:bg-atelier-surface active:scale-95 disabled:opacity-30"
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
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={isAdding}
                    loadingText="Agregando..."
                    success={justAdded}
                    successText="Agregado al carrito"
                    disabled={!canAddToCart}
                    onClick={() => void handleAddToCart()}
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Agregar al carrito
                  </Button>
                )}

                {cartFeedback && (
                  <Alert variant={cartFeedback.type}>{cartFeedback.message}</Alert>
                )}

                {/* Información de confianza y envío */}
                <ul className="mt-2 space-y-2.5 border-t border-atelier-border pt-5 text-xs text-atelier-muted">
                  <li className="flex items-center gap-2.5">
                    <Truck className="h-4 w-4 shrink-0 text-atelier-black stroke-[1.6]" />
                    <span>Envíos a toda Colombia con guía de seguimiento en tiempo real.</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <RefreshCw className="h-4 w-4 shrink-0 text-atelier-black stroke-[1.6]" />
                    <span>Cambios y devoluciones simples dentro de los 30 días calendario.</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-atelier-black stroke-[1.6]" />
                    <span>Pagos seguros con tarjeta, PSE y Nequi procesados vía Wompi.</span>
                  </li>
                </ul>
              </div>
            ) : (
              <p className="text-sm text-atelier-muted">
                Este producto no tiene variantes activas registradas.
              </p>
            )}
          </div>

          <div className="mt-8">
            <LinkButton to="/catalog" variant="tertiary">
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al catálogo
            </LinkButton>
          </div>
        </div>
      </div>

      {/* Productos relacionados */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-atelier-border pt-12 sm:mt-24 sm:pt-16">
          <div className="flex flex-col justify-between gap-3 border-b border-atelier-border pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="atelier-eyebrow">Selección complementaria</p>
              <h2 className="mt-1.5 text-2xl font-light tracking-tight text-atelier-black">
                También te puede interesar
              </h2>
            </div>
            <LinkButton
              to={
                matchedCategorySlug
                  ? `/catalog?category=${encodeURIComponent(matchedCategorySlug)}`
                  : "/catalog"
              }
              variant="tertiary"
              className="self-start sm:self-auto"
            >
              Ver más en {product.category_name}
            </LinkButton>
          </div>

          <div className="mt-8">
            <ProductGrid products={relatedProducts} />
          </div>
        </section>
      )}

      {showSizeGuide && (
        <SizeGuideModal
          isOpen={sizeGuideOpen}
          onClose={() => setSizeGuideOpen(false)}
        />
      )}

      {/* Barra fija de compra en móviles (oculta cuando el CTA principal ya está visible) */}
      <div
        aria-hidden={!showMobileStickyBar}
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-atelier-border bg-atelier-white px-4 pt-3 shadow-[0_-4px_16px_rgba(17,17,17,0.06)] transition-[transform,opacity] duration-300 ease-out lg:hidden ${
          showMobileStickyBar
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-full opacity-0"
        }`}
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium tabular-nums text-atelier-black">
              {displayPrice}
            </p>
            {currentVariant && (
              <p className="truncate text-[11px] text-atelier-muted">
                {currentVariant.size} · {currentVariant.color}
              </p>
            )}
          </div>
          <Button
            variant="primary"
            size="md"
            loading={isAdding}
            loadingText="Agregando..."
            success={justAdded}
            successText="Agregado"
            disabled={!canAddToCart}
            tabIndex={showMobileStickyBar ? 0 : -1}
            onClick={() => void handleAddToCart()}
            className="shrink-0"
          >
            <ShoppingBag className="h-4 w-4" />
            {isOutOfStock ? "Agotado" : "Agregar al carrito"}
          </Button>
        </div>
      </div>
    </div>
  );
}
