import { Edit3, ExternalLink, Plus, Star, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AdminBadge } from "../../components/admin/AdminBadge";
import { AdminConfirmDialog } from "../../components/admin/AdminConfirmDialog";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminPagination } from "../../components/admin/AdminPagination";
import { AdminTableSkeleton } from "../../components/admin/AdminTableSkeleton";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import {
  useAdminImageMutations,
  useAdminImages,
  useAdminProducts,
} from "../../hooks/admin/useAdminCatalog";
import type { AdminImagePayload, ProductImage } from "../../types/admin.types";
import type { ApiError } from "../../types/api.types";

interface ImageFormState {
  product: string;
  variant: string;
  image_url: string;
  is_primary: boolean;
  order: string;
}

const EMPTY_FORM: ImageFormState = {
  product: "",
  variant: "",
  image_url: "",
  is_primary: false,
  order: "0",
};

function getErrorMessage(error: unknown, fallback: string): string {
  const apiErr = error as ApiError | undefined;
  return apiErr?.message || fallback;
}

export function ImagesPage() {
  const [productFilter, setProductFilter] = useState("");
  const [primaryOnly, setPrimaryOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingImage, setEditingImage] = useState<ProductImage | null>(null);
  const [form, setForm] = useState<ImageFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingImage, setDeletingImage] = useState<ProductImage | null>(null);

  const imagesQuery = useAdminImages({
    product: productFilter || undefined,
    is_primary: primaryOnly ? true : undefined,
    ordering: "order",
    page,
  });

  const productsQuery = useAdminProducts({ ordering: "name", page: 1 });
  const { createMutation, updateMutation, deleteMutation } =
    useAdminImageMutations();

  const products = productsQuery.data?.results ?? [];
  const productById = new Map(products.map((p) => [p.id, p]));
  const images = imagesQuery.data?.results ?? [];

  const selectedProductObj = productById.get(form.product);
  const availableVariants = selectedProductObj?.variants ?? [];

  const openCreateModal = () => {
    setEditingImage(null);
    setForm({
      ...EMPTY_FORM,
      product: productFilter || products[0]?.id || "",
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (img: ProductImage) => {
    setEditingImage(img);
    setForm({
      product: img.product,
      variant: img.variant ?? "",
      image_url: img.image_url,
      is_primary: img.is_primary,
      order: String(img.order),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const url = form.image_url.trim();
    const orderNum = Number.parseInt(form.order, 10);

    if (!form.product) {
      setFormError("Debes seleccionar un producto.");
      return;
    }
    if (!url.startsWith("https://") && !url.startsWith("http://")) {
      setFormError("La URL de imagen debe comenzar con http:// o https://.");
      return;
    }
    if (Number.isNaN(orderNum) || orderNum < 0) {
      setFormError("El orden debe ser un entero mayor o igual a 0.");
      return;
    }

    const payload: AdminImagePayload = {
      product: form.product,
      variant: form.variant || null,
      image_url: url,
      is_primary: form.is_primary,
      order: orderNum,
    };

    try {
      if (editingImage) {
        await updateMutation.mutateAsync({ id: editingImage.id, payload });
        setFeedback({
          type: "success",
          text: "Imagen actualizada correctamente.",
        });
      } else {
        await createMutation.mutateAsync(payload);
        setFeedback({
          type: "success",
          text: "Imagen asociada correctamente al producto.",
        });
      }
      setModalOpen(false);
    } catch (error) {
      setFormError(getErrorMessage(error, "No se pudo guardar la imagen."));
    }
  };

  const handleSetPrimary = async (img: ProductImage) => {
    setFeedback(null);
    try {
      await updateMutation.mutateAsync({
        id: img.id,
        payload: { is_primary: true },
      });
      setFeedback({
        type: "success",
        text: "Imagen marcada como principal del producto.",
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: getErrorMessage(
          error,
          "No se pudo marcar la imagen como principal.",
        ),
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingImage) return;
    setFeedback(null);
    try {
      await deleteMutation.mutateAsync(deletingImage.id);
      setFeedback({
        type: "success",
        text: "Imagen eliminada del catálogo.",
      });
      setDeletingImage(null);
    } catch (error) {
      setFeedback({
        type: "error",
        text: getErrorMessage(error, "No se pudo eliminar la imagen."),
      });
      setDeletingImage(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="atelier-eyebrow">Catálogo</p>
          <h2 className="mt-1 text-2xl font-light tracking-tight text-atelier-black">
            Imágenes de productos
          </h2>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <Plus className="h-3.5 w-3.5" />
          Asociar imagen
        </Button>
      </div>

      {feedback ? (
        <Alert variant={feedback.type}>{feedback.text}</Alert>
      ) : null}

      <div className="flex flex-col gap-3 border border-atelier-border bg-atelier-white p-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <select
            value={productFilter}
            onChange={(e) => {
              setProductFilter(e.target.value);
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Filtrar imágenes por producto"
          >
            <option value="">Todos los productos</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase">
          <input
            type="checkbox"
            checked={primaryOnly}
            onChange={(e) => {
              setPrimaryOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 accent-atelier-black"
          />
          <span>Solo principales</span>
        </label>
      </div>

      {imagesQuery.isLoading ? (
        <AdminTableSkeleton rows={5} columns={4} />
      ) : imagesQuery.isError ? (
        <Alert variant="error">
          {getErrorMessage(
            imagesQuery.error,
            "No se pudieron cargar las imágenes.",
          )}
        </Alert>
      ) : images.length === 0 ? (
        <div className="border border-atelier-border bg-atelier-white p-10 text-center text-sm text-atelier-muted">
          No hay imágenes registradas con estos filtros.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {images.map((img) => {
              const prod = productById.get(img.product);
              return (
                <article
                  key={img.id}
                  className="flex flex-col border border-atelier-border bg-atelier-white transition-colors hover:border-atelier-black/30"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden border-b border-atelier-border bg-atelier-surface">
                    <img
                      src={img.image_url}
                      alt={prod ? `Imagen de ${prod.name}` : "Imagen de producto"}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    {img.is_primary ? (
                      <div className="absolute top-2.5 left-2.5">
                        <AdminBadge tone="info">Principal</AdminBadge>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col p-3.5">
                    <p className="truncate text-xs font-medium text-atelier-black">
                      {prod?.name ?? img.product}
                    </p>
                    <p className="mt-0.5 text-[11px] text-atelier-muted">
                      Orden: {img.order}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-atelier-border pt-3">
                      <a
                        href={img.image_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-atelier-muted hover:text-atelier-black"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Ver URL
                      </a>
                      <div className="flex items-center gap-1">
                        {!img.is_primary ? (
                          <button
                            type="button"
                            onClick={() => void handleSetPrimary(img)}
                            title="Marcar como principal"
                            className="flex h-7 w-7 items-center justify-center border border-atelier-border text-atelier-charcoal hover:border-atelier-black hover:text-atelier-black"
                          >
                            <Star className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => openEditModal(img)}
                          title="Editar imagen"
                          className="flex h-7 w-7 items-center justify-center border border-atelier-border text-atelier-charcoal hover:border-atelier-black hover:text-atelier-black"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingImage(img)}
                          title="Eliminar imagen"
                          className="flex h-7 w-7 items-center justify-center border border-atelier-error-border text-atelier-error-text hover:bg-atelier-error-bg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="border border-atelier-border bg-atelier-white px-4 pb-4">
            <AdminPagination
              page={page}
              count={imagesQuery.data?.count ?? 0}
              hasNext={Boolean(imagesQuery.data?.next)}
              hasPrevious={Boolean(imagesQuery.data?.previous)}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      <AdminModal
        open={modalOpen}
        title={editingImage ? "Editar imagen" : "Asociar nueva imagen"}
        subtitle="El backend almacena URLs HTTP/HTTPS válidas (ProductImageSerializer)."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? <Alert variant="error">{formError}</Alert> : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="img-product"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Producto *
              </label>
              <select
                id="img-product"
                required
                value={form.product}
                onChange={(e) =>
                  setForm({ ...form, product: e.target.value, variant: "" })
                }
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
                htmlFor="img-variant"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Variante (opcional)
              </label>
              <select
                id="img-variant"
                value={form.variant}
                onChange={(e) => setForm({ ...form, variant: e.target.value })}
                className="atelier-input"
                disabled={availableVariants.length === 0}
              >
                <option value="">General del producto</option>
                {availableVariants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.sku} ({variant.size} · {variant.color})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="img-url"
              className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
            >
              URL de imagen (HTTP/HTTPS) *
            </label>
            <input
              id="img-url"
              type="url"
              required
              maxLength={500}
              value={form.image_url}
              onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              className="atelier-input"
              placeholder="https://..."
            />
          </div>

          {form.image_url.startsWith("http") ? (
            <div className="flex items-center gap-4 border border-atelier-border bg-atelier-surface p-3">
              <img
                src={form.image_url}
                alt="Vista previa"
                className="h-20 w-16 border border-atelier-border object-cover"
              />
              <p className="text-xs text-atelier-muted">
                Vista previa de la imagen ingresada. Verifica que cargue
                correctamente antes de guardar.
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="img-order"
                className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
              >
                Orden
              </label>
              <input
                id="img-order"
                type="number"
                min="0"
                step="1"
                value={form.order}
                onChange={(e) => setForm({ ...form, order: e.target.value })}
                className="atelier-input"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-atelier-charcoal">
                <input
                  type="checkbox"
                  checked={form.is_primary}
                  onChange={(e) =>
                    setForm({ ...form, is_primary: e.target.checked })
                  }
                  className="h-4 w-4 accent-atelier-black"
                />
                <span>Imagen principal del producto</span>
              </label>
            </div>
          </div>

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
              {editingImage ? "Guardar cambios" : "Asociar imagen"}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deletingImage)}
        title="Eliminar imagen"
        danger
        loading={deleteMutation.isPending}
        confirmLabel="Eliminar"
        onCancel={() => setDeletingImage(null)}
        onConfirm={() => void handleConfirmDelete()}
        description={
          <p>
            ¿Seguro que deseas eliminar esta imagen del catálogo? Esta acción
            no se puede deshacer.
          </p>
        }
      />
    </div>
  );
}
