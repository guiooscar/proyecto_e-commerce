import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  ProductGridSkeleton,
} from "../../components/common/StatusFeedback";
import { ProductGrid } from "../../components/products/ProductGrid";
import { EDITORIAL_MEDIA } from "../../constants/editorialMedia";
import { useCategories, useProducts } from "../../hooks/useCatalog";
import type { ApiError } from "../../types/api.types";

export function HomePage() {
  const categoriesQuery = useCategories();
  const productsQuery = useProducts({ ordering: "-created_at", page: 1 });

  const categories = categoriesQuery.data?.results ?? [];
  const products = productsQuery.data?.results ?? [];

  return (
    <div>
      {/* Hero editorial */}
      <section className="border-b border-[#E8E8E8] bg-[#F5F5F3]">
        <div className="atelier-container grid grid-cols-1 items-center gap-10 py-14 lg:grid-cols-12 lg:gap-12 lg:py-0">
          <div className="lg:col-span-5 lg:py-24">
            <p className="atelier-eyebrow">Colección esencial</p>
            <h1 className="mt-4 text-4xl font-light tracking-[-0.02em] text-[#111111] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Precisión en cada silueta.
            </h1>
            <p className="mt-6 max-w-md text-sm leading-7 text-[#777777] sm:text-base">
              Prendas contemporáneas de líneas limpias, materiales seleccionados y diseño atemporal
              pensado para el vestuario diario.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link to="/catalog" className="atelier-btn-primary">
                Explorar colección
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="aspect-[4/5] w-full overflow-hidden bg-[#E8E8E8] sm:aspect-[16/11] lg:aspect-[6/5]">
              <img
                src={EDITORIAL_MEDIA.hero.url}
                alt={EDITORIAL_MEDIA.hero.alt}
                className="h-full w-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Sección de categorías reales */}
      <section className="atelier-container py-16 sm:py-24">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E8E8E8] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="atelier-eyebrow">Explorar por línea</p>
            <h2 className="mt-2 text-2xl font-light tracking-tight text-[#111111] sm:text-3xl">
              Categorías
            </h2>
          </div>
          <Link
            to="/catalog"
            className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.16em] text-[#111111] uppercase hover:text-[#777777]"
          >
            Ver todo el catálogo
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-8">
          {categoriesQuery.isLoading ? (
            <LoadingState label="Cargando categorías..." />
          ) : categoriesQuery.isError ? (
            <ErrorState
              message={
                (categoriesQuery.error as unknown as ApiError)?.message ??
                "No pudimos cargar las categorías."
              }
              onRetry={() => categoriesQuery.refetch()}
            />
          ) : categories.length === 0 ? (
            <EmptyState
              title="Categorías en preparación"
              description="Cuando se publiquen categorías activas en la tienda aparecerán en esta sección."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((cat, index) => (
                <Link
                  key={cat.id}
                  to={`/catalog?category=${encodeURIComponent(cat.slug)}`}
                  className="group flex min-h-36 flex-col justify-between border border-[#E8E8E8] bg-[#FFFFFF] p-6 transition-colors duration-200 hover:border-[#111111] hover:bg-[#111111]"
                >
                  <div className="flex items-center justify-between text-[11px] tracking-[0.18em] text-[#777777] group-hover:text-[#FFFFFF]/70">
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <span className="text-lg font-normal tracking-tight text-[#111111] group-hover:text-[#FFFFFF]">
                    {cat.name}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Productos destacados reales */}
      <section className="border-t border-[#E8E8E8] bg-[#FFFFFF]">
        <div className="atelier-container py-16 sm:py-24">
          <div className="flex flex-col justify-between gap-4 border-b border-[#E8E8E8] pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="atelier-eyebrow">Selección actual</p>
              <h2 className="mt-2 text-2xl font-light tracking-tight text-[#111111] sm:text-3xl">
                Productos destacados
              </h2>
            </div>
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.16em] text-[#111111] uppercase hover:text-[#777777]"
            >
              Explorar todos
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-10">
            {productsQuery.isLoading ? (
              <ProductGridSkeleton count={4} />
            ) : productsQuery.isError ? (
              <ErrorState
                message={
                  (productsQuery.error as unknown as ApiError)?.message ??
                  "No pudimos cargar los productos."
                }
                onRetry={() => productsQuery.refetch()}
              />
            ) : products.length === 0 ? (
              <EmptyState
                title="Colección en preparación"
                description="Aún no hay prendas publicadas en el catálogo. Vuelve pronto para descubrir las novedades."
              />
            ) : (
              <ProductGrid products={products.slice(0, 8)} />
            )}
          </div>
        </div>
      </section>

      {/* Sección editorial de marca */}
      <section className="border-t border-[#E8E8E8] bg-[#F5F5F3]">
        <div className="atelier-container grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-12 lg:gap-16 lg:py-24">
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#E8E8E8]">
              <img
                src={EDITORIAL_MEDIA.brandStory.url}
                alt={EDITORIAL_MEDIA.brandStory.alt}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6">
            <p className="atelier-eyebrow">Filosofía ATELIER</p>
            <h2 className="mt-3 text-3xl font-light tracking-tight text-[#111111] sm:text-4xl">
              Menos exceso, más permanencia.
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-[#777777] sm:text-base">
              Creemos en un guardarropa construido con intención: cortes limpios, paletas neutras
              fáciles de combinar y acabados pensados para resistir el ritmo cotidiano sin perder
              su forma.
            </p>
            <div className="mt-8">
              <Link to="/catalog" className="atelier-btn-secondary">
                Descubrir el catálogo
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
