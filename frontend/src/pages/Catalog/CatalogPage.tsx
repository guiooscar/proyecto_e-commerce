import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  EmptyState,
  ErrorState,
  ProductGridSkeleton,
} from "../../components/common/StatusFeedback";
import { ProductGrid } from "../../components/products/ProductGrid";
import { useCategories, useProducts } from "../../hooks/useCatalog";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import type { ApiError } from "../../types/api.types";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "UNICA"] as const;
const COLORS = [
  "Negro",
  "Blanco",
  "Beige",
  "Crudo",
  "Gris",
  "Azul",
  "Marrón",
  "Camel",
  "Verde",
] as const;
const PAGE_SIZE = 20;

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useDocumentTitle("Catálogo");

  const category = searchParams.get("category") ?? "";
  const size = searchParams.get("size") ?? "";
  const colorParam = searchParams.get("color") ?? "";
  const searchParam = searchParams.get("search") ?? "";
  const minPriceParam = searchParams.get("min_price") ?? "";
  const maxPriceParam = searchParams.get("max_price") ?? "";
  const ordering = searchParams.get("ordering") ?? "-created_at";
  const inStock = searchParams.get("in_stock") === "true";
  const page = Number(searchParams.get("page") ?? "1") || 1;

  // Estados locales con debounce (350ms) para evitar peticiones por cada tecla
  const [searchInput, setSearchInput] = useState(searchParam);
  const [minPriceInput, setMinPriceInput] = useState(minPriceParam);
  const [maxPriceInput, setMaxPriceInput] = useState(maxPriceParam);

  useEffect(() => {
    setSearchInput(searchParam);
  }, [searchParam]);

  useEffect(() => {
    setMinPriceInput(minPriceParam);
  }, [minPriceParam]);

  useEffect(() => {
    setMaxPriceInput(maxPriceParam);
  }, [maxPriceParam]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      let changed = false;

      const syncField = (key: string, val: string) => {
        const current = next.get(key) ?? "";
        const trimmed = val.trim();
        if (current !== trimmed) {
          if (trimmed) {
            next.set(key, trimmed);
          } else {
            next.delete(key);
          }
          changed = true;
        }
      };

      syncField("search", searchInput);
      syncField("min_price", minPriceInput);
      syncField("max_price", maxPriceInput);

      if (changed) {
        next.delete("page");
        setSearchParams(next, { replace: true });
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchInput, minPriceInput, maxPriceInput, searchParams, setSearchParams]);

  const categoriesQuery = useCategories();
  const productsQuery = useProducts({
    category: category || undefined,
    size: size || undefined,
    color: colorParam || undefined,
    min_price: minPriceParam || undefined,
    max_price: maxPriceParam || undefined,
    search: searchParam || undefined,
    ordering: ordering || undefined,
    in_stock: inStock ? true : undefined,
    page,
  });

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== "page") {
      next.delete("page");
    }
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchInput("");
    setMinPriceInput("");
    setMaxPriceInput("");
    setSearchParams({});
  };

  const categories = categoriesQuery.data?.results ?? [];
  const products = productsQuery.data?.results ?? [];
  const totalCount = productsQuery.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const activeCategoryName =
    categories.find((c) => c.slug === category)?.name ?? category;

  const activeChips: { key: string; label: string; onRemove: () => void }[] = [
    ...(category
      ? [
          {
            key: "category",
            label: `Categoría: ${activeCategoryName}`,
            onRemove: () => updateParam("category", ""),
          },
        ]
      : []),
    ...(size
      ? [
          {
            key: "size",
            label: `Talla: ${size}`,
            onRemove: () => updateParam("size", ""),
          },
        ]
      : []),
    ...(colorParam
      ? [
          {
            key: "color",
            label: `Color: ${colorParam}`,
            onRemove: () => updateParam("color", ""),
          },
        ]
      : []),
    ...(minPriceParam
      ? [
          {
            key: "min_price",
            label: `Mín: $${Number(minPriceParam).toLocaleString("es-CO")}`,
            onRemove: () => {
              setMinPriceInput("");
              updateParam("min_price", "");
            },
          },
        ]
      : []),
    ...(maxPriceParam
      ? [
          {
            key: "max_price",
            label: `Máx: $${Number(maxPriceParam).toLocaleString("es-CO")}`,
            onRemove: () => {
              setMaxPriceInput("");
              updateParam("max_price", "");
            },
          },
        ]
      : []),
    ...(searchParam
      ? [
          {
            key: "search",
            label: `Búsqueda: "${searchParam}"`,
            onRemove: () => {
              setSearchInput("");
              updateParam("search", "");
            },
          },
        ]
      : []),
    ...(inStock
      ? [
          {
            key: "in_stock",
            label: "Solo disponibles",
            onRemove: () => updateParam("in_stock", ""),
          },
        ]
      : []),
  ];

  const activeFilterCount = activeChips.length;

  return (
    <div className="atelier-container py-10 sm:py-16">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 border-b border-atelier-border pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="atelier-eyebrow">Colección ATELIER</p>
          <h1 className="mt-2 text-3xl font-light tracking-tight text-atelier-black sm:text-4xl">
            Catálogo
          </h1>
          <p className="mt-2 text-sm text-atelier-muted">
            Explora nuestras prendas con tallas, colores y existencias en tiempo real.
          </p>
        </div>
        {productsQuery.data && (
          <p className="text-xs tracking-[0.14em] text-atelier-muted uppercase tabular-nums">
            {totalCount} {totalCount === 1 ? "prenda" : "prendas"}
          </p>
        )}
      </div>

      {/* Pills de categorías (scroll horizontal en móvil) */}
      {categories.length > 0 && (
        <div
          className="atelier-no-scrollbar mt-6 flex items-center gap-2 overflow-x-auto pb-2"
          role="group"
          aria-label="Filtrar por categoría"
        >
          <button
            type="button"
            onClick={() => updateParam("category", "")}
            className={`min-h-10 shrink-0 border px-4 py-2 text-xs tracking-[0.14em] uppercase transition-colors ${
              !category
                ? "border-atelier-black bg-atelier-black text-atelier-white"
                : "border-atelier-border bg-atelier-white text-atelier-charcoal hover:border-atelier-black"
            }`}
          >
            Todas
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParam("category", cat.slug)}
              className={`min-h-10 shrink-0 border px-4 py-2 text-xs tracking-[0.14em] uppercase transition-colors ${
                category === cat.slug
                  ? "border-atelier-black bg-atelier-black text-atelier-white"
                  : "border-atelier-border bg-atelier-white text-atelier-charcoal hover:border-atelier-black"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Barra compacta superior en móvil (buscador + botón filtros) */}
      <div className="mt-4 flex items-center gap-2 lg:hidden">
        <div className="relative flex-1">
          <label htmlFor="catalog-search-mobile" className="sr-only">
            Buscar productos
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-atelier-muted" />
          <input
            id="catalog-search-mobile"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar prenda o SKU..."
            className="atelier-input pl-10"
          />
        </div>
        <button
          type="button"
          onClick={() => setMobileFiltersOpen((prev) => !prev)}
          aria-expanded={mobileFiltersOpen}
          className="atelier-btn-secondary shrink-0 px-4"
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</span>
        </button>
      </div>

      {/* Panel completo de filtros (siempre visible en desktop, colapsable en móvil) */}
      <div
        className={`mt-4 border-y border-atelier-border py-5 ${
          mobileFiltersOpen ? "block" : "hidden lg:block"
        }`}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 xl:grid-cols-12">
          <div className="relative hidden lg:col-span-2 lg:block xl:col-span-3">
            <label htmlFor="catalog-search" className="sr-only">
              Buscar productos
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-atelier-muted" />
            <input
              id="catalog-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar prenda o SKU..."
              className="atelier-input pl-10"
            />
          </div>

          <div className="lg:col-span-1 xl:col-span-2">
            <label htmlFor="catalog-size" className="sr-only">
              Filtrar por talla
            </label>
            <select
              id="catalog-size"
              value={size}
              onChange={(e) => updateParam("size", e.target.value)}
              className="atelier-input"
            >
              <option value="">Talla: Todas</option>
              {SIZES.map((s) => (
                <option key={s} value={s}>
                  Talla {s}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-1 xl:col-span-2">
            <label htmlFor="catalog-color" className="sr-only">
              Filtrar por color
            </label>
            <select
              id="catalog-color"
              value={colorParam}
              onChange={(e) => updateParam("color", e.target.value)}
              className="atelier-input"
            >
              <option value="">Color: Todos</option>
              {COLORS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 lg:col-span-1 xl:col-span-3">
            <div>
              <label htmlFor="catalog-min-price" className="sr-only">
                Precio mínimo
              </label>
              <input
                id="catalog-min-price"
                type="number"
                min={0}
                step={10000}
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(e.target.value)}
                placeholder="Precio mín."
                className="atelier-input"
              />
            </div>
            <div>
              <label htmlFor="catalog-max-price" className="sr-only">
                Precio máximo
              </label>
              <input
                id="catalog-max-price"
                type="number"
                min={0}
                step={10000}
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                placeholder="Precio máx."
                className="atelier-input"
              />
            </div>
          </div>

          <div className="lg:col-span-1 xl:col-span-2">
            <label htmlFor="catalog-ordering" className="sr-only">
              Ordenar por
            </label>
            <select
              id="catalog-ordering"
              value={ordering}
              onChange={(e) => updateParam("ordering", e.target.value)}
              className="atelier-input"
            >
              <option value="-created_at">Más recientes</option>
              <option value="base_price">Precio: menor a mayor</option>
              <option value="-base_price">Precio: mayor a menor</option>
              <option value="name">Nombre A–Z</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs text-atelier-charcoal">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => updateParam("in_stock", e.target.checked ? "true" : "")}
              className="h-4 w-4 accent-atelier-black"
            />
            Mostrar solo prendas con existencias
          </label>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="atelier-btn-tertiary"
            >
              <X className="h-3.5 w-3.5" />
              Limpiar filtros ({activeFilterCount})
            </button>
          )}
        </div>
      </div>

      {/* Chips removibles de filtros activos */}
      {activeChips.length > 0 && (
        <div
          className="mt-4 flex flex-wrap items-center gap-2"
          aria-label="Filtros activos"
        >
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={`Quitar filtro ${chip.label}`}
              className="inline-flex min-h-8 items-center gap-1.5 border border-atelier-border bg-atelier-surface px-3 py-1 text-xs text-atelier-black transition-colors hover:border-atelier-black"
            >
              <span>{chip.label}</span>
              <X className="h-3 w-3 text-atelier-muted" />
            </button>
          ))}
        </div>
      )}

      {/* Cuadrícula de productos */}
      <div className="mt-8 sm:mt-10">
        <h2 className="sr-only">Listado de productos</h2>
        {productsQuery.isLoading ? (
          <ProductGridSkeleton count={8} />
        ) : productsQuery.isError ? (
          <ErrorState
            message={
              (productsQuery.error as unknown as ApiError)?.message ??
              "No fue posible cargar el catálogo."
            }
            onRetry={() => void productsQuery.refetch()}
          />
        ) : products.length === 0 ? (
          <EmptyState
            title="No encontramos prendas con estos criterios"
            description={
              activeFilterCount > 0
                ? "Prueba ajustando o limpiando los filtros para descubrir más opciones."
                : "Aún no hay productos activos registrados en la tienda."
            }
            actionLabel={activeFilterCount > 0 ? "Limpiar filtros" : undefined}
            onAction={activeFilterCount > 0 ? clearFilters : undefined}
          />
        ) : (
          <>
            <ProductGrid products={products} />

            {totalPages > 1 && (
              <nav
                aria-label="Paginación del catálogo"
                className="mt-14 flex items-center justify-center gap-6 border-t border-atelier-border pt-8"
              >
                <button
                  type="button"
                  disabled={!productsQuery.data?.previous}
                  onClick={() => updateParam("page", String(Math.max(1, page - 1)))}
                  className="atelier-btn-secondary px-5 py-2.5"
                >
                  Anterior
                </button>
                <span className="text-xs tracking-[0.16em] text-atelier-muted uppercase tabular-nums">
                  Página {page} de {totalPages}
                </span>
                <button
                  type="button"
                  disabled={!productsQuery.data?.next}
                  onClick={() => updateParam("page", String(page + 1))}
                  className="atelier-btn-secondary px-5 py-2.5"
                >
                  Siguiente
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
