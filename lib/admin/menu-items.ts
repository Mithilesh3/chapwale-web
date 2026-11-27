// Admin data model for dishes in the `menuItems` collection (the collection the customer
// menu reads) and categories in `menuCategories`. Field names follow the existing documents.

import {
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import {
  isMenuItemRemoved,
  readMenuItemAvailability,
  resolveMenuItemPricing,
  type MenuItemPricing,
} from "../menu-pricing";
import { isUploadedImage } from "./image-upload";

export const MENU_ITEMS_COLLECTION = "menuItems";
export const MENU_CATEGORIES_COLLECTION = "menuCategories";

export type AdminDish = {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  image: string;
  isVeg: boolean;
  isAvailable: boolean;
  pricing: MenuItemPricing;
  sortOrder: number;
};

export type AdminCategory = {
  id: string;
  name: string;
  /** Stored image (uploaded images are data:/https URLs; older records hold unused paths). */
  image: string;
  isHidden: boolean;
  sortOrder: number;
};

function toNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function mapAdminDish(snapshot: QueryDocumentSnapshot<DocumentData>): AdminDish | null {
  const data = snapshot.data() as Record<string, unknown>;

  if (isMenuItemRemoved(data)) {
    return null;
  }

  return {
    id: snapshot.id,
    name: typeof data.name === "string" ? data.name : "",
    description: typeof data.description === "string" ? data.description : "",
    categoryId: typeof data.categoryId === "string" ? data.categoryId : "",
    image: typeof data.image === "string" ? data.image : "",
    isVeg: typeof data.isVeg === "boolean" ? data.isVeg : typeof data.veg === "boolean" ? data.veg : true,
    isAvailable: readMenuItemAvailability(data),
    pricing: resolveMenuItemPricing(data),
    sortOrder: toNumber(data.sortOrder, toNumber(data.displayOrder)),
  };
}

export function mapAdminCategory(snapshot: QueryDocumentSnapshot<DocumentData>): AdminCategory | null {
  const data = snapshot.data() as Record<string, unknown>;
  const name = typeof data.name === "string" ? data.name.trim() : "";

  if (!name || Boolean(data.isDeleted) || Boolean(data.deleted)) {
    return null;
  }

  return {
    id: snapshot.id,
    name,
    image: typeof data.image === "string" ? data.image : "",
    isHidden: data.isHidden === true || data.hidden === true,
    sortOrder: toNumber(data.sortOrder),
  };
}

export function slugifyId(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// ---- Form -------------------------------------------------------------------------------

export type DishFormValues = {
  name: string;
  categoryId: string;
  description: string;
  image: string;
  isVeg: boolean;
  isAvailable: boolean;
  hasPortions: boolean;
  price: string;
  firstLabel: string;
  firstPrice: string;
  secondLabel: string;
  secondPrice: string;
};

export type DishFormErrors = Partial<Record<keyof DishFormValues, string>>;

export function emptyDishForm(categoryId = ""): DishFormValues {
  return {
    name: "",
    categoryId,
    description: "",
    image: "",
    isVeg: true,
    isAvailable: true,
    hasPortions: false,
    price: "",
    firstLabel: "Half",
    firstPrice: "",
    secondLabel: "Full",
    secondPrice: "",
  };
}

export function dishToForm(dish: AdminDish): DishFormValues {
  const [first, second] = dish.pricing.options;
  const hasPortions = dish.pricing.model === "half_full" && Boolean(first && second);

  return {
    name: dish.name,
    categoryId: dish.categoryId,
    description: dish.description,
    image: dish.image,
    isVeg: dish.isVeg,
    isAvailable: dish.isAvailable,
    hasPortions,
    price: !hasPortions && first ? String(first.price) : "",
    firstLabel: hasPortions ? first.label : "Half",
    firstPrice: hasPortions ? String(first.price) : "",
    secondLabel: hasPortions ? second.label : "Full",
    secondPrice: hasPortions ? String(second.price) : "",
  };
}

const MAX_PRICE = 100000;

function validPrice(value: string): boolean {
  const parsed = Number(value);
  return value.trim() !== "" && Number.isFinite(parsed) && parsed > 0 && parsed <= MAX_PRICE;
}

export function validateDishForm(values: DishFormValues, categoryIds: Set<string>): DishFormErrors {
  const errors: DishFormErrors = {};

  if (values.name.trim().length < 2) {
    errors.name = "Enter the dish name.";
  }

  if (!values.categoryId || !categoryIds.has(values.categoryId)) {
    errors.categoryId = "Choose a category.";
  }

  if (values.hasPortions) {
    if (!values.firstLabel.trim()) {
      errors.firstLabel = "Enter a name for the first portion.";
    }
    if (!validPrice(values.firstPrice)) {
      errors.firstPrice = "Enter a price greater than 0.";
    }
    if (!values.secondLabel.trim()) {
      errors.secondLabel = "Enter a name for the second portion.";
    }
    if (!validPrice(values.secondPrice)) {
      errors.secondPrice = "Enter a price greater than 0.";
    }
  } else if (!validPrice(values.price)) {
    errors.price = "Enter a price greater than 0.";
  }

  if (values.description.length > 500) {
    errors.description = "Keep the description under 500 characters.";
  }

  const image = values.image.trim();
  if (image && !image.startsWith("/") && !isUploadedImage(image)) {
    errors.image = "Upload an image, or paste an https:// image link.";
  }

  return errors;
}
