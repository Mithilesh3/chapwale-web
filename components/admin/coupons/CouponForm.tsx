"use client";

import { useMemo, useState } from "react";
import CouponBannerUploader from "./coupon-banner-uploader";
import {
  initialCouponFormValues,
  validateCouponForm,
  type CouponFormValues,
} from "../../../lib/coupon";
import { getSafeErrorMessage } from "../../../lib/auth-errors";

type CouponFormProps = {
  open: boolean;
  initialValues?: CouponFormValues;
  mode: "create" | "edit";
  onClose: () => void;
  onSubmit: (values: CouponFormValues, bannerFile: File | null) => Promise<void>;
};

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="text-xs text-red-300">{message}</p>;
}

function currencyInputAllowed(value: string): boolean {
  return /^\d*(\.\d{0,2})?$/.test(value);
}

export default function CouponForm({ open, initialValues, mode, onClose, onSubmit }: CouponFormProps) {
  const [values, setValues] = useState<CouponFormValues>(initialValues ?? initialCouponFormValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const showMaximumDiscount = values.discountType === "percentage";

  const modalTitle = useMemo(
    () => (mode === "create" ? "Create Coupon" : "Edit Coupon"),
    [mode]
  );

  if (!open) {
    return null;
  }

  const setField = <K extends keyof CouponFormValues>(field: K, value: CouponFormValues[K]) => {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));

    if (errors[field]) {
      setErrors((previous) => ({
        ...previous,
        [field]: "",
      }));
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validateCouponForm(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    try {
      setSubmitting(true);
      setSubmitError(null);
      await onSubmit(values, bannerFile);
      onClose();
    } catch (error) {
      setSubmitError(getSafeErrorMessage(error, "Unable to save coupon."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button type="button" onClick={onClose} aria-label="Close coupon form" className="fixed inset-0 z-40 bg-black/65" />

      <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-3xl overflow-y-auto border-l border-white/10 bg-[#101010] p-5 shadow-[-24px_0_50px_rgba(0,0,0,0.48)] sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">Coupons</p>
            <h3 className="mt-2 text-xl font-semibold text-white">{modalTitle}</h3>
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
          <CouponBannerUploader existingImage={values.bannerImage} selectedFile={bannerFile} onFileChange={setBannerFile} />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm text-white/85">Coupon Code</span>
              <input
                value={values.code}
                onChange={(event) => setField("code", event.target.value.toUpperCase())}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              />
              <FieldError message={errors.code} />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Title</span>
              <input
                value={values.title}
                onChange={(event) => setField("title", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              />
              <FieldError message={errors.title} />
            </label>

            <label className="space-y-2 md:col-span-2">
              <span className="text-sm text-white/85">Description</span>
              <textarea
                value={values.description}
                onChange={(event) => setField("description", event.target.value)}
                rows={3}
                className="w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Discount Type</span>
              <select
                value={values.discountType}
                onChange={(event) => setField("discountType", event.target.value as CouponFormValues["discountType"])}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              >
                <option value="percentage">Percentage</option>
                <option value="flat">Fixed Amount</option>
              </select>
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Discount Value</span>
              <input
                type="number"
                min={0}
                value={values.discountValue}
                onChange={(event) => setField("discountValue", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              />
              <FieldError message={errors.discountValue} />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Minimum Order Amount</span>
              <input
                value={values.minimumOrderAmount}
                onChange={(event) => {
                  if (!currencyInputAllowed(event.target.value)) {
                    return;
                  }
                  setField("minimumOrderAmount", event.target.value);
                }}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              />
            </label>

            {showMaximumDiscount ? (
              <label className="space-y-2">
                <span className="text-sm text-white/85">Maximum Discount</span>
                <input
                  value={values.maximumDiscount}
                  onChange={(event) => {
                    if (!currencyInputAllowed(event.target.value)) {
                      return;
                    }
                    setField("maximumDiscount", event.target.value);
                  }}
                  className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
                />
                <FieldError message={errors.maximumDiscount} />
              </label>
            ) : (
              <div className="space-y-2">
                <span className="text-sm text-white/50">Maximum Discount</span>
                <div className="h-11 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm leading-[44px] text-white/50">Not required for fixed amount</div>
              </div>
            )}

            <label className="space-y-2">
              <span className="text-sm text-white/85">Valid From</span>
              <input
                type="datetime-local"
                value={values.validFrom}
                onChange={(event) => setField("validFrom", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Valid Until</span>
              <input
                type="datetime-local"
                value={values.validUntil}
                onChange={(event) => setField("validUntil", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              />
              <FieldError message={errors.validUntil} />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Maximum Uses</span>
              <input
                type="number"
                min={0}
                value={values.maximumUses}
                onChange={(event) => setField("maximumUses", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              />
              <FieldError message={errors.maximumUses} />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Maximum Uses Per Customer</span>
              <input
                type="number"
                min={0}
                value={values.perCustomerLimit}
                onChange={(event) => setField("perCustomerLimit", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              />
              <FieldError message={errors.perCustomerLimit} />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Applicable Categories</span>
              <input
                value={values.applicableCategories}
                onChange={(event) => setField("applicableCategories", event.target.value)}
                placeholder="Veg Chaap, Rolls"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#FF6B00]"
              />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Applicable Products</span>
              <input
                value={values.applicableMenuItems}
                onChange={(event) => setField("applicableMenuItems", event.target.value)}
                placeholder="item-1, item-2"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#FF6B00]"
              />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Exclude Categories</span>
              <input
                value={values.excludeCategories}
                onChange={(event) => setField("excludeCategories", event.target.value)}
                placeholder="Beverages"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#FF6B00]"
              />
            </label>

            <label className="space-y-2">
              <span className="text-sm text-white/85">Exclude Products</span>
              <input
                value={values.excludeMenuItems}
                onChange={(event) => setField("excludeMenuItems", event.target.value)}
                placeholder="item-9"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#FF6B00]"
              />
            </label>

            <label className="space-y-2 md:col-span-2">
              <span className="text-sm text-white/85">Priority</span>
              <input
                type="number"
                value={values.priority}
                onChange={(event) => setField("priority", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
              />
            </label>

            <div className="md:col-span-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
                <input type="checkbox" checked={values.firstOrderOnly} onChange={(event) => setField("firstOrderOnly", event.target.checked)} />
                First Order Only
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
                <input type="checkbox" checked={values.autoApply} onChange={(event) => setField("autoApply", event.target.checked)} />
                Auto Apply
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
                <input type="checkbox" checked={values.newCustomerOnly} onChange={(event) => setField("newCustomerOnly", event.target.checked)} />
                New Customer Only
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
                <input type="checkbox" checked={values.isActive} onChange={(event) => setField("isActive", event.target.checked)} />
                Enable
              </label>
            </div>
          </div>

          {submitError ? <p className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-100">{submitError}</p> : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Saving..." : mode === "create" ? "Create Coupon" : "Save Coupon"}
          </button>
        </form>
      </aside>
    </>
  );
}
