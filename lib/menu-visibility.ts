// Dishes and categories removed from the customer website by request, without deleting
// their Firestore records. Shared by the customer menu, the admin menu (shown as "Hidden on
// website") and the server-side order check (hidden dishes cannot be ordered).
//
// Pure module: safe on both client and server.

function normalizeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Categories hidden from the website, matched by category id, slug or name. */
const HIDDEN_CATEGORY_KEYS: ReadonlySet<string> = new Set(["dosa", "cat-dosa"]);

/** Individual dishes hidden from the website, matched by exact document id. */
const HIDDEN_DISH_IDS: ReadonlySet<string> = new Set([
  // Spring Rolls: only Veg Spring Roll stays on the menu.
  "item-spring-rolls-paneer-spring-roll",
  "item-spring-rolls-mushroom-spring-roll",
  "item-spring-rolls-cheese-spring-roll",
  "item-spring-rolls-mix-spring-roll",
  // Breads & Beverages: only Rumali Roti and French Fries stay on the menu.
  "item-breads-beverages-tandoori-roti-butter",
  "item-breads-beverages-garlic-naan-cheese",
  "item-breads-beverages-cold-coffee-ice-cream",
  "item-breads-beverages-hot-coffee",
]);

export function isCategoryHiddenOnWebsite(...keys: Array<string | undefined>): boolean {
  return keys.some((key) => HIDDEN_CATEGORY_KEYS.has(normalizeKey(key ?? "")));
}

export function isDishHiddenOnWebsite(dishId: string, ...categoryKeys: Array<string | undefined>): boolean {
  return HIDDEN_DISH_IDS.has(dishId) || isCategoryHiddenOnWebsite(...categoryKeys);
}
