"use client";

import { useState } from "react";
import { type MenuCategory } from "../../../lib/menu";
import { getSafeErrorMessage } from "../../../lib/auth-errors";

type CategorySelectProps = {
  categories: MenuCategory[];
  value: string;
  onChange: (payload: { categoryId: string; categoryName: string }) => void;
  onCreateCategory: (name: string) => Promise<void>;
  error?: string;
};

export default function CategorySelect({
  categories,
  value,
  onChange,
  onCreateCategory,
  error,
}: CategorySelectProps) {
  const [newCategory, setNewCategory] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const createCategory = async () => {
    if (!newCategory.trim()) {
      setCreateError("Enter a category name.");
      return;
    }

    try {
      setCreating(true);
      setCreateError(null);
      await onCreateCategory(newCategory);
      const createdName = newCategory.trim();
      const created = categories.find((entry) => entry.name === createdName);
      onChange({
        categoryId: created?.id ?? "",
        categoryName: createdName,
      });
      setNewCategory("");
    } catch (nextError) {
      setCreateError(getSafeErrorMessage(nextError, "Unable to create category."));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-3">
      <label className="block space-y-2">
        <span className="text-sm font-medium text-white/85">Category</span>
        <select
          value={value}
          onChange={(event) => {
            const selectedId = event.target.value;
            const selected = categories.find((entry) => entry.id === selectedId);
            onChange({
              categoryId: selectedId,
              categoryName: selected?.name ?? "",
            });
          }}
          className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
        >
          <option value="">Select category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        {error ? <p className="text-xs text-red-300">{error}</p> : null}
      </label>

      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <p className="text-xs uppercase tracking-[0.08em] text-white/55">Add New Category</p>
        <div className="mt-2 flex gap-2">
          <input
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
            placeholder="Category name"
            className="h-10 flex-1 rounded-lg border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
          />
          <button
            type="button"
            disabled={creating}
            onClick={createCategory}
            className="rounded-lg border border-white/20 px-3 text-sm font-semibold text-white transition hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? "Adding..." : "Add"}
          </button>
        </div>
        {createError ? <p className="mt-2 text-xs text-red-300">{createError}</p> : null}
      </div>
    </div>
  );
}
