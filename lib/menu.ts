import {
  Timestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "./firebase";

export const DEFAULT_MENU_IMAGE = "/images/branding/image.png";

export const DEFAULT_MENU_CATEGORIES: string[] = [];

export type MenuFilter =
  | "All"
  | "Veg"
  | "Best Seller"
  | "Available"
  | "Out of Stock";

export type SpiceLevel = "Mild" | "Medium" | "Hot" | "Extra Hot";

export type MenuPricingModel = "single" | "half_full";

export type MenuVariantId = "single" | "half" | "full";

export type MenuVariant = {
  id: MenuVariantId;
  label: string;
  price: number;
  sortOrder: number;
  isDefault: boolean;
};

export type MenuItem = {
  id: string;
  sourceCollection: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  category: string;
  pricingModel: MenuPricingModel;
  variants: MenuVariant[];
  singlePrice: number;
  halfPrice: number;
  fullPrice: number;
  offerPrice: number;
  discountPercent: number;
  gstRate: number;
  price: number;
  discountPrice: number;
  image: string;
  isVeg: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  isRecommended: boolean;
  isAvailable: boolean;
  sortOrder: number;
  displayOrder: number;
  preparationTime: number;
  ingredients: string[];
  spiceLevel: SpiceLevel;
  tags: string[];
  branchId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
  isDeleted: boolean;
};

export type MenuCategory = {
  id: string;
  name: string;
  slug: string;
  image: string;
  sortOrder: number;
  isHidden: boolean;
  isDeleted: boolean;
  branchId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type MenuFormValues = {
  name: string;
  slug: string;
  image: string;
  description: string;
  categoryId: string;
  category: string;
  pricingModel: MenuPricingModel;
  singlePrice: string;
  halfPrice: string;
  fullPrice: string;
  offerPrice: string;
  discountPercent: string;
  gstRate: string;
  isVeg: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  isRecommended: boolean;
  isAvailable: boolean;
  sortOrder: string;
  preparationTime: string;
  ingredients: string;
  spiceLevel: SpiceLevel;
  tags: string;
};

export type MenuFormErrors = Partial<Record<keyof MenuFormValues, string>>;

export const initialMenuFormValues: MenuFormValues = {
  name: "",
  slug: "",
  image: "",
  description: "",
  categoryId: "",
  category: "",
  pricingModel: "single",
  singlePrice: "",
  halfPrice: "",
  fullPrice: "",
  offerPrice: "",
  discountPercent: "0",
  gstRate: "5",
  isVeg: true,
  isFeatured: false,
  isBestSeller: false,
  isRecommended: false,
  isAvailable: true,
  sortOrder: "0",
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

export async function uploadMenuImage(file: File, slugSource: string, folder = "menu"): Promise<string> {
  if (!storage) {
    throw new Error("Firebase Storage is not configured.");
  }

  if (!(file instanceof File)) {
    throw new Error("Invalid image file.");
  }

  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const safeSlug = slugify(slugSource) || "menu-item";
  const timestamp = Date.now();
  const path = `${folder}/${safeSlug}-${timestamp}.${ext}`;
  const storageRef = ref(storage, path);

  await uploadBytes(storageRef, file, {
    contentType: file.type || undefined,
  });

  return getDownloadURL(storageRef);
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

function parsePricingModel(value: unknown): MenuPricingModel {
  if (value === "single" || value === "half_full") {
    return value;
  }

  return "single";
}

function parseVariantId(value: unknown): MenuVariantId | null {
  if (value === "single" || value === "half" || value === "full") {
    return value;
  }

  return null;
}

function sortVariants(variants: MenuVariant[]): MenuVariant[] {
  return [...variants].sort((left, right) => {
    if (left.sortOrder !== right.sortOrder) {
      return left.sortOrder - right.sortOrder;
    }

    return left.label.localeCompare(right.label, "en-IN");
  });
}

function buildLegacyVariants(data: Record<string, unknown>): MenuVariant[] {
  const singlePrice = parseNumber(data.singlePrice, parseNumber(data.price));
  const halfPrice = parseNumber(data.halfPrice);
  const fullPrice = parseNumber(data.fullPrice);

  if (halfPrice > 0 && fullPrice > 0) {
    return [
      {
        id: "half",
        label: "Half",
        price: halfPrice,
        sortOrder: 0,
        isDefault: true,
      },
      {
        id: "full",
        label: "Full",
        price: fullPrice,
        sortOrder: 1,
        isDefault: false,
      },
    ];
  }

  return [
    {
      id: "single",
      label: "Single",
      price: singlePrice,
      sortOrder: 0,
      isDefault: true,
    },
  ];
}

function parseVariants(data: Record<string, unknown>): MenuVariant[] {
  const raw = data.variants;

  if (!Array.isArray(raw) || raw.length === 0) {
    return buildLegacyVariants(data);
  }

  const parsed = raw
    .map((entry, index) => {
      if (typeof entry !== "object" || entry === null) {
        return null;
      }

      const candidate = entry as Record<string, unknown>;
      const id = parseVariantId(candidate.id);
      const price = parseNumber(candidate.price);

      if (!id || price <= 0) {
        return null;
      }

      return {
        id,
        label:
          typeof candidate.label === "string" && candidate.label.trim().length > 0
            ? candidate.label.trim()
            : id === "half"
              ? "Half"
              : id === "full"
                ? "Full"
                : "Single",
        price,
        sortOrder: parseNumber(candidate.sortOrder, index),
        isDefault: Boolean(candidate.isDefault),
      } satisfies MenuVariant;
    })
    .filter((entry): entry is MenuVariant => entry !== null);

  if (parsed.length === 0) {
    return buildLegacyVariants(data);
  }

  const sorted = sortVariants(parsed);
  const hasDefault = sorted.some((entry) => entry.isDefault);

  if (hasDefault) {
    return sorted;
  }

  return sorted.map((entry, index) => ({
    ...entry,
    isDefault: index === 0,
  }));
}

export function getItemDisplayPrice(item: MenuItem): number {
  if (item.offerPrice > 0) {
    return item.offerPrice;
  }

  if (item.pricingModel === "half_full") {
    const cheapest = sortVariants(item.variants)[0];
    return cheapest ? cheapest.price : 0;
  }

  return item.singlePrice;
}

export function mapMenuItem(
  snapshot: QueryDocumentSnapshot<DocumentData>,
  sourceCollection = "menu"
): MenuItem {
  const data = snapshot.data() as Record<string, unknown>;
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
        : typeof data.availability === "boolean"
          ? data.availability
          : true;
  const isHidden =
    typeof data.isHidden === "boolean"
      ? data.isHidden
      : typeof data.hidden === "boolean"
        ? data.hidden
        : false;
  const isActive = typeof data.active === "boolean" ? data.active : true;
  const isDeleted =
    Boolean(data.isDeleted) ||
    Boolean(data.deleted) ||
    Boolean(data.deletedAt) ||
    isHidden ||
    isActive === false;

  const variants = parseVariants(data);
  const pricingModel =
    parsePricingModel(data.pricingModel) === "half_full" || variants.length > 1
      ? "half_full"
      : "single";
  const defaultVariant = variants.find((variant) => variant.isDefault) ?? variants[0];
  const singlePrice =
    pricingModel === "single"
      ? defaultVariant?.price ?? parseNumber(data.price)
      : parseNumber(data.singlePrice, 0);
  const halfPrice = variants.find((variant) => variant.id === "half")?.price ?? parseNumber(data.halfPrice, 0);
  const fullPrice = variants.find((variant) => variant.id === "full")?.price ?? parseNumber(data.fullPrice, 0);
  const offerPrice = parseNumber(data.offerPrice, parseNumber(data.discountPrice));
  const sortOrder = parseNumber(data.sortOrder, parseNumber(data.displayOrder));
  const displayPrice =
    offerPrice > 0
      ? offerPrice
      : pricingModel === "half_full"
        ? sortVariants(variants)[0]?.price ?? 0
        : singlePrice;

  return {
    id: snapshot.id,
    sourceCollection,
    name: typeof data.name === "string" ? data.name : "",
    slug: typeof data.slug === "string" ? data.slug : snapshot.id,
    description: typeof data.description === "string" ? data.description : "",
    categoryId: typeof data.categoryId === "string" ? data.categoryId : "",
    category: typeof data.category === "string" ? data.category : "Uncategorized",
    pricingModel,
    variants,
    singlePrice,
    halfPrice,
    fullPrice,
    offerPrice,
    discountPercent: parseNumber(data.discountPercent),
    gstRate: parseNumber(data.gstRate, 5),
    price: displayPrice,
    discountPrice: offerPrice,
    image: typeof data.image === "string" ? data.image : "",
    isVeg,
    isFeatured,
    isBestSeller:
      typeof data.isBestSeller === "boolean" ? data.isBestSeller : isFeatured,
    isRecommended: Boolean(data.isRecommended),
    isAvailable,
    sortOrder,
    displayOrder: sortOrder,
    preparationTime: parseNumber(data.preparationTime, 15),
    ingredients: Array.isArray(data.ingredients)
      ? data.ingredients.filter((item: unknown): item is string => typeof item === "string")
      : [],
    spiceLevel: parseSpiceLevel(data.spiceLevel),
    tags: Array.isArray(data.tags)
      ? data.tags.filter((item: unknown): item is string => typeof item === "string")
      : [],
    branchId: typeof data.branchId === "string" ? data.branchId : "default",
    createdAt: parseDate(data.createdAt),
    updatedAt: parseDate(data.updatedAt),
    isDeleted,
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

  if (values.pricingModel === "single") {
    const singlePrice = Number(values.singlePrice);
    if (!Number.isFinite(singlePrice) || singlePrice <= 0) {
      errors.singlePrice = "Single price must be greater than 0.";
    }
  }

  if (values.pricingModel === "half_full") {
    const halfPrice = Number(values.halfPrice);
    const fullPrice = Number(values.fullPrice);

    if (!Number.isFinite(halfPrice) || halfPrice <= 0) {
      errors.halfPrice = "Half price must be greater than 0.";
    }

    if (!Number.isFinite(fullPrice) || fullPrice <= 0) {
      errors.fullPrice = "Full price must be greater than 0.";
    }

    if (Number.isFinite(halfPrice) && Number.isFinite(fullPrice) && fullPrice < halfPrice) {
      errors.fullPrice = "Full price cannot be less than half price.";
    }
  }

  const offerPrice = Number(values.offerPrice || "0");
  if (!Number.isFinite(offerPrice) || offerPrice < 0) {
    errors.offerPrice = "Offer price cannot be negative.";
  }

  const effectiveBasePrice =
    values.pricingModel === "half_full"
      ? Number(values.halfPrice || "0")
      : Number(values.singlePrice || "0");

  if (
    Number.isFinite(effectiveBasePrice) &&
    effectiveBasePrice > 0 &&
    Number.isFinite(offerPrice) &&
    offerPrice > 0 &&
    offerPrice > effectiveBasePrice
  ) {
    errors.offerPrice = "Offer price cannot be greater than the base price.";
  }

  const gstRate = Number(values.gstRate);
  if (!Number.isFinite(gstRate) || gstRate < 0) {
    errors.gstRate = "GST must be 0 or more.";
  }

  const prepTime = Number(values.preparationTime);
  if (!Number.isFinite(prepTime) || prepTime <= 0) {
    errors.preparationTime = "Preparation time must be greater than 0.";
  }

  const order = Number(values.sortOrder);
  if (!Number.isFinite(order) || order < 0) {
    errors.sortOrder = "Sort order must be 0 or more.";
  }

  return errors;
}

export function toMenuFormValues(item: MenuItem): MenuFormValues {
  const halfPrice = item.variants.find((variant) => variant.id === "half")?.price ?? item.halfPrice;
  const fullPrice = item.variants.find((variant) => variant.id === "full")?.price ?? item.fullPrice;

  return {
    name: item.name,
    slug: item.slug,
    image: item.image,
    description: item.description,
    categoryId: item.categoryId,
    category: item.category,
    pricingModel: item.pricingModel,
    singlePrice: String(item.singlePrice),
    halfPrice: String(halfPrice),
    fullPrice: String(fullPrice),
    offerPrice: String(item.offerPrice),
    discountPercent: String(item.discountPercent),
    gstRate: String(item.gstRate),
    isVeg: item.isVeg,
    isFeatured: item.isFeatured,
    isBestSeller: item.isBestSeller,
    isRecommended: item.isRecommended,
    isAvailable: item.isAvailable,
    sortOrder: String(item.sortOrder),
    preparationTime: String(item.preparationTime),
    ingredients: item.ingredients.join(", "),
    spiceLevel: item.spiceLevel,
    tags: item.tags.join(", "),
  };
}

export function mapMenuCategory(snapshot: QueryDocumentSnapshot<DocumentData>): MenuCategory {
  const data = snapshot.data() as Record<string, unknown>;
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const isHidden =
    typeof data.isHidden === "boolean"
      ? data.isHidden
      : typeof data.hidden === "boolean"
        ? data.hidden
        : false;
  const isDeleted = Boolean(data.isDeleted) || Boolean(data.deleted);

  return {
    id: snapshot.id,
    name,
    slug: typeof data.slug === "string" ? data.slug : slugify(name),
    image: typeof data.image === "string" ? data.image : "",
    sortOrder: parseNumber(data.sortOrder),
    isHidden,
    isDeleted,
    branchId: typeof data.branchId === "string" ? data.branchId : "default",
    createdAt: parseDate(data.createdAt),
    updatedAt: parseDate(data.updatedAt),
  };
}
