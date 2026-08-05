"use client";

import { useEffect, useMemo } from "react";

type CouponBannerUploaderProps = {
  existingImage: string;
  selectedFile: File | null;
  onFileChange: (file: File | null) => void;
};

export default function CouponBannerUploader({
  existingImage,
  selectedFile,
  onFileChange,
}: CouponBannerUploaderProps) {
  const previewUrl = useMemo(() => {
    if (!selectedFile) {
      return existingImage;
    }

    return URL.createObjectURL(selectedFile);
  }, [existingImage, selectedFile]);

  useEffect(() => {
    if (!selectedFile || !previewUrl.startsWith("blob:")) {
      return;
    }

    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl, selectedFile]);

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-sm font-medium text-white">Banner Image</p>
      <p className="mt-1 text-xs text-white/60">Upload coupon artwork for checkout and promotions.</p>

      <div className="mt-3 overflow-hidden rounded-lg border border-white/10 bg-[#1a1a1a]">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="Coupon banner" className="h-36 w-full object-cover" />
        ) : (
          <div className="flex h-36 items-center justify-center text-xs text-white/55">No banner selected</div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <label className="inline-flex cursor-pointer items-center rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition hover:border-[#FF6B00] sm:text-sm">
          Choose Banner
          <input
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Choose coupon banner image"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              onFileChange(file);
            }}
          />
        </label>

        {selectedFile || existingImage ? (
          <button
            type="button"
            onClick={() => onFileChange(null)}
            className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition hover:border-red-300 hover:text-red-200 sm:text-sm"
          >
            Remove
          </button>
        ) : null}
      </div>
    </div>
  );
}
