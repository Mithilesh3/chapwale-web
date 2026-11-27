"use client";

// Admin image uploads for dishes and categories.
//
// Firebase Storage is not enabled for this project (its bucket does not exist), so images are
// resized and compressed in the browser and stored inline (as a data URL) in the dish or
// category document. Firestore documents are limited to 1 MB; images are kept far below that.

export type ImageKind = "dish" | "category";

const SETTINGS: Record<ImageKind, { maxSide: number; quality: number; maxBytes: number }> = {
  dish: { maxSide: 640, quality: 0.72, maxBytes: 180_000 },
  category: { maxSide: 320, quality: 0.75, maxBytes: 90_000 },
};

const MAX_INPUT_BYTES = 10 * 1024 * 1024;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This file could not be read as an image. Try a JPG or PNG."));
    };
    image.src = url;
  });
}

/** Resizes and compresses an image file; returns a data URL ready to store. */
export async function prepareAdminImage(file: File, kind: ImageKind): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file (JPG, PNG or WebP).");
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("Image is larger than 10 MB. Please choose a smaller photo.");
  }

  const { maxSide, quality, maxBytes } = SETTINGS[kind];
  const image = await loadImage(file);
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Image processing is not supported in this browser.");
  }

  // White background so transparent PNGs do not turn black as JPEG.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  // Prefer WebP; step quality down until it fits the size budget.
  for (const type of ["image/webp", "image/jpeg"]) {
    for (let q = quality; q >= 0.4; q -= 0.1) {
      const dataUrl = canvas.toDataURL(type, q);
      if (dataUrl.startsWith(`data:${type}`) && dataUrl.length <= maxBytes) {
        return dataUrl;
      }
    }
  }

  throw new Error("Image is too detailed to save. Please choose a simpler or smaller photo.");
}

/** True for images uploaded from the admin panel (inline data, or a hosted https URL). */
export function isUploadedImage(value: string | undefined | null): boolean {
  const image = (value ?? "").trim();
  return /^https:\/\//i.test(image) || /^data:image\/(webp|jpeg|png);base64,/i.test(image);
}
