import { Edit3, Plus, Power, Search, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AdminBadge } from "../../components/admin/AdminBadge";
import { AdminConfirmDialog } from "../../components/admin/AdminConfirmDialog";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminPagination } from "../../components/admin/AdminPagination";
import { AdminTableSkeleton } from "../../components/admin/AdminTableSkeleton";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import {
  useAdminProducts,
  useAdminVariantMutations,
  useAdminVariants,
} from "../../hooks/admin/useAdminCatalog";
import { useDebounce } from "../../hooks/admin/useDebounce";
import {
  VARIANT_SIZES,
  type AdminVariantCreatePayload,
  type AdminVariantUpdatePayload,
  type ProductVariant,
  type VariantSize,
} from "../../types/admin.types";
import type { ApiError } from "../../types/api.types";
import { formatCurrency } from "../../utils/formatters";

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

interface VariantFormState {
  product: string;
  sku: string;
  size: VariantSize;
  color: string;
  color_hex: string;
  price: string;
  stock: string;
  is_active: boolean;
}

const EMPTY_FORM: VariantFormState = {
  product: "",
  sku: "",
  size: "M",
  color: "",
  color_hex: "#111111",
  price: "",
  stock: "0",
  is_active: true,
};

function getErrorMessage(error: unknown, fallback: string): string {
  const apiErr = error as ApiError | undefined;
  return apiErr?.message || fallback;
}

export function VariantsPage() {
  const [search, setSearch] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [sizeFilter, setSizeFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "true" | "false">("all");
  const [ordering, setOrdering] = useState("stock");
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(
    null,
  );
  const [form, setForm] = useState<VariantFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingVariant, setDeletingVariant] = useState<ProductVariant | null>(
    null,
  );

  const debouncedSearch = useDebounce(search, 350);

  const variantsQuery = useAdminVariants({
    search: debouncedSearch || undefined,
    product: productFilter || undefined,
    size: sizeFilter || undefined,
    is_active:
      activeFilter === "all" ? undefined : activeFilter === "true",
    ordering,
    page,
  });

  const productsQuery = useAdminProducts({ ordering: "name", page: 1 });
  const { createMutation, updateMutation, deleteMutation } =
    useAdminVariantMutations();

  const products = productsQuery.data?.results ?? [];
  const productNameById = new Map(products.map((p) => [p.id, p.name]));
  const variants = variantsQuery.data?.results ?? [];

  const openCreateModal = () => {
    setEditingVariant(null);
    setForm({
      ...EMPTY_FORM,
      product: productFilter || products[0]?.id || "",
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (variant: ProductVariant) => {
    setEditingVariant(variant);
    setForm({
      product: variant.product,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      color_hex: variant.color_hex || "",
      price: variant.price,
      stock: String(variant.stock),
      is_active: variant.is_active,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const sku = form.sku.trim();
    const color = form.color.trim();
    const hex = form.color_hex.trim();
    const priceNum = Number.parseFloat(form.price);
    const stockNum = Number.parseInt(form.stock, 10);

    if (!form.product) {
      setFormError("Debes seleccionar un producto.");
      return;
    }
    if (!sku) {
      setFormError("El SKU es obligatorio.");
      return;
    }
    if (!color) {
      setFormError("El color es obligatorio.");
      return;
    }
    if (hex && !HEX_COLOR_RE.test(hex)) {
      setFormError("El código hex debe tener formato #RRGGBB (ej. #111111).");
      return;
    }
    if (Number.isNaN(priceNum) || priceNum <= 0) {
      setFormError("El precio debe ser mayor a 0.");
      return;
    }

    try {
      if (editingVariant) {
        // Nunca modificamos stock directamente al editar: se gestiona en Inventario.
        const payload: AdminVariantUpdatePayload = {
          product: form.product,
          sku,
          size: form.size,
          color,
          color_hex: hex,
          price: priceNum.toFixed(2),
          is_active: form.is_active,
        };
        await updateMutation.mutateAsync({ id: editingVariant.id, payload });
        setFeedback({
          type: "success",
          text: `Variante "${sku}" actualizada correctamente.`,
        });
      } else {
        if (Number.isNaN(stockNum) || stockNum < 0) {
          setFormError("El stock inicial no puede ser negativo.");
          return;
        }
        const payload: AdminVariantCreatePayload = {
          product: form.product,
          sku,
          size: form.size,
          color,
          color_hex: hex,
          price: priceNum.toFixed(2),
          stock: stockNum,
          is_active: form.is_active,
        };
        await createMutation.mutateAsync(payload);
        setFeedback({
          type: "success",
          text: `Variante "${sku}" creada correctamente.`,
        });
      }
      setModalOpen(false);
    } catch (error) {
      setFormError(
        getErrorMessage(error, "No se pudo guardar la variante."),
      );
    }
  };

  const handleToggleActive = async (variant: ProductVariant) => {
    setFeedback(null);
    try {
      await updateMutation.mutateAsync({
        id: variant.id,
        payload: { is_active: !variant.is_active },
      });
      setFeedback({
        type: "success",
        text: `Variante "${variant.sku}" ${
          variant.is_active ? "desactivada" : "activada"
        }.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: getErrorMessage(
          error,
          "No se pudo cambiar el estado de la variante.",
        ),
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingVariant) return;
    setFeedback(null);
    try {
      await deleteMutation.mutateAsync(deletingVariant.id);
      setFeedback({
        type: "success",
        text: `Variante "${deletingVariant.sku}" eliminada.`,
      });
      setDeletingVariant(null);
    } catch (error) {
      setFeedback({
        type: "error",
        text: getErrorMessage(
          error,
          "No se puede eliminar esta variante porque tiene pedidos o movimientos de inventario asociados.",
        ),
      });
      setDeletingVariant(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="atelier-eyebrow">Catálogo</p>
          <h2 className="mt-1 text-2xl font-light tracking-tight text-atelier-black">
            Variantes de producto
          </h2>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <Plus className="h-3.5 w-3.5" />
          Nueva variante
        </Button>
      </div>

      {feedback ? (
        <Alert variant={feedback.type}>{feedback.text}</Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-3 border border-atelier-border bg-atelier-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-4">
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
            placeholder="Buscar por SKU, color o producto..."
            className="atelier-input pl-9"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={productFilter}
            onChange={(e) => {
              setProductFilter(e.target.value);
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Filtrar por producto"
          >
            <option value="">Todos los productos</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={sizeFilter}
            onChange={(e) => {
              setSizeFilter(e.target.value);
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Filtrar por talla"
          >
            <option value="">Todas las tallas</option>
            {VARIANT_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-1">
          <select
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value as "all" | "true" | "false");
              setPage(1);
            }}
            className="atelier-input px-2"
            aria-label="Filtrar por estado"
          >
            <option value="all">Todas</option>
            <option value="true">Activas</option>
            <option value="false">Inactivas</option>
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
            aria-label="Ordenar variantes"
          >
            <option value="stock">Menor stock</option>
            <option value="-stock">Mayor stock</option>
            <option value="price">Menor precio</option>
            <option value="-created_at">Más recientes</option>
          </select>
        </div>
      </div>

      {variantsQuery.isLoading ? (
        <AdminTableSkeleton rows={6} columns={7} />
      ) : variantsQuery.isError ? (
        <Alert variant="error">
          {getErrorMessage(
            variantsQuery.error,
            "No se pudieron cargar las variantes.",
          )}
        </Alert>
      ) : variants.length === 0 ? (
        <div className="border border-atelier-border bg-atelier-white p-10 text-center text-sm text-atelier-muted">
          No se encontraron variantes con los filtros actuales.
        </div>
      ) : (
        <div className="border border-atelier-border bg-atelier-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-atelier-border bg-atelier-surface text-[11px] font-medium tracking-[0.12em] text-atelier-muted uppercase">
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Producto</th>
                  <th className="px-4 py-3">Talla / Color</th>
                  <th className="px-4 py-3">Precio</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-atelier-border">
                {variants.map((variant) => (
                  <tr
                    key={variant.id}
                    className="transition-colors hover:bg-atelier-elevated"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium text-atelier-black">
                      {variant.sku}
                    </td>
                    <td className="px-4 py-3 text-xs text-atelier-charcoal">
                      {productNameById.get(variant.product) ?? variant.product}
                    </td>
                    <td className="px-4 py-3 text-xs text-atelier-charcoal">
                      <span className="inline-flex items-center gap-2">
                        <span className="font-medium">{variant.size}</span>
                        <span>·</span>
                        {variant.color_hex ? (
                          <span
                            className="inline-block h-3 w-3 border border-atelier-border"
                            style={{ backgroundColor: variant.color_hex }}
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{variant.color}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-atelier-black">
                      {formatCurrency(variant.price)}
                    </td>
                    <td className="px-4 py-3">
                      <AdminBadge
                        tone={
                          variant.stock === 0
                            ? "error"
                            : variant.stock <= 5
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {variant.stock} uds
                      </AdminBadge>
                    </td>
                    <td className="px-4 py-3">
                      <AdminBadge
                        tone={variant.is_active ? "success" : "neutral"}
                      >
                        {variant.is_active ? "Activa" : "Inactiva"}
                      </AdminBadge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(variant)}
                          title="Editar variante"
                          className="flex h-8 w-8 items-center justify-center border border-atelier-border text-atelier-charcoal transition-colors hover:border-atelier-black hover:text-atelier-black"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(variant)}
                          title={variant.is_active ? "Desactivar" : "Activar"}
                          className="flex h-8 w-8 items-center justify-center border border-atelier-border text-atelier-charcoal transition-colors hover:border-atelier-black hover:text-atelier-black"
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingVariant(variant)}
                          title="Eliminar variante"
                          className="flex h-8 w-8 items-center justify-center border border-atelier-error-border text-atelier-error-text transition-colors hover:bg-atelier-error-bg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 pb-4">
            <AdminPagination
              page={page}
              count={variantsQuery.data?.count ?? 0}
              hasNext={Boolean(variantsQuery.data?.next)}
              hasPrevious={Boolean(variantsQuery.data?.previous)}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      <AdminModal
        open={modalOpen}
        title={editingVariant ? "Editar variante" : "Nueva variante"}
        subtitle="Restricción única por producto + talla + color."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? <Alert variant="error">{formError}</Alert> : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="var-product"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Producto *
              </label>
              <select
                id="var-product"
                required
                value={form.product}
                onChange={(e) => setForm({ ...form, product: e.target.value })}
                className="atelier-input"
              >
                <option value="">Selecciona un producto</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="var-sku"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                SKU *
              </label>
              <input
                id="var-sku"
                type="text"
                required
                maxLength={64}
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="atelier-input font-mono"
                placeholder="Ej. ATL-ABR-M-NEG"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="var-size"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Talla *
              </label>
              <select
                id="var-size"
                value={form.size}
                onChange={(e) =>
                  setForm({ ...form, size: e.target.value as VariantSize })
                }
                className="atelier-input"
              >
                {VARIANT_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="var-color"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Color *
              </label>
              <input
                id="var-color"
                type="text"
                required
                maxLength={50}
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                className="atelier-input"
                placeholder="Ej. Negro"
              />
            </div>

            <div>
              <label
                htmlFor="var-hex"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Código Hex
              </label>
              <div className="flex gap-2">
                <input
                  id="var-hex"
                  type="text"
                  maxLength={7}
                  value={form.color_hex}
                  onChange={(e) =>
                    setForm({ ...form, color_hex: e.target.value })
                  }
                  className="atelier-input font-mono"
                  placeholder="#111111"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="var-price"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Precio (COP) *
              </label>
              <input
                id="var-price"
                type="number"
                required
                min="0.01"
                step="0.01"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="atelier-input"
              />
            </div>

            <div>
              <label
                htmlFor="var-stock"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                {editingVariant ? "Stock actual (solo lectura)" : "Stock inicial *"}
              </label>
              <input
                id="var-stock"
                type="number"
                min="0"
                step="1"
                disabled={Boolean(editingVariant)}
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                className="atelier-input"
              />
              {editingVariant ? (
                <p className="mt-1 text-[11px] text-atelier-muted">
                  Para ajustar existencias con auditoría usa{" "}
                  <Link
                    to="/admin/inventory"
                    className="underline hover:text-atelier-black"
                  >
                    Inventario
                  </Link>
                  .
                </p>
              ) : null}
            </div>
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
            <span>Variante activa</span>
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
              {editingVariant ? "Guardar cambios" : "Crear variante"}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deletingVariant)}
        title="Eliminar variante"
        danger
        loading={deleteMutation.isPending}
        confirmLabel="Eliminar"
        onCancel={() => setDeletingVariant(null)}
        onConfirm={() => void handleConfirmDelete()}
        description={
          <p>
            ¿Seguro que deseas eliminar la variante{" "}
            <strong className="font-mono text-atelier-black">
              {deletingVariant?.sku}
            </strong>
            ? Si ya fue usada en pedidos o movimientos de inventario, el backend
            impedirá su eliminación.
          </p>
        }
      />
    </div>
  );
}
