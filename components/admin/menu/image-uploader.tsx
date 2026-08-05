"use client";

import { useEffect, useMemo } from "react";

type ImageUploaderProps = {
  imageFile: File | null;
  existingImage: string;
  onFileChange: (file: File | null) => void;
  error?: string;
};

export default function ImageUploader({
  imageFile,
  existingImage,
  onFileChange,
  error,
}: ImageUploaderProps) {
  const previewUrl = useMemo(() => {
    if (imageFile) {
      return URL.createObjectURL(imageFile);
    }

    return existingImage;
  }, [existingImage, imageFile]);

  useEffect(() => {
    if (!imageFile || !previewUrl.startsWith("blob:")) {
      return;
    }

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [imageFile, previewUrl]);

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-white/85">Image Upload</p>

      <div className="rounded-xl border border-dashed border-white/20 bg-white/[0.03] p-4">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="Menu preview"
            className="h-44 w-full rounded-lg object-cover"
          />
        ) : (
          <div className="flex h-44 items-center justify-center rounded-lg border border-white/10 bg-[#1a1a1a] text-sm text-white/55">
            No image selected
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white transition hover:border-[#FF6B00]">
            Choose Image
            <input
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="Choose menu item image"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                onFileChange(file);
              }}
            />
          </label>

          {imageFile || existingImage ? (
            <button
              type="button"
              onClick={() => onFileChange(null)}
              className="rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white transition hover:border-red-300 hover:text-red-200"
            >
              Remove
            </button>
          ) : null}
        </div>
      </div>

      {error ? <p className="text-xs text-red-300">{error}</p> : null}
    </div>
  );
}
