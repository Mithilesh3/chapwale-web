"use client";

import Image from "next/image";
import { useCallback, useMemo, useState } from "react";
import { FolderCog, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useAdminAuth } from "../../../hooks/use-admin-auth";
import { useAdminMenu } from "../../../hooks/use-admin-menu";
import { useIsClient } from "../../../hooks/use-is-client";
import { type AdminCategory, type AdminDish, type DishFormValues } from "../../../lib/admin/menu-items";
import { pickDishImage } from "../../../lib/dish-image";
import { isDishHiddenOnWebsite } from "../../../lib/menu-visibility";
import { findBundledCategoryImage, getDishImage } from "../../sections/signature-menu-page";
import ConfirmDialog from "../ConfirmDialog";
import DishFormModal from "./dish-form-modal";
import CategoryManagerModal from "./category-manager-modal";

const ALL = "all";

function formatRupees(value: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}

function sectionSlug(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function PriceText({ dish }: { dish: AdminDish }) {
  if (dish.pricing.options.length === 0) {
    return <span className="text-red-300">No price</span>;
  }

  if (dish.pricing.model === "half_full") {
    return (
      <span className="space-y-0.5">
        {dish.pricing.options.map((option) => (
          <span key={option.id} className="block whitespace-nowrap">
            <span className="text-white/55">{option.label}</span> {formatRupees(option.price)}
          </span>
        ))}
      </span>
    );
  }

  return <span className="whitespace-nowrap">{formatRupees(dish.pricing.options[0].price)}</span>;
}

function AvailabilitySwitch({
  dish,
  busy,
  onToggle,
}: {
  dish: AdminDish;
  busy: boolean;
  onToggle: (dish: AdminDish) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dish.isAvailable}
      aria-label={`${dish.name}: ${dish.isAvailable ? "Available" : "Out of Stock"}`}
      disabled={busy}
      onClick={() => onToggle(dish)}
      className={`inline-flex h-10 items-center gap-2 rounded-full border px-2 pr-3 text-xs font-semibold transition disabled:opacity-50 ${
        dish.isAvailable ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-100" : "border-red-400/50 bg-red-500/15 text-red-100"
      }`}
    >
      <span className={`relative h-6 w-10 rounded-full transition ${dish.isAvailable ? "bg-emerald-500" : "bg-white/20"}`} aria-hidden="true">
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${dish.isAvailable ? "left-[18px]" : "left-0.5"}`} />
      </span>
      {busy ? "Saving…" : dish.isAvailable ? "Available" : "Out of Stock"}
    </button>
  );
}

export default function DishManager() {
  const { user } = useAdminAuth();
  const isClient = useIsClient();
  const menu = useAdminMenu();
  const { dishes, categories, loading, error, isConfigured } = menu;
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL);
  const [search, setSearch] = useState("");
  const [editingDish, setEditingDish] = useState<AdminDish | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AdminDish | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const categoryById = useMemo(() => new Map(categories.map((category) => [category.id, category])), [categories]);

  const dishCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const dish of dishes) {
      counts[dish.categoryId] = (counts[dish.categoryId] ?? 0) + 1;
    }
    return counts;
  }, [dishes]);

  const uncategorised = useMemo(() => dishes.filter((dish) => !categoryById.has(dish.categoryId)).length, [categoryById, dishes]);

  const visibleDishes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return dishes.filter((dish) => {
      if (categoryFilter !== ALL && dish.categoryId !== categoryFilter) {
        return false;
      }
      if (!query) {
        return true;
      }
      const categoryName = categoryById.get(dish.categoryId)?.name ?? "";
      return dish.name.toLowerCase().includes(query) || categoryName.toLowerCase().includes(query);
    });
  }, [categoryById, categoryFilter, dishes, search]);

  const outOfStockCount = useMemo(() => dishes.filter((dish) => !dish.isAvailable).length, [dishes]);

  // Same picture the customer menu shows in its round category icon.
  const categoryImageFor = useCallback(
    (category: Pick<AdminCategory, "name" | "image">) =>
      pickDishImage(category.image, findBundledCategoryImage(sectionSlug(category.name), category.name) || "/images/categories/neutral.webp"),
    []
  );

  const imageFor = useCallback(
    (name: string, categoryId: string, storedImage: string) => {
      const categoryName = categoryById.get(categoryId)?.name ?? "";

      if (!name.trim() || !categoryName) {
        return pickDishImage(storedImage, "/images/categories/neutral.webp");
      }

      return pickDishImage(storedImage, getDishImage(name, sectionSlug(categoryName), categoryName));
    },
    [categoryById]
  );

  const flash = (kind: "ok" | "error", text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => setNotice((current) => (current?.text === text ? null : current)), 3500);
  };

  const errorText = (value: unknown, fallback: string) => (value instanceof Error && value.message ? value.message : fallback);

  const toggleAvailability = async (dish: AdminDish) => {
    try {
      setBusyId(dish.id);
      await menu.setDishAvailability(dish.id, !dish.isAvailable, user?.uid ?? "");
      flash("ok", `${dish.name} is now ${dish.isAvailable ? "Out of Stock" : "Available"}.`);
    } catch (toggleError) {
      flash("error", errorText(toggleError, "Could not change availability."));
    } finally {
      setBusyId(null);
    }
  };

  const openAdd = () => {
    setEditingDish(null);
    setFormOpen(true);
  };

  const openEdit = (dish: AdminDish) => {
    setEditingDish(dish);
    setFormOpen(true);
  };

  const saveDish = async (values: DishFormValues) => {
    await menu.saveDish(values, editingDish?.id ?? null, user?.uid ?? "");
    setFormOpen(false);
    flash("ok", editingDish ? `${values.name.trim()} saved.` : `${values.name.trim()} added.`);
    setEditingDish(null);
  };

  if (!isClient) {
    // Firebase only exists in the browser; render a neutral placeholder until then.
    return <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" aria-busy="true" />;
  }

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">Menu management requires NEXT_PUBLIC_FIREBASE_* environment variables.</p>
      </section>
    );
  }

  const categoryName = (dish: AdminDish) => categoryById.get(dish.categoryId)?.name ?? "No category";
  const activeCategory: AdminCategory | undefined = categoryFilter === ALL ? undefined : categoryById.get(categoryFilter);

  return (
    <section className="space-y-4">
      <header className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-white sm:text-2xl">Menu Management</h1>
            <p className="mt-1 text-sm text-white/55">
              {dishes.length} dishes in {categories.length} categories
              {outOfStockCount > 0 ? <span className="text-red-200"> · {outOfStockCount} out of stock</span> : null}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => setCategoriesOpen(true)}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
            >
              <FolderCog className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Manage </span>Categories
            </button>
            <button
              type="button"
              onClick={openAdd}
              disabled={categories.length === 0}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.25)] transition hover:brightness-110 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add New Dish
            </button>
          </div>
        </div>

        {/* Wrapping grid: every category is visible, no horizontal scrolling at any width. */}
        <div
          className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6"
          role="tablist"
          aria-label="Filter by category"
        >
          {[{ id: ALL, name: "All Items", count: dishes.length, hidden: false }, ...categories.map((category) => ({ id: category.id, name: category.name, count: dishCounts[category.id] ?? 0, hidden: category.isHidden }))].map(
            (chip) => {
              const selected = categoryFilter === chip.id;

              return (
                <button
                  key={chip.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setCategoryFilter(chip.id)}
                  className={`flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold leading-tight transition ${
                    selected
                      ? "border-transparent bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-white shadow-[0_8px_20px_rgba(255,107,0,0.25)]"
                      : "border-white/15 bg-white/5 text-white/75 hover:border-[#FF6B00]/50 hover:text-white"
                  } ${chip.hidden ? "opacity-60" : ""}`}
                >
                  <span className="min-w-0 break-words">{chip.name}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] leading-none ${
                      selected ? "bg-white/25 text-white" : "bg-white/10 text-white/80"
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            }
          )}
        </div>

        <label className="relative mt-3 block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" aria-hidden="true" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search dishes"
            aria-label="Search dishes"
            className="h-11 w-full rounded-xl border border-white/15 bg-[#0f0f0f] pl-10 pr-3 text-base text-white outline-none placeholder:text-white/35 focus:border-[#FF6B00] sm:text-sm"
          />
        </label>
      </header>

      {error ? <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">{error}</div> : null}

      {notice ? (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${notice.kind === "ok" ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-100" : "border-red-500/40 bg-red-500/10 text-red-100"}`}
        >
          {notice.text}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141414]/92">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-sm text-white/60 sm:px-5">
          <span>
            {activeCategory ? activeCategory.name : "All Items"} · showing {visibleDishes.length} of {categoryFilter === ALL ? dishes.length : dishCounts[categoryFilter] ?? 0}
          </span>
          {uncategorised > 0 && categoryFilter === ALL ? <span className="text-amber-200">{uncategorised} without a category</span> : null}
        </div>

        {loading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3].map((key) => (
              <div key={key} className="h-16 animate-pulse rounded-xl bg-white/5" />
            ))}
          </div>
        ) : visibleDishes.length === 0 ? (
          <p className="p-8 text-center text-sm text-white/60">
            {dishes.length === 0 ? "No dishes yet. Use “Add New Dish” to create one." : "No dishes match this filter."}
          </p>
        ) : (
          <>
            {/* Table only where it fits beside the admin sidebar; fixed layout keeps it within the width. */}
            <table className="hidden w-full table-fixed divide-y divide-white/10 xl:table">
              <colgroup>
                <col className="w-[72px]" />
                <col />
                <col className="w-[18%]" />
                <col className="w-[17%]" />
                <col className="w-[170px]" />
                <col className="w-[132px]" />
              </colgroup>
              <thead className="bg-white/[0.03]">
                <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-white/50">
                  <th className="px-3 py-3 font-medium">Image</th>
                  <th className="px-3 py-3 font-medium">Dish</th>
                  <th className="px-3 py-3 font-medium">Category</th>
                  <th className="px-3 py-3 font-medium">Price</th>
                  <th className="px-3 py-3 font-medium">Availability</th>
                  <th className="px-3 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-sm text-white/85">
                {visibleDishes.map((dish) => (
                  <tr key={dish.id} className="align-middle hover:bg-white/[0.03]">
                    <td className="px-3 py-2.5">
                      <div className="relative h-12 w-12 overflow-hidden rounded-lg border border-white/10 bg-[#0f0f0f]">
                        <Image src={imageFor(dish.name, dish.categoryId, dish.image)} alt={dish.name} fill sizes="48px" className="object-cover" />
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="flex items-start gap-2 break-words font-semibold text-white">
                        <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dish.isVeg ? "bg-[#44C566]" : "bg-[#E53935]"}`} aria-label={dish.isVeg ? "Veg" : "Non-Veg"} />
                        {dish.name}
                      </p>
                      {isDishHiddenOnWebsite(dish.id, dish.categoryId) ? (
                        <p className="mt-0.5 text-[11px] text-amber-200/90">Hidden on website</p>
                      ) : null}
                    </td>
                    <td className="break-words px-3 py-2.5 text-white/70">{categoryName(dish)}</td>
                    <td className="px-3 py-2.5">
                      <PriceText dish={dish} />
                    </td>
                    <td className="px-3 py-2.5">
                      <AvailabilitySwitch dish={dish} busy={busyId === dish.id} onToggle={(target) => void toggleAvailability(target)} />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(dish)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${dish.name}`}
                          onClick={() => setPendingDelete(dish)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-red-400/30 text-red-200 transition hover:bg-red-500/15"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="grid grid-cols-1 gap-px bg-white/10 sm:grid-cols-2 xl:hidden">
              {visibleDishes.map((dish) => (
                <li key={dish.id} className="flex min-w-0 gap-3 bg-[#141414] p-4">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#0f0f0f]">
                    <Image src={imageFor(dish.name, dish.categoryId, dish.image)} alt={dish.name} fill sizes="64px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <p className="flex items-center gap-2 font-semibold text-white">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dish.isVeg ? "bg-[#44C566]" : "bg-[#E53935]"}`} aria-hidden="true" />
                        <span className="truncate">{dish.name}</span>
                      </p>
                      <p className="text-xs text-white/50">
                        {categoryName(dish)}
                        {isDishHiddenOnWebsite(dish.id, dish.categoryId) ? <span className="text-amber-200/90"> · hidden on website</span> : null}
                      </p>
                      <p className="mt-1 text-sm text-white/85">
                        <PriceText dish={dish} />
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <AvailabilitySwitch dish={dish} busy={busyId === dish.id} onToggle={(target) => void toggleAvailability(target)} />
                      <button
                        type="button"
                        onClick={() => openEdit(dish)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${dish.name}`}
                        onClick={() => setPendingDelete(dish)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-red-400/30 text-red-200"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {formOpen ? (
        <DishFormModal
          key={editingDish?.id ?? "new"}
          open={formOpen}
          dish={editingDish}
          categories={categories}
          defaultCategoryId={categoryFilter === ALL ? "" : categoryFilter}
          previewImage={(values) => imageFor(values.name, values.categoryId, values.image)}
          onUpload={(file) => menu.uploadImage(file, "dish")}
          onSave={saveDish}
          onClose={() => {
            setFormOpen(false);
            setEditingDish(null);
          }}
        />
      ) : null}

      <CategoryManagerModal
        open={categoriesOpen}
        categories={categories}
        dishCounts={dishCounts}
        imageFor={categoryImageFor}
        onUpload={(file) => menu.uploadImage(file, "category")}
        onAdd={menu.addCategory}
        onSetImage={menu.setCategoryImage}
        onRename={menu.renameCategory}
        onToggleHidden={menu.setCategoryHidden}
        onDelete={menu.deleteCategory}
        onClose={() => setCategoriesOpen(false)}
      />

      <ConfirmDialog
        key={pendingDelete?.id ?? "none"}
        open={pendingDelete !== null}
        tone="danger"
        title={`Delete ${pendingDelete?.name ?? "this dish"}?`}
        message="Only this dish is removed from the menu. Its category and all other dishes stay as they are."
        confirmLabel="Delete Dish"
        busy={busyId === pendingDelete?.id}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) {
            return;
          }
          const target = pendingDelete;
          setPendingDelete(null);
          try {
            setBusyId(target.id);
            await menu.deleteDish(target.id, user?.uid ?? "");
            flash("ok", `${target.name} deleted.`);
          } catch (deleteError) {
            flash("error", errorText(deleteError, "Could not delete this dish."));
          } finally {
            setBusyId(null);
          }
        }}
      />
    </section>
  );
}
