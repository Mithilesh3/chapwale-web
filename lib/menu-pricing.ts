// Single source of truth for how a menu item's price and availability are read from its
// Firestore document (`menuItems`). Used by the customer menu, the admin menu and the
// server-side order check, so all three always agree.
//
// Pure module: no Firebase imports, safe on both client and server.

export type PortionId = "single" | "half" | "full";

export type PortionOption = {
  /** Cart/order variant id. Two-portion items always use "half" then "full". */
  id: PortionId;
  /** What the customer sees, e.g. "Half", "Full", "Tandoori Roti", "Butter Roti". */
  label: string;
  price: number;
};

export type MenuItemPricing = {
  model: "single" | "half_full";
  options: PortionOption[];
  /** Lowest orderable price, for "From ₹…" labels. */
  fromPrice: number;
};

function toNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

type RawVariant = { label: string; price: number; sortOrder: number };

function readVariants(value: unknown): RawVariant[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry, index) => {
      if (typeof entry !== "object" || entry === null) {
        return null;
      }

      const candidate = entry as Record<string, unknown>;
      const price = toNumber(candidate.price);

      if (price <= 0) {
        return null;
      }

      return {
        label: typeof candidate.label === "string" ? candidate.label.trim() : "",
        price,
        sortOrder: Number.isFinite(Number(candidate.sortOrder)) ? Number(candidate.sortOrder) : index,
      };
    })
    .filter((entry): entry is RawVariant => entry !== null)
    .sort((left, right) => left.sortOrder - right.sortOrder);
}

/**
 * Resolves the orderable portions of an item.
 *  - Two portions: `variants` (any ids, e.g. "v1"/"v2") or legacy `halfPrice` + `fullPrice`.
 *  - Single price: `singlePrice`, falling back to `price`; an `offerPrice` lower than it wins.
 */
export function resolveMenuItemPricing(data: Record<string, unknown>): MenuItemPricing {
  const variants = readVariants(data.variants);
  const halfPrice = toNumber(data.halfPrice);
  const fullPrice = toNumber(data.fullPrice);

  let twoPortions: PortionOption[] | null = null;

  if (variants.length >= 2) {
    twoPortions = [
      { id: "half", label: variants[0].label || "Half", price: roundMoney(variants[0].price) },
      { id: "full", label: variants[1].label || "Full", price: roundMoney(variants[1].price) },
    ];
  } else if (halfPrice > 0 && fullPrice > 0) {
    twoPortions = [
      { id: "half", label: "Half", price: roundMoney(halfPrice) },
      { id: "full", label: "Full", price: roundMoney(fullPrice) },
    ];
  }

  if (twoPortions) {
    return {
      model: "half_full",
      options: twoPortions,
      fromPrice: Math.min(twoPortions[0].price, twoPortions[1].price),
    };
  }

  const basePrice = toNumber(data.singlePrice) > 0 ? toNumber(data.singlePrice) : variants[0]?.price ?? toNumber(data.price);
  const offerPrice = toNumber(data.offerPrice) || toNumber(data.discountPrice);
  const price = roundMoney(offerPrice > 0 && offerPrice < basePrice ? offerPrice : basePrice);

  return {
    model: "single",
    options: price > 0 ? [{ id: "single", label: "Regular", price }] : [],
    fromPrice: price,
  };
}

/** Availability toggle. Stored as `available` on existing items; `isAvailable` is also honoured. */
export function readMenuItemAvailability(data: Record<string, unknown>): boolean {
  if (typeof data.isAvailable === "boolean") {
    return data.isAvailable;
  }

  if (typeof data.available === "boolean") {
    return data.available;
  }

  if (typeof data.availability === "boolean") {
    return data.availability;
  }

  return true;
}

/** Soft-deleted or hidden items are never shown or orderable. */
export function isMenuItemRemoved(data: Record<string, unknown>): boolean {
  return (
    Boolean(data.isDeleted) ||
    Boolean(data.deleted) ||
    Boolean(data.deletedAt) ||
    data.isHidden === true ||
    data.hidden === true ||
    data.active === false
  );
}

export function findPortion(pricing: MenuItemPricing, portionId: string): PortionOption | null {
  return pricing.options.find((option) => option.id === portionId) ?? null;
}

/**
 * Firestore fields an admin save writes for the chosen pricing. Keeps the existing
 * document shape (variants with v1/v2 ids, halfPrice/fullPrice/singlePrice/price) so older
 * readers keep working.
 */
export function buildPricingFields(
  input:
    | { model: "single"; price: number }
    | { model: "half_full"; firstLabel: string; firstPrice: number; secondLabel: string; secondPrice: number }
): Record<string, unknown> {
  if (input.model === "single") {
    const price = roundMoney(input.price);
    return {
      pricingModel: "single",
      hasVariants: false,
      variants: [],
      singlePrice: price,
      price,
      halfPrice: 0,
      fullPrice: 0,
    };
  }

  const first = roundMoney(input.firstPrice);
  const second = roundMoney(input.secondPrice);
  const firstLabel = input.firstLabel.trim() || "Half";
  const secondLabel = input.secondLabel.trim() || "Full";

  return {
    pricingModel: "half_full",
    hasVariants: true,
    variants: [
      { id: "v1", label: firstLabel, price: first, sortOrder: 0, isDefault: true },
      { id: "v2", label: secondLabel, price: second, sortOrder: 1, isDefault: false },
    ],
    singlePrice: 0,
    price: Math.min(first, second),
    halfPrice: first,
    fullPrice: second,
  };
}
