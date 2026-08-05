import type { CartItemInput } from "../types/cart";

type CartItemFactoryInput = {
  idBase: string;
  name: string;
  image: string;
  category: string;
  priceLabel: string;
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
  const itemKey = `${slugify(input.idBase)}-${slugify(input.name)}`;

  return {
    id: itemKey,
    name: input.name,
    image: input.image,
    category: input.category,
    price: parsePrice(input.priceLabel),
  };
}
