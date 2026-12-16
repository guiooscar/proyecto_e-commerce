import { Search, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  EmptyState,
  ErrorState,
  ProductGridSkeleton,
} from "../../components/common/StatusFeedback";
import { ProductGrid } from "../../components/products/ProductGrid";
import { useCategories, useProducts } from "../../hooks/useCatalog";
import type { ApiError } from "../../types/api.types";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "UNICA"] as const;

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const category = searchParams.get("category") ?? "";
  const size = searchParams.get("size") ?? "";
  const color = searchParams.get("color") ?? "";
  const search = searchParams.get("search") ?? "";
  const ordering = searchParams.get("ordering") ?? "-created_at";
  const inStock = searchParams.get("in_stock") === "true";
  const page = Number(searchParams.get("page") ?? "1") || 1;

  const categoriesQuery = useCategories();
  const productsQuery = useProducts({
    category: category || undefined,
    size: size || undefined,
    color: color || undefined,
    search: search || undefined,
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
    setSearchParams({});
  };

  const categories = categoriesQuery.data?.results ?? [];
  const products = productsQuery.data?.results ?? [];
  const hasActiveFilters = Boolean(category || size || color || search || inStock);

  return (
    <div className="atelier-container py-12 sm:py-16">
      {/* Encabezado de sección */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E8E8E8] pb-8 sm:flex-row sm:items-end">
        <div>
          <p className="atelier-eyebrow">Colección ATELIER</p>
          <h1 className="mt-2 text-3xl font-light tracking-tight text-[#111111] sm:text-4xl">
            Catálogo
          </h1>
          <p className="mt-2 text-sm text-[#777777]">
            Prendas disponibles en tiempo real con tallas, colores y existencias actualizadas.
          </p>
        </div>
        {productsQuery.data && (
          <p className="text-xs tracking-[0.14em] text-[#777777] uppercase tabular-nums">
            {productsQuery.data.count}{" "}
            {productsQuery.data.count === 1 ? "prenda" : "prendas"}
          </p>
        )}
      </div>

      {/* Pills rápidas de categorías reales */}
      {categories.length > 0 && (
        <div
          className="mt-6 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filtrar por categoría"
        >
          <button
            type="button"
            onClick={() => updateParam("category", "")}
            className={`border px-4 py-2 text-xs tracking-[0.14em] uppercase transition-colors ${
              !category
                ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                : "border-[#E8E8E8] bg-[#FFFFFF] text-[#333333] hover:border-[#111111]"
            }`}
          >
            Todas
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParam("category", cat.slug)}
              className={`border px-4 py-2 text-xs tracking-[0.14em] uppercase transition-colors ${
                category === cat.slug
                  ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                  : "border-[#E8E8E8] bg-[#FFFFFF] text-[#333333] hover:border-[#111111]"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Barra de búsqueda y filtros */}
      <div className="mt-6 grid grid-cols-1 gap-3 border-y border-[#E8E8E8] py-5 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative sm:col-span-2 lg:col-span-4">
          <label htmlFor="catalog-search" className="sr-only">
            Buscar productos
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            id="catalog-search"
            type="search"
            value={search}
            onChange={(e) => updateParam("search", e.target.value)}
            placeholder="Buscar por nombre, descripción o SKU"
            className="atelier-input pl-10"
          />
        </div>

        <div className="lg:col-span-2">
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

        <div className="lg:col-span-2">
          <label htmlFor="catalog-color" className="sr-only">
            Filtrar por color
          </label>
          <input
            id="catalog-color"
            type="text"
            value={color}
            onChange={(e) => updateParam("color", e.target.value)}
            placeholder="Color (ej. Negro)"
            className="atelier-input"
          />
        </div>

        <div className="lg:col-span-2">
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

        <div className="flex items-center justify-between gap-3 lg:col-span-2 lg:justify-end">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#333333]">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => updateParam("in_stock", e.target.checked ? "true" : "")}
              className="h-4 w-4 accent-[#111111]"
            />
            En stock
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs text-[#777777] hover:text-[#111111]"
              aria-label="Limpiar filtros"
            >
              <X className="h-3.5 w-3.5" />
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Cuadrícula de productos */}
      <div className="mt-10">
        {productsQuery.isLoading ? (
          <ProductGridSkeleton count={8} />
        ) : productsQuery.isError ? (
          <ErrorState
            message={
              (productsQuery.error as unknown as ApiError)?.message ??
              "No fue posible cargar el catálogo."
            }
            onRetry={() => productsQuery.refetch()}
          />
        ) : products.length === 0 ? (
          <EmptyState
            title="No encontramos prendas con estos criterios"
            description={
              hasActiveFilters
                ? "Intenta limpiar o ajustar los filtros para ver más opciones."
                : "Aún no hay productos activos registrados en la tienda."
            }
          />
        ) : (
          <>
            <ProductGrid products={products} />

            {(productsQuery.data?.previous || productsQuery.data?.next) && (
              <nav
                aria-label="Paginación del catálogo"
                className="mt-14 flex items-center justify-center gap-6 border-t border-[#E8E8E8] pt-8"
              >
                <button
                  type="button"
                  disabled={!productsQuery.data?.previous}
                  onClick={() => updateParam("page", String(Math.max(1, page - 1)))}
                  className="atelier-btn-secondary px-5 py-2.5"
                >
                  Anterior
                </button>
                <span className="text-xs tracking-[0.16em] text-[#777777] uppercase tabular-nums">
                  Página {page}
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
