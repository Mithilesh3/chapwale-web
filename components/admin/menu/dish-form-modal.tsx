"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import {
  dishToForm,
  emptyDishForm,
  validateDishForm,
  type AdminCategory,
  type AdminDish,
  type DishFormErrors,
  type DishFormValues,
} from "../../../lib/admin/menu-items";
import { isUploadedImage } from "../../../lib/admin/image-upload";

type DishFormModalProps = {
  open: boolean;
  dish: AdminDish | null;
  categories: AdminCategory[];
  defaultCategoryId: string;
  previewImage: (values: DishFormValues) => string;
  onUpload: (file: File) => Promise<string>;
  onSave: (values: DishFormValues) => Promise<void>;
  onClose: () => void;
};

const inputClass =
  "h-12 w-full rounded-xl border border-white/15 bg-[#0f0f0f] px-3.5 text-base text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00] sm:h-11 sm:text-sm";
const labelClass = "text-xs font-semibold uppercase tracking-[0.12em] text-white/55";

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-xs text-red-300">{message}</p> : null;
}

function SegmentButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`h-11 flex-1 rounded-xl border text-sm font-semibold transition ${
        active ? "border-[#FF6B00] bg-[#FF6B00]/20 text-white" : "border-white/15 bg-white/5 text-white/70 hover:border-white/30"
      }`}
    >
      {children}
    </button>
  );
}

export default function DishFormModal({
  open,
  dish,
  categories,
  defaultCategoryId,
  previewImage,
  onUpload,
  onSave,
  onClose,
}: DishFormModalProps) {
  const titleId = useId();
  const [values, setValues] = useState<DishFormValues>(() => (dish ? dishToForm(dish) : emptyDishForm(defaultCategoryId)));
  const [errors, setErrors] = useState<DishFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const categoryIds = useMemo(() => new Set(categories.map((category) => category.id)), [categories]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, open, saving]);

  if (!open) {
    return null;
  }

  const set = <K extends keyof DishFormValues>(field: K, value: DishFormValues[K]) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const handleUpload = async (file: File | undefined) => {
    if (!file) {
      return;
    }

    try {
      setUploading(true);
      // Resized and compressed in the browser; the type and size checks happen there too.
      const stored = await onUpload(file);
      set("image", stored);
    } catch (uploadError) {
      setErrors((previous) => ({
        ...previous,
        image: uploadError instanceof Error ? uploadError.message : "Image upload failed.",
      }));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = validateDishForm(values, categoryIds);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    try {
      setSaving(true);
      setFormError(null);
      await onSave(values);
    } catch (saveError) {
      setFormError(saveError instanceof Error && saveError.message ? saveError.message : "Unable to save this dish.");
      setSaving(false);
    }
  };

  const preview = previewImage(values);
  const hasCustomImage = isUploadedImage(values.image);

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4">
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[94vh] w-full max-w-xl flex-col rounded-t-2xl border border-white/10 bg-[#161616] shadow-[0_24px_60px_rgba(0,0,0,0.6)] sm:rounded-2xl"
      >
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-white">
            {dish ? "Edit Dish" : "Add New Dish"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-white/70 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <label className="block space-y-1.5">
            <span className={labelClass}>Dish name</span>
            <input value={values.name} onChange={(event) => set("name", event.target.value)} className={inputClass} placeholder="e.g. Malai Chaap" />
            <FieldError message={errors.name} />
          </label>

          <label className="block space-y-1.5">
            <span className={labelClass}>Category</span>
            <select value={values.categoryId} onChange={(event) => set("categoryId", event.target.value)} className={inputClass}>
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {category.isHidden ? " (hidden)" : ""}
                </option>
              ))}
            </select>
            <FieldError message={errors.categoryId} />
          </label>

          <label className="block space-y-1.5">
            <span className={labelClass}>Description</span>
            <textarea
              value={values.description}
              onChange={(event) => set("description", event.target.value)}
              rows={2}
              maxLength={500}
              className="w-full rounded-xl border border-white/15 bg-[#0f0f0f] px-3.5 py-2.5 text-base text-white outline-none placeholder:text-white/35 focus:border-[#FF6B00] sm:text-sm"
              placeholder="Optional — a short line customers will see"
            />
            <FieldError message={errors.description} />
          </label>

          <div className="space-y-1.5">
            <span className={labelClass}>Food image</span>
            <div className="flex items-center gap-3">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#0f0f0f]">
                {preview ? <Image src={preview} alt="Dish preview" fill sizes="80px" className="object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => void handleUpload(event.target.files?.[0])}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  {uploading ? "Processing…" : hasCustomImage ? "Change image" : "Upload image"}
                </button>
                {hasCustomImage ? (
                  <button
                    type="button"
                    onClick={() => set("image", "")}
                    className="ml-2 inline-flex h-11 items-center rounded-xl px-2 text-xs font-semibold text-red-200 hover:text-red-100"
                  >
                    Remove image
                  </button>
                ) : null}
                {values.image.startsWith("data:") ? (
                  <p className="text-xs text-emerald-200/90">New image ready — it is saved when you save the dish.</p>
                ) : (
                  <input
                    value={values.image}
                    onChange={(event) => set("image", event.target.value)}
                    className="h-9 w-full rounded-lg border border-white/10 bg-[#0f0f0f] px-3 text-xs text-white/70 outline-none focus:border-[#FF6B00]"
                    placeholder="or paste an https:// image link"
                  />
                )}
              </div>
            </div>
            <FieldError message={errors.image} />
          </div>

          <div className="space-y-1.5">
            <span className={labelClass}>Food type</span>
            <div className="flex gap-2">
              <SegmentButton active={values.isVeg} onClick={() => set("isVeg", true)}>
                <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-[#44C566]" aria-hidden="true" />
                Veg
              </SegmentButton>
              <SegmentButton active={!values.isVeg} onClick={() => set("isVeg", false)}>
                <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-[#E53935]" aria-hidden="true" />
                Non-Veg
              </SegmentButton>
            </div>
          </div>

          <div className="space-y-2">
            <span className={labelClass}>Price</span>
            <div className="flex gap-2">
              <SegmentButton active={!values.hasPortions} onClick={() => set("hasPortions", false)}>
                Single price
              </SegmentButton>
              <SegmentButton active={values.hasPortions} onClick={() => set("hasPortions", true)}>
                Half &amp; Full
              </SegmentButton>
            </div>

            {values.hasPortions ? (
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["firstLabel", "firstPrice"],
                    ["secondLabel", "secondPrice"],
                  ] as const
                ).map(([labelField, priceField]) => (
                  <div key={labelField} className="space-y-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                    <input
                      value={values[labelField]}
                      onChange={(event) => set(labelField, event.target.value)}
                      aria-label="Portion name"
                      className="h-9 w-full rounded-lg border border-white/10 bg-[#0f0f0f] px-2.5 text-sm font-semibold text-white outline-none focus:border-[#FF6B00]"
                    />
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm text-white/60">₹</span>
                      <input
                        value={values[priceField]}
                        onChange={(event) => set(priceField, event.target.value)}
                        inputMode="decimal"
                        aria-label={`${values[labelField] || "Portion"} price`}
                        className={inputClass}
                        placeholder="0"
                      />
                    </div>
                    <FieldError message={errors[labelField] ?? errors[priceField]} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-sm text-white/60">₹</span>
                <input
                  value={values.price}
                  onChange={(event) => set("price", event.target.value)}
                  inputMode="decimal"
                  aria-label="Price"
                  className={inputClass}
                  placeholder="0"
                />
              </div>
            )}
            <FieldError message={errors.price} />
            <p className="text-xs text-white/45">Prices are what customers pay before GST.</p>
          </div>

          <div className="space-y-1.5">
            <span className={labelClass}>Availability</span>
            <div className="flex gap-2">
              <SegmentButton active={values.isAvailable} onClick={() => set("isAvailable", true)}>
                Available
              </SegmentButton>
              <SegmentButton active={!values.isAvailable} onClick={() => set("isAvailable", false)}>
                Out of Stock
              </SegmentButton>
            </div>
          </div>

          {formError ? (
            <p className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-100" role="alert">
              {formError}
            </p>
          ) : null}
        </div>

        <footer className="grid grid-cols-2 gap-2 border-t border-white/10 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-12 rounded-xl border border-white/20 text-sm font-semibold text-white transition hover:border-white/40 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploading}
            className="h-12 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
          >
            {saving ? "Saving…" : dish ? "Save Changes" : "Add Dish"}
          </button>
        </footer>
      </form>
    </div>
  );
}
