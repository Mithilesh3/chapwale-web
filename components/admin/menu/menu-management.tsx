"use client";

import { useMemo, useState } from "react";
import { useAdminAuth } from "../../../hooks/use-admin-auth";
import CategoryManager from "./category-manager";
import DeleteDialog from "./delete-dialog";
import MenuCard from "./menu-card";
import MenuFilters, {
  type MenuAvailabilityFilter,
  type MenuFeaturedFilter,
  type MenuSort,
  type MenuTypeFilter,
} from "./menu-filters";
import MenuForm from "./menu-form";
import MenuSearch from "./menu-search";
import MenuTable from "./menu-table";
import MenuViewDialog from "./menu-view-dialog";
import NotificationToast from "../../notifications/NotificationToast";
import { useMenu } from "../../../hooks/use-menu";
import { sortAdminMenuItems } from "../../../lib/admin/menu";
import { toMenuFormValues, type MenuFormValues, type MenuItem } from "../../../lib/menu";
import { getSafeErrorMessage } from "../../../lib/auth-errors";

type FormMode = "create" | "edit";

type FormState = {
  open: boolean;
  mode: FormMode;
  item: MenuItem | null;
};

function MenuSkeleton() {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4">
        <div className="h-11 w-full animate-pulse rounded-xl bg-white/10 md:max-w-sm" />
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={`menu-filter-skeleton-${index}`} className="h-10 animate-pulse rounded-xl bg-white/10" />
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4">
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={`menu-row-skeleton-${index}`} className="h-12 animate-pulse rounded-lg bg-white/10" />
          ))}
        </div>
      </div>
    </div>
  );
}

function applySearch(item: MenuItem, query: string): boolean {
  const normalized = query.trim().toLowerCase();

  if (!normalized) {
    return true;
  }

  return item.name.toLowerCase().includes(normalized) || item.category.toLowerCase().includes(normalized);
}

function applyAvailabilityFilter(item: MenuItem, filter: MenuAvailabilityFilter): boolean {
  if (filter === "Available") {
    return item.isAvailable;
  }

  if (filter === "Unavailable") {
    return !item.isAvailable;
  }

  return true;
}

function applyTypeFilter(item: MenuItem, filter: MenuTypeFilter): boolean {
  if (filter === "Veg") {
    return item.isVeg;
  }

  if (filter === "Non-Veg") {
    return !item.isVeg;
  }

  return true;
}

function applyFeaturedFilter(item: MenuItem, filter: MenuFeaturedFilter): boolean {
  if (filter === "Featured") {
    return item.isFeatured;
  }

  return true;
}

function applyCategoryFilter(item: MenuItem, filter: string): boolean {
  if (!filter) {
    return true;
  }

  return item.category === filter;
}

export default function MenuManagement() {
  const {
    items,
    categories,
    selectableCategories,
    loading,
    error,
    isConfigured,
    busyId,
    saveMenuItem,
    deleteMenuItem,
    toggleAvailability,
    toggleFeatured,
    duplicateMenuItem,
    addCategory,
    renameCategory,
    setCategoryHidden,
    deleteEmptyCategory,
    reorderCategories,
    setCategoryImage,
    uploadCategoryImage,
    uploadMenuItemImage,
    importFinalPdfMenu,
  } = useMenu();
  const { user } = useAdminAuth();

  const [searchValue, setSearchValue] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<MenuAvailabilityFilter>("All");
  const [typeFilter, setTypeFilter] = useState<MenuTypeFilter>("All");
  const [featuredFilter, setFeaturedFilter] = useState<MenuFeaturedFilter>("All");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sortMode, setSortMode] = useState<MenuSort>("Display Order");
  const [formState, setFormState] = useState<FormState>({
    open: false,
    mode: "create",
    item: null,
  });
  const [viewItem, setViewItem] = useState<MenuItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [importingFinalMenu, setImportingFinalMenu] = useState(false);

  const filteredItems = useMemo(() => {
    const matched = items.filter(
      (item) =>
        applySearch(item, searchValue) &&
        applyAvailabilityFilter(item, availabilityFilter) &&
        applyTypeFilter(item, typeFilter) &&
        applyFeaturedFilter(item, featuredFilter) &&
        applyCategoryFilter(item, categoryFilter)
    );

    return sortAdminMenuItems(matched, sortMode);
  }, [
    availabilityFilter,
    categoryFilter,
    featuredFilter,
    items,
    searchValue,
    sortMode,
    typeFilter,
  ]);

  const openCreateForm = () => {
    setFormState({
      open: true,
      mode: "create",
      item: null,
    });
    setActionError(null);
  };

  const openEditForm = (item: MenuItem) => {
    setFormState({
      open: true,
      mode: "edit",
      item,
    });
    setActionError(null);
  };

  const closeForm = () => {
    setFormState((previous) => ({
      ...previous,
      open: false,
      item: null,
    }));
  };

  const saveItem = async (payload: { values: MenuFormValues }) => {
    try {
      await saveMenuItem({
        adminUid: user?.uid ?? "",
        values: payload.values,
        editId: formState.item?.id,
        existingImage: formState.item?.image,
      });
      setActionError(null);
      setToastMessage(formState.item ? "Menu item updated successfully." : "Menu item added successfully.");
    } catch (nextError) {
      const message = getSafeErrorMessage(nextError, "Unable to save menu item.");
      setActionError(message);
      setToastMessage(message);
      throw nextError;
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      setActionError(null);
      await deleteMenuItem(deleteTarget.id, user?.uid ?? "");
      setDeleteTarget(null);
      setToastMessage("Menu item deleted successfully.");
    } catch (nextError) {
      const message = getSafeErrorMessage(nextError, "Unable to delete menu item.");
      setActionError(message);
      setToastMessage(message);
    }
  };

  const handleToggleAvailability = async (item: MenuItem, nextValue: boolean) => {
    try {
      setActionError(null);
      await toggleAvailability(item.id, nextValue, user?.uid ?? "");
      setToastMessage(nextValue ? "Item marked as in stock." : "Item marked as out of stock.");
    } catch (nextError) {
      const message = getSafeErrorMessage(nextError, "Unable to update availability.");
      setActionError(message);
      setToastMessage(message);
    }
  };

  const handleToggleFeatured = async (item: MenuItem, nextValue: boolean) => {
    try {
      setActionError(null);
      await toggleFeatured(item.id, nextValue, user?.uid ?? "");
      setToastMessage(nextValue ? "Item marked as featured." : "Item removed from featured.");
    } catch (nextError) {
      const message = getSafeErrorMessage(nextError, "Unable to update featured state.");
      setActionError(message);
      setToastMessage(message);
    }
  };

  const handleDuplicate = async (item: MenuItem) => {
    try {
      setActionError(null);
      await duplicateMenuItem(item.id, user?.uid ?? "");
      setToastMessage("Menu item duplicated successfully.");
    } catch (nextError) {
      const message = getSafeErrorMessage(nextError, "Unable to duplicate menu item.");
      setActionError(message);
      setToastMessage(message);
    }
  };

  const handleImportFinalMenu = async () => {
    try {
      setImportingFinalMenu(true);
      setActionError(null);
      await importFinalPdfMenu(user?.uid ?? "");
      setToastMessage("Final PDF menu imported with +20% pricing.");
    } catch (nextError) {
      const message = getSafeErrorMessage(nextError, "Unable to import final menu.");
      setActionError(message);
      setToastMessage(message);
    } finally {
      setImportingFinalMenu(false);
    }
  };

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">
          Menu management requires NEXT_PUBLIC_FIREBASE_* environment variables.
        </p>
      </section>
    );
  }

  if (loading) {
    return <MenuSkeleton />;
  }

  const initialFormValues = formState.item ? toMenuFormValues(formState.item) : undefined;

  return (
    <section className="space-y-4">
      {error || actionError ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
          {actionError ?? error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <MenuSearch value={searchValue} onChange={setSearchValue} />

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => void handleImportFinalMenu()}
              disabled={importingFinalMenu || busyId !== null}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-[#FFC107]/60 bg-[#FFC107]/14 px-5 text-sm font-semibold text-[#FFE7A0] transition duration-300 hover:bg-[#FFC107]/22 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {importingFinalMenu ? "Importing..." : "Import Final PDF Menu (+20%)"}
            </button>

            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110"
            >
              + Add Menu Item
            </button>
          </div>
        </div>

        <div className="mt-3">
          <MenuFilters
            availability={availabilityFilter}
            typeFilter={typeFilter}
            featured={featuredFilter}
            category={categoryFilter}
            sort={sortMode}
            categories={categories}
            onAvailabilityChange={setAvailabilityFilter}
            onTypeFilterChange={setTypeFilter}
            onFeaturedChange={setFeaturedFilter}
            onCategoryChange={setCategoryFilter}
            onSortChange={setSortMode}
          />
        </div>
      </div>

      <CategoryManager
        categories={categories}
        busyId={busyId}
        onAddCategory={addCategory}
        onRenameCategory={renameCategory}
        onToggleHidden={setCategoryHidden}
        onDeleteEmptyCategory={deleteEmptyCategory}
        onReorderCategories={reorderCategories}
        onSetCategoryImage={setCategoryImage}
        onUploadCategoryImage={uploadCategoryImage}
      />

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141414]/92 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">Live Menu</p>
            <h2 className="mt-1 text-lg font-semibold text-white sm:text-xl">Menu Management</h2>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/70 sm:text-sm">
            Showing {filteredItems.length} of {items.length}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-lg font-medium text-white/85">No menu items available.</p>
          </div>
        ) : (
          <>
            <MenuTable
              items={filteredItems}
              disabled={busyId !== null}
              onView={setViewItem}
              onEdit={openEditForm}
              onDelete={setDeleteTarget}
              onDuplicate={handleDuplicate}
              onToggleAvailability={handleToggleAvailability}
              onToggleFeatured={handleToggleFeatured}
            />
            <div className="space-y-3 p-4 lg:hidden">
              {filteredItems.map((item) => (
                <MenuCard
                  key={item.id}
                  item={item}
                  disabled={busyId !== null}
                  onView={setViewItem}
                  onEdit={openEditForm}
                  onDelete={setDeleteTarget}
                  onDuplicate={handleDuplicate}
                  onToggleAvailability={handleToggleAvailability}
                  onToggleFeatured={handleToggleFeatured}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <MenuForm
        key={`${formState.mode}-${formState.item?.id ?? "new"}-${formState.open ? "open" : "closed"}`}
        open={formState.open}
        mode={formState.mode}
        initialValues={initialFormValues}
        categories={selectableCategories}
        onClose={closeForm}
        onCreateCategory={addCategory}
        onUploadImage={uploadMenuItemImage}
        onSubmit={saveItem}
      />

      <MenuViewDialog item={viewItem} onClose={() => setViewItem(null)} />

      <DeleteDialog
        open={Boolean(deleteTarget)}
        itemName={deleteTarget?.name ?? "this item"}
        isDeleting={busyId === deleteTarget?.id}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      {toastMessage ? <NotificationToast message={toastMessage} onClose={() => setToastMessage(null)} /> : null}
    </section>
  );
}
