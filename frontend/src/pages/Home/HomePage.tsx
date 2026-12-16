import { ArrowRight, ArrowUpRight, RefreshCw, ShieldCheck, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  ProductGridSkeleton,
} from "../../components/common/StatusFeedback";
import { Reveal } from "../../components/motion/Reveal";
import { HeroLookbook } from "../../components/home/HeroLookbook";
import { ProductGrid } from "../../components/products/ProductGrid";
import { LinkButton } from "../../components/ui/Button";
import { EDITORIAL_MEDIA } from "../../constants/editorialMedia";
import { getStaggerDelay, MOTION_STAGGER } from "../../constants/motion";
import { useCategories, useProducts } from "../../hooks/useCatalog";
import type { ApiError } from "../../types/api.types";

const TRUST_SIGNALS = [
  { icon: ShieldCheck, label: "Existencias reales verificadas" },
  { icon: Truck, label: "Seguimiento en cada envío" },
  { icon: RefreshCw, label: "Cambios y devoluciones simples" },
];

export function HomePage() {
  const categoriesQuery = useCategories();
  const productsQuery = useProducts({ ordering: "-created_at", page: 1 });

  const categories = categoriesQuery.data?.results ?? [];
  const products = productsQuery.data?.results ?? [];

  return (
    <div>
      {/* Hero editorial con aparición progresiva */}
      <section className="border-b border-atelier-border bg-atelier-surface">
        <div className="atelier-container grid grid-cols-1 items-center gap-8 py-10 sm:py-14 lg:grid-cols-12 lg:gap-12 lg:py-0">
          <div className="lg:col-span-5 lg:py-24">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="atelier-line-in h-px w-8 bg-atelier-black"
              />
              <p
                className="atelier-eyebrow atelier-hero-stagger"
                style={{ animationDelay: "0ms" }}
              >
                Colección esencial
              </p>
            </div>
            <h1
              className="atelier-hero-stagger mt-3 text-4xl font-light tracking-[-0.02em] text-atelier-black sm:text-5xl lg:text-[56px] lg:leading-[1.06]"
              style={{ animationDelay: "60ms" }}
            >
              Precisión en cada silueta.
            </h1>
            <p
              className="atelier-hero-stagger mt-5 max-w-md text-sm leading-7 text-atelier-muted sm:text-base"
              style={{ animationDelay: "120ms" }}
            >
              Prendas contemporáneas de líneas limpias, materiales seleccionados y diseño atemporal
              pensado para el vestuario diario.
            </p>
            <div
              className="atelier-hero-stagger mt-8 flex flex-wrap items-center gap-3"
              style={{ animationDelay: "180ms" }}
            >
              <LinkButton to="/catalog" variant="primary" size="lg">
                Explorar colección
                <ArrowRight className="h-4 w-4" />
              </LinkButton>
              <LinkButton to="/catalog?in_stock=true" variant="secondary" size="lg">
                Disponibles ahora
              </LinkButton>
            </div>
          </div>

          <div className="lg:col-span-7">
            <HeroLookbook />
          </div>
        </div>
      </section>

      {/* Franja de confianza */}
      <section className="border-b border-atelier-border bg-atelier-white">
        <Reveal variant="fade">
          <div className="atelier-container grid grid-cols-1 divide-y divide-atelier-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {TRUST_SIGNALS.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center justify-center gap-2.5 py-4 text-xs tracking-[0.12em] text-atelier-muted uppercase"
              >
                <Icon className="h-4 w-4 shrink-0 text-atelier-black stroke-[1.6]" />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Sección de categorías reales */}
      <section className="atelier-container py-14 sm:py-20">
        <Reveal>
          <div className="flex flex-col justify-between gap-3 border-b border-atelier-border pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="atelier-eyebrow">Explorar por línea</p>
              <h2 className="mt-1.5 text-2xl font-light tracking-tight text-atelier-black sm:text-3xl">
                Categorías
              </h2>
            </div>
            <LinkButton
              to="/catalog"
              variant="tertiary"
              className="self-start sm:self-auto"
            >
              Ver todo el catálogo
              <ArrowRight className="h-3.5 w-3.5" />
            </LinkButton>
          </div>
        </Reveal>

        <div className="mt-8">
          {categoriesQuery.isLoading ? (
            <LoadingState label="Cargando categorías..." />
          ) : categoriesQuery.isError ? (
            <ErrorState
              message={
                (categoriesQuery.error as unknown as ApiError)?.message ??
                "No pudimos cargar las categorías."
              }
              onRetry={() => void categoriesQuery.refetch()}
            />
          ) : categories.length === 0 ? (
            <EmptyState
              title="Categorías en preparación"
              description="Cuando se publiquen categorías activas en la tienda aparecerán en esta sección."
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
              {categories.map((cat, index) => (
                <Reveal
                  key={cat.id}
                  delayMs={getStaggerDelay(index, MOTION_STAGGER.categoryMs)}
                >
                  <Link
                    to={`/catalog?category=${encodeURIComponent(cat.slug)}`}
                    className="group flex min-h-24 flex-col justify-between border border-atelier-border bg-atelier-white p-4 transition-[background-color,border-color,transform] duration-200 ease-out hover:-translate-y-0.5 hover:border-atelier-black hover:bg-atelier-black active:scale-[0.985] sm:min-h-32 sm:p-5"
                  >
                    <div className="flex items-center justify-between text-[11px] tracking-[0.18em] text-atelier-muted transition-colors duration-200 group-hover:text-atelier-white/70">
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                    <span className="mt-4 text-sm font-medium tracking-tight text-atelier-black transition-colors duration-200 group-hover:text-atelier-white sm:text-base">
                      {cat.name}
                    </span>
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Productos destacados reales */}
      <section className="border-t border-atelier-border bg-atelier-white">
        <div className="atelier-container py-14 sm:py-20">
          <Reveal>
            <div className="flex flex-col justify-between gap-3 border-b border-atelier-border pb-5 sm:flex-row sm:items-end">
              <div>
                <p className="atelier-eyebrow">Selección actual</p>
                <h2 className="mt-1.5 text-2xl font-light tracking-tight text-atelier-black sm:text-3xl">
                  Productos destacados
                </h2>
              </div>
              <LinkButton
                to="/catalog"
                variant="tertiary"
                className="self-start sm:self-auto"
              >
                Explorar todos
                <ArrowRight className="h-3.5 w-3.5" />
              </LinkButton>
            </div>
          </Reveal>

          <div className="mt-10">
            {productsQuery.isLoading ? (
              <ProductGridSkeleton count={8} />
            ) : productsQuery.isError ? (
              <ErrorState
                message={
                  (productsQuery.error as unknown as ApiError)?.message ??
                  "No pudimos cargar los productos."
                }
                onRetry={() => void productsQuery.refetch()}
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
      <section className="border-t border-atelier-border bg-atelier-surface">
        <Reveal>
          <div className="atelier-container grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-12 lg:gap-16 lg:py-24">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] w-full overflow-hidden bg-atelier-border">
                <img
                  src={EDITORIAL_MEDIA.brandStory.url}
                  alt={EDITORIAL_MEDIA.brandStory.alt}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out hover:scale-[1.015]"
                />
              </div>
            </div>

            <div className="lg:col-span-6">
              <p className="atelier-eyebrow">Filosofía ATELIER</p>
              <h2 className="mt-3 text-3xl font-light tracking-tight text-atelier-black sm:text-4xl">
                Menos exceso, más permanencia.
              </h2>
              <p className="mt-5 max-w-lg text-sm leading-7 text-atelier-muted sm:text-base">
                Creemos en un guardarropa construido con intención: cortes limpios, paletas neutras
                fáciles de combinar y acabados pensados para resistir el ritmo cotidiano sin perder
                su forma.
              </p>
              <div className="mt-8">
                <LinkButton to="/catalog" variant="secondary">
                  Descubrir el catálogo
                </LinkButton>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
