import { Edit3, Plus, Power, Search, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AdminBadge } from "../../components/admin/AdminBadge";
import { AdminConfirmDialog } from "../../components/admin/AdminConfirmDialog";
import { AdminModal } from "../../components/admin/AdminModal";
import { AdminPagination } from "../../components/admin/AdminPagination";
import { AdminTableSkeleton } from "../../components/admin/AdminTableSkeleton";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import {
  useAdminCategories,
  useAdminCategoryMutations,
} from "../../hooks/admin/useAdminCatalog";
import { useDebounce } from "../../hooks/admin/useDebounce";
import type { AdminCategoryPayload, Category } from "../../types/admin.types";
import type { ApiError } from "../../types/api.types";

interface CategoryFormState {
  name: string;
  slug: string;
  parent: string;
  is_active: boolean;
}

const EMPTY_FORM: CategoryFormState = {
  name: "",
  slug: "",
  parent: "",
  is_active: true,
};

function getErrorMessage(error: unknown, fallback: string): string {
  const apiErr = error as ApiError | undefined;
  return apiErr?.message || fallback;
}

export function CategoriesPage() {
  const [search, setSearch] = useState("");
  const [ordering, setOrdering] = useState("name");
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(
    null,
  );

  const debouncedSearch = useDebounce(search, 350);

  const categoriesQuery = useAdminCategories({
    search: debouncedSearch || undefined,
    ordering,
    page,
  });

  const allCategoriesQuery = useAdminCategories({ ordering: "name", page: 1 });
  const { createMutation, updateMutation, deleteMutation } =
    useAdminCategoryMutations();

  const categories = categoriesQuery.data?.results ?? [];
  const parentOptions = allCategoriesQuery.data?.results ?? [];
  const categoryNameById = new Map(
    parentOptions.map((cat) => [cat.id, cat.name]),
  );

  const openCreateModal = () => {
    setEditingCategory(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (category: Category) => {
    setEditingCategory(category);
    setForm({
      name: category.name,
      slug: category.slug,
      parent: category.parent ?? "",
      is_active: category.is_active,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFormError("El nombre de la categoría es obligatorio.");
      return;
    }

    const payload: AdminCategoryPayload = {
      name: trimmedName,
      parent: form.parent || null,
      is_active: form.is_active,
    };

    const trimmedSlug = form.slug.trim();
    if (trimmedSlug) {
      payload.slug = trimmedSlug;
    }

    try {
      if (editingCategory) {
        await updateMutation.mutateAsync({
          slug: editingCategory.slug,
          payload,
        });
        setFeedback({
          type: "success",
          text: `Categoría "${trimmedName}" actualizada correctamente.`,
        });
      } else {
        await createMutation.mutateAsync(payload);
        setFeedback({
          type: "success",
          text: `Categoría "${trimmedName}" creada correctamente.`,
        });
      }
      setModalOpen(false);
    } catch (error) {
      setFormError(
        getErrorMessage(error, "No se pudo guardar la categoría."),
      );
    }
  };

  const handleToggleActive = async (category: Category) => {
    setFeedback(null);
    try {
      await updateMutation.mutateAsync({
        slug: category.slug,
        payload: { is_active: !category.is_active },
      });
      setFeedback({
        type: "success",
        text: `Categoría "${category.name}" ${
          category.is_active ? "desactivada" : "activada"
        }.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: getErrorMessage(
          error,
          "No se pudo actualizar el estado de la categoría.",
        ),
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    setFeedback(null);
    try {
      await deleteMutation.mutateAsync(deletingCategory.slug);
      setFeedback({
        type: "success",
        text: `Categoría "${deletingCategory.name}" eliminada.`,
      });
      setDeletingCategory(null);
    } catch (error) {
      setFeedback({
        type: "error",
        text: getErrorMessage(
          error,
          "No se puede eliminar la categoría porque tiene productos asociados.",
        ),
      });
      setDeletingCategory(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="atelier-eyebrow">Catálogo</p>
          <h2 className="mt-1 text-2xl font-light tracking-tight text-atelier-black">
            Categorías
          </h2>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <Plus className="h-3.5 w-3.5" />
          Nueva categoría
        </Button>
      </div>

      {feedback ? (
        <Alert variant={feedback.type}>{feedback.text}</Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-3 border border-atelier-border bg-atelier-white p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-8">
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
            placeholder="Buscar categoría por nombre o slug..."
            className="atelier-input pl-9"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={ordering}
            onChange={(e) => {
              setOrdering(e.target.value);
              setPage(1);
            }}
            className="atelier-input"
            aria-label="Ordenar categorías"
          >
            <option value="name">Nombre (A-Z)</option>
            <option value="-name">Nombre (Z-A)</option>
            <option value="-created_at">Más recientes</option>
          </select>
        </div>
      </div>

      {categoriesQuery.isLoading ? (
        <AdminTableSkeleton rows={5} columns={5} />
      ) : categoriesQuery.isError ? (
        <Alert variant="error">
          {getErrorMessage(
            categoriesQuery.error,
            "No se pudieron cargar las categorías.",
          )}
        </Alert>
      ) : categories.length === 0 ? (
        <div className="border border-atelier-border bg-atelier-white p-10 text-center text-sm text-atelier-muted">
          No hay categorías registradas.
        </div>
      ) : (
        <div className="border border-atelier-border bg-atelier-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-atelier-border bg-atelier-surface text-[11px] font-medium tracking-[0.12em] text-atelier-muted uppercase">
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Categoría padre</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-atelier-border">
                {categories.map((category) => (
                  <tr
                    key={category.id}
                    className="transition-colors hover:bg-atelier-elevated"
                  >
                    <td className="px-4 py-3 font-medium text-atelier-black">
                      {category.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-atelier-muted">
                      {category.slug}
                    </td>
                    <td className="px-4 py-3 text-xs text-atelier-charcoal">
                      {category.parent
                        ? (categoryNameById.get(category.parent) ?? "—")
                        : "Principal"}
                    </td>
                    <td className="px-4 py-3">
                      <AdminBadge
                        tone={category.is_active ? "success" : "neutral"}
                      >
                        {category.is_active ? "Activa" : "Inactiva"}
                      </AdminBadge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(category)}
                          title="Editar categoría"
                          className="flex h-8 w-8 items-center justify-center border border-atelier-border text-atelier-charcoal transition-colors hover:border-atelier-black hover:text-atelier-black"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(category)}
                          title={category.is_active ? "Desactivar" : "Activar"}
                          className="flex h-8 w-8 items-center justify-center border border-atelier-border text-atelier-charcoal transition-colors hover:border-atelier-black hover:text-atelier-black"
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingCategory(category)}
                          title="Eliminar categoría"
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
              count={categoriesQuery.data?.count ?? 0}
              hasNext={Boolean(categoriesQuery.data?.next)}
              hasPrevious={Boolean(categoriesQuery.data?.previous)}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      <AdminModal
        open={modalOpen}
        title={editingCategory ? "Editar categoría" : "Nueva categoría"}
        subtitle="Campos validados según CategorySerializer."
        onClose={() => setModalOpen(false)}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? <Alert variant="error">{formError}</Alert> : null}

          <div>
            <label
              htmlFor="cat-name"
              className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
            >
              Nombre *
            </label>
            <input
              id="cat-name"
              type="text"
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="atelier-input"
              placeholder="Ej. Abrigos"
            />
          </div>

          <div>
            <label
              htmlFor="cat-slug"
              className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
            >
              Slug (opcional)
            </label>
            <input
              id="cat-slug"
              type="text"
              maxLength={140}
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="atelier-input"
              placeholder="Se genera automáticamente desde el nombre"
            />
          </div>

          <div>
            <label
              htmlFor="cat-parent"
              className="mb-1.5 block text-xs font-medium tracking-[0.08em] text-atelier-charcoal uppercase"
            >
              Categoría padre (opcional)
            </label>
            <select
              id="cat-parent"
              value={form.parent}
              onChange={(e) => setForm({ ...form, parent: e.target.value })}
              className="atelier-input"
            >
              <option value="">Ninguna (categoría principal)</option>
              {parentOptions
                .filter((cat) => cat.id !== editingCategory?.id)
                .map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
            </select>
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
            <span>Categoría activa</span>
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
              {editingCategory ? "Guardar cambios" : "Crear categoría"}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deletingCategory)}
        title="Eliminar categoría"
        danger
        loading={deleteMutation.isPending}
        confirmLabel="Eliminar"
        onCancel={() => setDeletingCategory(null)}
        onConfirm={() => void handleConfirmDelete()}
        description={
          <p>
            ¿Deseas eliminar la categoría{" "}
            <strong className="text-atelier-black">
              {deletingCategory?.name}
            </strong>
            ? Si tiene productos asociados, el backend protegerá la relación y no
            permitirá borrarla.
          </p>
        }
      />
    </div>
  );
}
