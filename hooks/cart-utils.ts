import type { CartItemInput } from "../types/cart";

type CartItemFactoryInput = {
  menuItemId: string;
  name: string;
  image: string;
  categoryId?: string;
  category: string;
  pricingModel?: "single" | "half_full";
  variantId?: "single" | "half" | "full";
  variantLabel?: string;
  unitPrice: number;
  offerPrice?: number;
  gstRate?: number;
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function parsePrice(priceLabel: string): number {
  const numeric = Number(priceLabel.replace(/[^0-9.]/g, ""));
  return Number.isNaN(numeric) ? 0 : numeric;
}

export function createCartItemInput(input: CartItemFactoryInput): CartItemInput {
  const variantId = input.variantId ?? "single";
  const variantLabel = input.variantLabel ?? "Single";
  const itemKey = `${slugify(input.menuItemId)}-${slugify(variantId)}`;
  const unitPrice = Number(input.unitPrice);

  return {
    id: itemKey,
    menuItemId: input.menuItemId,
    name: input.name,
    image: input.image,
    categoryId: input.categoryId ?? "",
    category: input.category,
    pricingModel: input.pricingModel ?? "single",
    variantId,
    variantLabel,
    gstRate: input.gstRate ?? 5,
    offerPrice: input.offerPrice ?? 0,
    unitPrice,
    price: unitPrice,
  };
}
