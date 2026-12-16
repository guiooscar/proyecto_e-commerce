import {
  Edit3,
  Image as ImageIcon,
  Plus,
  Power,
  Search,
  Trash2,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { AdminBadge } from "../../components/admin/AdminBadge";
import { AdminConfirmDialog } from "../../components/admin/AdminConfirmDialog";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminPagination } from "../../components/admin/AdminPagination";
import { AdminTableSkeleton } from "../../components/admin/AdminTableSkeleton";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import {
  useAdminCategories,
  useAdminProductMutations,
  useAdminProducts,
} from "../../hooks/admin/useAdminCatalog";
import { useDebounce } from "../../hooks/admin/useDebounce";
import type { AdminProductPayload, Product } from "../../types/admin.types";
import type { ApiError } from "../../types/api.types";
import { formatShortDate } from "../../utils/adminPermissions";
import {
  formatCurrency,
  getPrimaryProductImage,
  getTotalVariantStock,
} from "../../utils/formatters";

interface ProductFormState {
  category: string;
  name: string;
  slug: string;
  description: string;
  base_price: string;
  is_active: boolean;
}

const EMPTY_FORM: ProductFormState = {
  category: "",
  name: "",
  slug: "",
  description: "",
  base_price: "",
  is_active: true,
};

function getErrorMessage(error: unknown, fallback: string): string {
  const apiErr = error as ApiError | undefined;
  return apiErr?.message || fallback;
}

export function ProductsPage() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("search") ?? "");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [ordering, setOrdering] = useState("-created_at");
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  const debouncedSearch = useDebounce(search, 350);

  const productsQuery = useAdminProducts({
    search: debouncedSearch || undefined,
    category: categoryFilter || undefined,
    is_active:
      statusFilter === "all" ? undefined : statusFilter === "active",
    ordering,
    page,
  });

  const categoriesQuery = useAdminCategories({ ordering: "name", page: 1 });
  const { createMutation, updateMutation, deleteMutation } =
    useAdminProductMutations();

  const categories = categoriesQuery.data?.results ?? [];
  const visibleProducts = productsQuery.data?.results ?? [];

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm({
      ...EMPTY_FORM,
      category: categories[0]?.id ?? "",
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      category: product.category,
      name: product.name,
      slug: product.slug,
      description: product.description,
      base_price: product.base_price,
      is_active: product.is_active,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const trimmedName = form.name.trim();
    const numericPrice = Number.parseFloat(form.base_price);

    if (!form.category) {
      setFormError("Debes seleccionar una categoría.");
      return;
    }
    if (!trimmedName) {
      setFormError("El nombre del producto es obligatorio.");
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      setFormError("El precio base debe ser mayor a 0.");
      return;
    }

    const payload: AdminProductPayload = {
      category: form.category,
      name: trimmedName,
      description: form.description.trim(),
      base_price: numericPrice.toFixed(2),
      is_active: form.is_active,
    };

    const trimmedSlug = form.slug.trim();
    if (trimmedSlug) {
      payload.slug = trimmedSlug;
    }

    try {
      if (editingProduct) {
        await updateMutation.mutateAsync({
          slug: editingProduct.slug,
          payload,
        });
        setFeedback({
          type: "success",
          text: `Producto "${trimmedName}" actualizado correctamente.`,
        });
      } else {
        await createMutation.mutateAsync(payload);
        setFeedback({
          type: "success",
          text: `Producto "${trimmedName}" creado correctamente.`,
        });
      }
      setModalOpen(false);
    } catch (error) {
      setFormError(
        getErrorMessage(error, "No se pudo guardar el producto."),
      );
    }
  };

  const handleToggleActive = async (product: Product) => {
    setFeedback(null);
    try {
      await updateMutation.mutateAsync({
        slug: product.slug,
        payload: { is_active: !product.is_active },
      });
      setFeedback({
        type: "success",
        text: `Producto "${product.name}" ${
          product.is_active ? "desactivado" : "activado"
        }.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: getErrorMessage(
          error,
          "No se pudo cambiar el estado del producto.",
        ),
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setFeedback(null);
    try {
      await deleteMutation.mutateAsync(deletingProduct.slug);
      setFeedback({
        type: "success",
        text: `Producto "${deletingProduct.name}" eliminado.`,
      });
      setDeletingProduct(null);
    } catch (error) {
      setFeedback({
        type: "error",
        text: getErrorMessage(
          error,
          "No se puede eliminar este producto (puede tener variantes asociadas a pedidos o movimientos de inventario). Desactívalo en su lugar.",
        ),
      });
      setDeletingProduct(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="atelier-eyebrow">Catálogo</p>
          <h2 className="mt-1 text-2xl font-light tracking-tight text-atelier-black">
            Productos
          </h2>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <Plus className="h-3.5 w-3.5" />
          Nuevo producto
        </Button>
      </div>

      {feedback ? (
        <Alert variant={feedback.type}>{feedback.text}</Alert>
      ) : null}

      {/* Barra de filtros */}
      <div className="grid grid-cols-1 gap-3 border border-atelier-border bg-atelier-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-atelier-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por nombre, descripción o SKU..."
            className="atelier-input pl-9"
            aria-label="Buscar productos"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Filtrar por categoría"
          >
            <option value="">Todas las categorías</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | "active" | "inactive");
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Filtrar por estado"
          >
            <option value="all">Todos los estados</option>
            <option value="active">Solo activos</option>
            <option value="inactive">Solo inactivos</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={ordering}
            onChange={(e) => {
              setOrdering(e.target.value);
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Ordenar productos"
          >
            <option value="-created_at">Más recientes</option>
            <option value="name">Nombre (A-Z)</option>
            <option value="base_price">Menor precio</option>
            <option value="-base_price">Mayor precio</option>
          </select>
        </div>
      </div>

      {/* Tabla de productos */}
      {productsQuery.isLoading ? (
        <AdminTableSkeleton rows={6} columns={6} />
      ) : productsQuery.isError ? (
        <Alert variant="error">
          {getErrorMessage(
            productsQuery.error,
            "No se pudieron cargar los productos.",
          )}
        </Alert>
      ) : visibleProducts.length === 0 ? (
        <div className="border border-atelier-border bg-atelier-white p-10 text-center">
          <p className="text-sm text-atelier-muted">
            No se encontraron productos con los filtros aplicados.
          </p>
        </div>
      ) : (
        <div className="border border-atelier-border bg-atelier-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-atelier-border bg-atelier-surface text-[11px] font-medium tracking-[0.12em] text-atelier-muted uppercase">
                  <th className="px-4 py-3">Producto</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Precio base</th>
                  <th className="px-4 py-3">Variantes / Stock</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-atelier-border">
                {visibleProducts.map((product) => {
                  const thumb = getPrimaryProductImage(product);
                  const totalStock = getTotalVariantStock(product);
                  return (
                    <tr
                      key={product.id}
                      className="transition-colors hover:bg-atelier-elevated"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden border border-atelier-border bg-atelier-surface">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={product.name}
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <ImageIcon className="h-4 w-4 text-atelier-muted" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-atelier-black">
                              {product.name}
                            </p>
                            <p className="truncate font-mono text-[11px] text-atelier-muted">
                              /{product.slug} · {formatShortDate(product.created_at)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-atelier-charcoal">
                        {product.category_name}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-atelier-black">
                        {formatCurrency(product.base_price)}
                      </td>
                      <td className="px-4 py-3 text-xs text-atelier-charcoal">
                        <span>{product.variants.length} var.</span>
                        <span className="mx-1.5 text-atelier-border">|</span>
                        <span
                          className={
                            totalStock === 0
                              ? "font-medium text-atelier-error-text"
                              : "text-atelier-charcoal"
                          }
                        >
                          {totalStock} uds
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <AdminBadge
                          tone={product.is_active ? "success" : "neutral"}
                        >
                          {product.is_active ? "Activo" : "Inactivo"}
                        </AdminBadge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            title="Editar producto"
                            className="flex h-8 w-8 items-center justify-center border border-atelier-border text-atelier-charcoal transition-colors hover:border-atelier-black hover:text-atelier-black"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(product)}
                            title={
                              product.is_active ? "Desactivar" : "Activar"
                            }
                            className="flex h-8 w-8 items-center justify-center border border-atelier-border text-atelier-charcoal transition-colors hover:border-atelier-black hover:text-atelier-black"
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProduct(product)}
                            title="Eliminar producto"
                            className="flex h-8 w-8 items-center justify-center border border-atelier-error-border text-atelier-error-text transition-colors hover:bg-atelier-error-bg"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 pb-4">
            <AdminPagination
              page={page}
              count={productsQuery.data?.count ?? 0}
              hasNext={Boolean(productsQuery.data?.next)}
              hasPrevious={Boolean(productsQuery.data?.previous)}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      {/* Modal Crear / Editar Producto */}
      <AdminModal
        open={modalOpen}
        title={editingProduct ? "Editar producto" : "Nuevo producto"}
        subtitle="Campos validados según ProductSerializer del backend."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? <Alert variant="error">{formError}</Alert> : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prod-name"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Nombre *
              </label>
              <input
                id="prod-name"
                type="text"
                required
                maxLength={200}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="atelier-input"
                placeholder="Ej. Abrigo de lana estructurado"
              />
            </div>

            <div>
              <label
                htmlFor="prod-category"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Categoría *
              </label>
              <select
                id="prod-category"
                required
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value })
                }
                className="atelier-input"
              >
                <option value="">Selecciona una categoría</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prod-price"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Precio base (COP) *
              </label>
              <input
                id="prod-price"
                type="number"
                required
                min="0.01"
                step="0.01"
                value={form.base_price}
                onChange={(e) =>
                  setForm({ ...form, base_price: e.target.value })
                }
                className="atelier-input"
                placeholder="250000"
              />
            </div>

            <div>
              <label
                htmlFor="prod-slug"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Slug (opcional)
              </label>
              <input
                id="prod-slug"
                type="text"
                maxLength={220}
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="atelier-input"
                placeholder="Se autogenera si se deja vacío"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="prod-desc"
              className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
            >
              Descripción
            </label>
            <textarea
              id="prod-desc"
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="atelier-input min-h-[96px]"
              placeholder="Descripción editorial de la prenda..."
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-atelier-charcoal">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) =>
                setForm({ ...form, is_active: e.target.checked })
              }
              className="h-4 w-4 accent-atelier-black"
            />
            <span>Producto activo y visible en el catálogo</span>
          </label>

          <div className="flex justify-end gap-2.5 border-t border-atelier-border pt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={createMutation.isPending || updateMutation.isPending}
              loadingText="Guardando..."
            >
              {editingProduct ? "Guardar cambios" : "Crear producto"}
            </Button>
          </div>
        </form>
      </AdminModal>

      {/* Confirmación de eliminación */}
      <AdminConfirmDialog
        open={Boolean(deletingProduct)}
        title="Eliminar producto"
        danger
        loading={deleteMutation.isPending}
        confirmLabel="Eliminar"
        onCancel={() => setDeletingProduct(null)}
        onConfirm={() => void handleConfirmDelete()}
        description={
          <p>
            ¿Seguro que deseas eliminar{" "}
            <strong className="text-atelier-black">
              {deletingProduct?.name}
            </strong>
            ? Si alguna de sus variantes tiene pedidos o movimientos de inventario,
            Django rechazará la eliminación para preservar la integridad de datos;
            en ese caso se recomienda desactivar el producto.
          </p>
        }
      />
    </div>
  );
}
