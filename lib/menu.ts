import {
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import {
  Timestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { storage } from "./firebase";

export const DEFAULT_MENU_CATEGORIES = [
  "Veg Chaap",
  "Rolls",
  "Chinese",
  "Momos",
  "Beverages",
  "Combos",
  "Extras",
] as const;

export type MenuFilter =
  | "All"
  | "Veg"
  | "Best Seller"
  | "Available"
  | "Out of Stock";

export type SpiceLevel = "Mild" | "Medium" | "Hot" | "Extra Hot";

export type MenuItem = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  price: number;
  discountPrice: number;
  image: string;
  isVeg: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  isAvailable: boolean;
  displayOrder: number;
  preparationTime: number;
  ingredients: string[];
  spiceLevel: SpiceLevel;
  tags: string[];
  createdAt: Date | null;
  updatedAt: Date | null;
  isDeleted: boolean;
};

export type MenuCategory = {
  id: string;
  name: string;
  slug: string;
  isHidden: boolean;
  isDeleted: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type MenuFormValues = {
  name: string;
  slug: string;
  description: string;
  category: string;
  price: string;
  discountPrice: string;
  isVeg: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  displayOrder: string;
  preparationTime: string;
  ingredients: string;
  spiceLevel: SpiceLevel;
  tags: string;
};

export type MenuFormErrors = Partial<Record<keyof MenuFormValues, string>>;

export const initialMenuFormValues: MenuFormValues = {
  name: "",
  slug: "",
  description: "",
  category: "",
  price: "",
  discountPrice: "",
  isVeg: true,
  isFeatured: false,
  isAvailable: true,
  displayOrder: "0",
  preparationTime: "15",
  ingredients: "",
  spiceLevel: "Medium",
  tags: "",
};

export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function parseNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  return null;
}

function parseSpiceLevel(value: unknown): SpiceLevel {
  if (value === "Mild" || value === "Medium" || value === "Hot" || value === "Extra Hot") {
    return value;
  }

  return "Medium";
}

export function mapMenuItem(snapshot: QueryDocumentSnapshot<DocumentData>): MenuItem {
  const data = snapshot.data();
  const isFeatured =
    typeof data.isFeatured === "boolean"
      ? data.isFeatured
      : typeof data.featured === "boolean"
        ? data.featured
        : Boolean(data.isBestSeller);
  const isVeg =
    typeof data.isVeg === "boolean"
      ? data.isVeg
      : typeof data.veg === "boolean"
        ? data.veg
        : true;
  const isAvailable =
    typeof data.isAvailable === "boolean"
      ? data.isAvailable
      : typeof data.available === "boolean"
        ? data.available
        : true;

  return {
    id: snapshot.id,
    name: typeof data.name === "string" ? data.name : "",
    slug: typeof data.slug === "string" ? data.slug : snapshot.id,
    description: typeof data.description === "string" ? data.description : "",
    category: typeof data.category === "string" ? data.category : "Uncategorized",
    price: parseNumber(data.price),
    discountPrice: parseNumber(data.discountPrice),
    image: typeof data.image === "string" ? data.image : "",
    isVeg,
    isFeatured,
    isBestSeller: isFeatured,
    isAvailable,
    displayOrder: parseNumber(data.displayOrder),
    preparationTime: parseNumber(data.preparationTime, 15),
    ingredients: Array.isArray(data.ingredients)
      ? data.ingredients.filter((item: unknown): item is string => typeof item === "string")
      : [],
    spiceLevel: parseSpiceLevel(data.spiceLevel),
    tags: Array.isArray(data.tags)
      ? data.tags.filter((item: unknown): item is string => typeof item === "string")
      : [],
    createdAt: parseDate(data.createdAt),
    updatedAt: parseDate(data.updatedAt),
    isDeleted: Boolean(data.isDeleted),
  };
}

export function parseCommaSeparated(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function validateMenuForm(values: MenuFormValues): MenuFormErrors {
  const errors: MenuFormErrors = {};

  if (!values.name.trim()) {
    errors.name = "Name is required.";
  }

  if (!values.category.trim()) {
    errors.category = "Category is required.";
  }

  const price = Number(values.price);
  if (!Number.isFinite(price) || price <= 0) {
    errors.price = "Price must be greater than 0.";
  }

  const discountPrice = Number(values.discountPrice || "0");
  if (!Number.isFinite(discountPrice) || discountPrice < 0) {
    errors.discountPrice = "Discount price cannot be negative.";
  }

  if (Number.isFinite(price) && Number.isFinite(discountPrice) && discountPrice > price) {
    errors.discountPrice = "Discount price cannot be greater than regular price.";
  }

  const prepTime = Number(values.preparationTime);
  if (!Number.isFinite(prepTime) || prepTime <= 0) {
    errors.preparationTime = "Preparation time must be greater than 0.";
  }

  const order = Number(values.displayOrder);
  if (!Number.isFinite(order) || order < 0) {
    errors.displayOrder = "Display order must be 0 or more.";
  }

  return errors;
}

export function toMenuFormValues(item: MenuItem): MenuFormValues {
  return {
    name: item.name,
    slug: item.slug,
    description: item.description,
    category: item.category,
    price: String(item.price),
    discountPrice: String(item.discountPrice),
    isVeg: item.isVeg,
    isFeatured: item.isFeatured,
    isAvailable: item.isAvailable,
    displayOrder: String(item.displayOrder),
    preparationTime: String(item.preparationTime),
    ingredients: item.ingredients.join(", "),
    spiceLevel: item.spiceLevel,
    tags: item.tags.join(", "),
  };
}

export function mapMenuCategory(snapshot: QueryDocumentSnapshot<DocumentData>): MenuCategory {
  const data = snapshot.data();
  const name = typeof data.name === "string" ? data.name.trim() : "";

  return {
    id: snapshot.id,
    name,
    slug: typeof data.slug === "string" ? data.slug : slugify(name),
    isHidden: Boolean(data.isHidden),
    isDeleted: Boolean(data.isDeleted),
    createdAt: parseDate(data.createdAt),
    updatedAt: parseDate(data.updatedAt),
  };
}

export async function compressImageFile(file: File): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Unable to read the selected image."));
      img.src = objectUrl;
    });

    const maxSide = 1400;
    const ratio = Math.min(1, maxSide / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * ratio));
    const height = Math.max(1, Math.round(image.height * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Unable to process image.");
    }

    context.drawImage(image, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (nextBlob) => {
          if (!nextBlob) {
            reject(new Error("Unable to compress image."));
            return;
          }

          resolve(nextBlob);
        },
        "image/webp",
        0.82
      );
    });

    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadMenuImage(file: File, slug: string): Promise<string> {
  if (!storage) {
    throw new Error("Firebase Storage is not configured.");
  }

  const compressed = await compressImageFile(file);
  const fileRef = ref(storage, `menu/${slug}-${Date.now()}.webp`);
  await uploadBytes(fileRef, compressed, { contentType: "image/webp" });
  return getDownloadURL(fileRef);
}
