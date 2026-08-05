"use client";

import { useState } from "react";
import CategorySelect from "./category-select";
import ImageUploader from "./image-uploader";
import PriceInput from "./price-input";
import {
  initialMenuFormValues,
  slugify,
  validateMenuForm,
  type MenuCategory,
  type MenuFormValues,
} from "../../../lib/menu";

type MenuFormProps = {
  open: boolean;
  mode: "create" | "edit";
  initialValues?: MenuFormValues;
  initialImage?: string;
  categories: MenuCategory[];
  onClose: () => void;
  onCreateCategory: (name: string) => Promise<void>;
  onSubmit: (payload: { values: MenuFormValues; imageFile: File | null }) => Promise<void>;
};

export default function MenuForm({
  open,
  mode,
  initialValues,
  initialImage = "",
  categories,
  onClose,
  onCreateCategory,
  onSubmit,
}: MenuFormProps) {
  const [values, setValues] = useState<MenuFormValues>(initialValues ?? initialMenuFormValues);
  const [errors, setErrors] = useState<Partial<Record<keyof MenuFormValues | "image", string>>>({});
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!open) {
    return null;
  }

  const setField = <K extends keyof MenuFormValues>(field: K, value: MenuFormValues[K]) => {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));

    if (errors[field]) {
      setErrors((previous) => ({
        ...previous,
        [field]: undefined,
      }));
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validation = validateMenuForm(values);
    const imageError = !imageFile && !initialImage ? "Image is required." : undefined;
    const nextErrors = {
      ...validation,
      image: imageError,
    };

    setErrors(nextErrors);

    if (Object.keys(validation).length > 0 || imageError) {
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitError(null);
      await onSubmit({ values, imageFile });
      onClose();
    } catch (nextError) {
      setSubmitError(nextError instanceof Error ? nextError.message : "Unable to save menu item.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 z-40 bg-black/65"
        onClick={onClose}
        aria-label="Close menu form"
      />

      <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-2xl overflow-y-auto border-l border-white/10 bg-[#101010] p-5 shadow-[-24px_0_50px_rgba(0,0,0,0.48)] sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">Menu Management</p>
            <h3 className="mt-2 text-xl font-semibold text-white">
              {mode === "create" ? "Add Menu Item" : "Edit Menu Item"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white/85 transition hover:border-[#FF6B00]"
          >
            Close
          </button>
        </div>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <ImageUploader
            imageFile={imageFile}
            existingImage={initialImage}
            onFileChange={setImageFile}
            error={errors.image}
          />

          <label className="block space-y-2">
            <span className="text-sm font-medium text-white/85">Name</span>
            <input
              value={values.name}
              onChange={(event) => {
                const nextName = event.target.value;
                const currentSlugWasAuto = values.slug.trim() === "" || values.slug === slugify(values.name);
                setField("name", nextName);
                if (currentSlugWasAuto) {
                  setField("slug", slugify(nextName));
                }
              }}
              placeholder="Paneer Malai Chaap"
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
            />
            {errors.name ? <p className="text-xs text-red-300">{errors.name}</p> : null}
          </label>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-white/85">Slug</span>
            <input
              value={values.slug}
              onChange={(event) => setField("slug", slugify(event.target.value))}
              placeholder="paneer-malai-chaap"
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-white/85">Description</span>
            <textarea
              value={values.description}
              onChange={(event) => setField("description", event.target.value)}
              rows={4}
              placeholder="Smoky tandoor grilled chaap with creamy marinade."
              className="w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
            />
            {errors.description ? <p className="text-xs text-red-300">{errors.description}</p> : null}
          </label>

          <CategorySelect
            categories={categories}
            value={values.category}
            onChange={(nextValue) => setField("category", nextValue)}
            onCreateCategory={onCreateCategory}
            error={errors.category}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PriceInput
              label="Price"
              value={values.price}
              onChange={(nextValue) => setField("price", nextValue)}
              error={errors.price}
              min={1}
            />
            <PriceInput
              label="Discount Price"
              value={values.discountPrice}
              onChange={(nextValue) => setField("discountPrice", nextValue)}
              error={errors.discountPrice}
              min={0}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-sm font-medium text-white/85">Preparation Time (minutes)</span>
              <input
                type="number"
                min={1}
                value={values.preparationTime}
                onChange={(event) => setField("preparationTime", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
              />
              {errors.preparationTime ? (
                <p className="text-xs text-red-300">{errors.preparationTime}</p>
              ) : null}
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-white/85">Display Order</span>
              <input
                type="number"
                min={0}
                value={values.displayOrder}
                onChange={(event) => setField("displayOrder", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
              />
              {errors.displayOrder ? <p className="text-xs text-red-300">{errors.displayOrder}</p> : null}
            </label>
          </div>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-white/85">Ingredients (comma separated)</span>
            <input
              value={values.ingredients}
              onChange={(event) => setField("ingredients", event.target.value)}
              placeholder="Soya chaap, cream, butter, spices"
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-white/85">Tags (comma separated)</span>
            <input
              value={values.tags}
              onChange={(event) => setField("tags", event.target.value)}
              placeholder="Smoky, Creamy, Crowd Favorite"
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-white/85">Spice Level</span>
            <select
              value={values.spiceLevel}
              onChange={(event) => setField("spiceLevel", event.target.value as MenuFormValues["spiceLevel"])}
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
            >
              <option value="Mild">Mild</option>
              <option value="Medium">Medium</option>
              <option value="Hot">Hot</option>
              <option value="Extra Hot">Extra Hot</option>
            </select>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <fieldset className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85 sm:col-span-3">
              <legend className="px-1 text-xs uppercase tracking-[0.12em] text-white/55">Veg / Non-Veg</legend>
              <div className="mt-1 flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="foodType"
                    checked={values.isVeg}
                    onChange={() => setField("isVeg", true)}
                  />
                  Veg
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="foodType"
                    checked={!values.isVeg}
                    onChange={() => setField("isVeg", false)}
                  />
                  Non-Veg
                </label>
              </div>
            </fieldset>

            <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
              <input
                type="checkbox"
                checked={values.isFeatured}
                onChange={(event) => setField("isFeatured", event.target.checked)}
              />
              Featured
            </label>

            <fieldset className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85 sm:col-span-2">
              <legend className="px-1 text-xs uppercase tracking-[0.12em] text-white/55">Availability</legend>
              <div className="mt-1 flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="availability"
                    checked={values.isAvailable}
                    onChange={() => setField("isAvailable", true)}
                  />
                  In Stock
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="availability"
                    checked={!values.isAvailable}
                    onChange={() => setField("isAvailable", false)}
                  />
                  Out Of Stock
                </label>
              </div>
            </fieldset>
          </div>

          {submitError ? (
            <p className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-100">
              {submitError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Saving..." : mode === "create" ? "Add Menu Item" : "Save Changes"}
          </button>
        </form>
      </aside>
    </>
  );
}
