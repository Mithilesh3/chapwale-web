"use client";

import { useEffect, useMemo } from "react";

type MediaUploaderProps = {
  label: string;
  description?: string;
  existingUrls: string[];
  selectedFiles: File[];
  multiple?: boolean;
  onFilesChange: (files: File[]) => void;
};

export default function MediaUploader({
  label,
  description,
  existingUrls,
  selectedFiles,
  multiple = false,
  onFilesChange,
}: MediaUploaderProps) {
  const previewUrls = useMemo(() => {
    if (selectedFiles.length > 0) {
      return selectedFiles.map((file) => URL.createObjectURL(file));
    }

    return existingUrls;
  }, [existingUrls, selectedFiles]);

  useEffect(() => {
    if (selectedFiles.length === 0) {
      return;
    }

    return () => {
      previewUrls.forEach((url) => {
        if (url.startsWith("blob:")) {
          URL.revokeObjectURL(url);
        }
      });
    };
  }, [previewUrls, selectedFiles]);

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-sm font-medium text-white">{label}</p>
      {description ? <p className="mt-1 text-xs text-white/60">{description}</p> : null}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {previewUrls.length > 0 ? (
          previewUrls.map((url) => (
            <div key={url} className="overflow-hidden rounded-lg border border-white/10 bg-[#1a1a1a]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={label} className="h-24 w-full object-cover" />
            </div>
          ))
        ) : (
          <div className="col-span-full flex h-24 items-center justify-center rounded-lg border border-dashed border-white/20 bg-[#1a1a1a] text-xs text-white/55">
            No media selected
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <label className="inline-flex cursor-pointer items-center rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition hover:border-[#FF6B00] sm:text-sm">
          Choose {multiple ? "Files" : "File"}
          <input
            type="file"
            accept="image/*"
            multiple={multiple}
            className="hidden"
            onChange={(event) => {
              const files = event.target.files ? Array.from(event.target.files) : [];
              onFilesChange(files);
            }}
          />
        </label>
        {selectedFiles.length > 0 ? (
          <button
            type="button"
            onClick={() => onFilesChange([])}
            className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition hover:border-red-300 hover:text-red-200 sm:text-sm"
          >
            Clear
          </button>
        ) : null}
      </div>
    </div>
  );
}
