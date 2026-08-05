"use client";

import Image from "next/image";
import { useId, type ChangeEvent } from "react";

type ProfileAvatarProps = {
  fullName: string;
  photoURL: string;
  uploadProgress: number;
  disabled?: boolean;
  onUpload: (file: File) => Promise<void>;
};

function getInitials(fullName: string): string {
  const tokens = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (tokens.length === 0) {
    return "CU";
  }

  return tokens.map((token) => token[0]?.toUpperCase() ?? "").join("") || "CU";
}

export default function ProfileAvatar({ fullName, photoURL, uploadProgress, disabled, onUpload }: ProfileAvatarProps) {
  const inputId = useId();

  const onFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    await onUpload(file);
    event.currentTarget.value = "";
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#121212] p-5">
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-white/15 bg-[#1B1B1B]">
          {photoURL ? (
            <Image src={photoURL} alt="Customer profile" fill className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xl font-bold text-[#FFB07A]">{getInitials(fullName)}</div>
          )}
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">Profile Picture</p>
          <p className="mt-1 text-xs text-white/65">JPG, PNG, WEBP. Max size 5MB.</p>

          <label
            htmlFor={inputId}
            className="mt-3 inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-medium text-white transition hover:border-[#FF6B00] disabled:pointer-events-none disabled:opacity-60"
          >
            {uploadProgress > 0 ? "Uploading..." : "Change Photo"}
          </label>
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            onChange={(event) => {
              void onFileSelected(event);
            }}
            disabled={disabled || uploadProgress > 0}
            className="sr-only"
            aria-label="Upload profile photo"
          />
        </div>
      </div>

      {uploadProgress > 0 ? (
        <div className="mt-4" aria-live="polite">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FF6B00] to-[#E53935] transition-[width] duration-300"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-white/70">Uploading image: {uploadProgress}%</p>
        </div>
      ) : null}
    </div>
  );
}
