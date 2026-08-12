"use client";

import { useState } from "react";
import { type MenuCategory } from "../../../lib/menu";
import { getSafeErrorMessage } from "../../../lib/auth-errors";

type CategoryManagerProps = {
  categories: MenuCategory[];
  busyId: string | null;
  onAddCategory: (name: string) => Promise<void>;
  onRenameCategory: (categoryId: string, nextName: string) => Promise<void>;
  onToggleHidden: (categoryId: string, isHidden: boolean) => Promise<void>;
  onDeleteEmptyCategory: (categoryId: string) => Promise<void>;
  onReorderCategories: (draggedId: string, targetId: string) => Promise<void>;
  onSetCategoryImage: (categoryId: string, image: string) => Promise<void>;
  onUploadCategoryImage: (categoryId: string, file: File) => Promise<void>;
};

export default function CategoryManager({
  categories,
  busyId,
  onAddCategory,
  onRenameCategory,
  onToggleHidden,
  onDeleteEmptyCategory,
  onReorderCategories,
  onSetCategoryImage,
  onUploadCategoryImage,
}: CategoryManagerProps) {
  const [newCategoryName, setNewCategoryName] = useState("");
  const [renameDraftById, setRenameDraftById] = useState<Record<string, string>>({});
  const [imageDraftById, setImageDraftById] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const addCategory = async () => {
    try {
      setError(null);
      await onAddCategory(newCategoryName);
      setNewCategoryName("");
    } catch (nextError) {
      setError(getSafeErrorMessage(nextError, "Unable to add category."));
    }
  };

  const saveRename = async (category: MenuCategory) => {
    const draft = (renameDraftById[category.id] ?? category.name).trim();

    if (!draft || draft === category.name) {
      return;
    }

    try {
      setError(null);
      await onRenameCategory(category.id, draft);
    } catch (nextError) {
      setError(getSafeErrorMessage(nextError, "Unable to rename category."));
    }
  };

  const toggleHidden = async (category: MenuCategory) => {
    try {
      setError(null);
      await onToggleHidden(category.id, !category.isHidden);
    } catch (nextError) {
      setError(getSafeErrorMessage(nextError, "Unable to update category visibility."));
    }
  };

  const deleteCategory = async (category: MenuCategory) => {
    try {
      setError(null);
      await onDeleteEmptyCategory(category.id);
    } catch (nextError) {
      setError(getSafeErrorMessage(nextError, "Unable to delete category."));
    }
  };

  const moveCategory = async (currentIndex: number, direction: -1 | 1) => {
    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= categories.length) {
      return;
    }

    const source = categories[currentIndex];
    const target = categories[nextIndex];

    try {
      setError(null);
      await onReorderCategories(source.id, target.id);
    } catch (nextError) {
      setError(getSafeErrorMessage(nextError, "Unable to reorder categories."));
    }
  };

  const saveImage = async (category: MenuCategory) => {
    const draft = (imageDraftById[category.id] ?? category.image).trim();
    if (draft === category.image) {
      return;
    }

    try {
      setError(null);
      await onSetCategoryImage(category.id, draft);
    } catch (nextError) {
      setError(getSafeErrorMessage(nextError, "Unable to save category image."));
    }
  };

  const uploadImage = async (category: MenuCategory, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setError(null);
      await onUploadCategoryImage(category.id, file);
      setImageDraftById((previous) => ({
        ...previous,
        [category.id]: "",
      }));
    } catch (nextError) {
      setError(getSafeErrorMessage(nextError, "Unable to upload category image."));
    } finally {
      event.target.value = "";
    }
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.35)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-white/50">Categories</p>
          <h3 className="mt-1 text-lg font-semibold text-white">Category Management</h3>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          value={newCategoryName}
          onChange={(event) => setNewCategoryName(event.target.value)}
          placeholder="Add category"
          className="h-10 flex-1 rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
        />
        <button
          type="button"
          onClick={() => void addCategory()}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 px-3 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
        >
          Add Category
        </button>
      </div>

      {error ? (
        <p className="mt-3 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-100">{error}</p>
      ) : null}

      <div className="mt-4 space-y-2">
        {categories.map((category, index) => {
          const isBusy =
            busyId === `category-rename-${category.id}` ||
            busyId === `category-hide-${category.id}` ||
            busyId === `category-delete-${category.id}`;
          const canDelete = !category.id.startsWith("default-");

          return (
            <div
              key={category.id}
              className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 lg:grid-cols-[1fr_1fr_auto_auto_auto_auto_auto_auto] lg:items-center"
            >
              <input
                value={renameDraftById[category.id] ?? category.name}
                onChange={(event) =>
                  setRenameDraftById((previous) => ({
                    ...previous,
                    [category.id]: event.target.value,
                  }))
                }
                className="h-10 rounded-lg border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
              />

              <input
                value={imageDraftById[category.id] ?? category.image}
                onChange={(event) =>
                  setImageDraftById((previous) => ({
                    ...previous,
                    [category.id]: event.target.value,
                  }))
                }
                placeholder="https://..."
                className="h-10 rounded-lg border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
              />

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={isBusy || index === 0}
                  onClick={() => void moveCategory(index, -1)}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-white/20 px-2.5 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
                >
                  Up
                </button>
                <button
                  type="button"
                  disabled={isBusy || index === categories.length - 1}
                  onClick={() => void moveCategory(index, 1)}
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-white/20 px-2.5 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
                >
                  Down
                </button>
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void saveRename(category)}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
              >
                Rename
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void saveImage(category)}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
              >
                Save Image
              </button>

              <label className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]">
                Upload
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => void uploadImage(category, event)}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void toggleHidden(category)}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
              >
                {category.isHidden ? "Show" : "Hide"}
              </button>

              <button
                type="button"
                disabled={isBusy || !canDelete}
                onClick={() => void deleteCategory(category)}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-red-400/60 bg-red-500/20 px-3 text-xs font-semibold text-red-100 transition hover:bg-red-500/30 disabled:opacity-60"
              >
                Delete Empty
              </button>
            </div>
          );
        })}
      </div>
    </section>
  )
}
