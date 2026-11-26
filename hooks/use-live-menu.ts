"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, type DocumentData, type QuerySnapshot } from "firebase/firestore";
import { db } from "../lib/firebase";
import { mapMenuCategory, mapMenuItem, slugify, type MenuCategory, type MenuItem, type SpiceLevel } from "../lib/menu";

type CustomerMenuItem = {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  category: string;
  price: number;
  image: string;
  isVeg: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  spiceLevel: MenuItem["spiceLevel"];
  displayOrder: number;
};

type CustomerMenuSection = {
  id: string;
  categoryId: string;
  title: string;
  image: string;
  items: CustomerMenuItem[];
};

type UseLiveMenuValue = {
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  menuItems: CustomerMenuItem[];
  categories: MenuCategory[];
  sections: CustomerMenuSection[];
  featuredItems: CustomerMenuItem[];
};

type FirestoreRestDocument = {
  name: string;
  fields?: Record<string, unknown>;
};

type FirestoreRestListResponse = {
  documents?: FirestoreRestDocument[];
  nextPageToken?: string;
};

function toCustomerMenuItem(item: MenuItem): CustomerMenuItem {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    categoryId: item.categoryId,
    category: item.category,
    price: item.discountPrice > 0 ? item.discountPrice : item.price,
    image: item.image,
    isVeg: item.isVeg,
    isFeatured: item.isFeatured,
    isAvailable: item.isAvailable,
    spiceLevel: item.spiceLevel,
    displayOrder: item.displayOrder,
  };
}

function parseNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") {
    return value;
  }

  return fallback;
}

function parseSpiceLevel(value: unknown): SpiceLevel {
  if (value === "Mild" || value === "Medium" || value === "Hot" || value === "Extra Hot") {
    return value;
  }

  return "Medium";
}

function decodeFirestoreValue(value: unknown): unknown {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }

  const candidate = value as Record<string, unknown>;

  if ("stringValue" in candidate) return candidate.stringValue;
  if ("integerValue" in candidate) return Number(candidate.integerValue);
  if ("doubleValue" in candidate) return Number(candidate.doubleValue);
  if ("booleanValue" in candidate) return candidate.booleanValue;
  if ("nullValue" in candidate) return null;

  if ("arrayValue" in candidate) {
    const arrayValue = candidate.arrayValue as Record<string, unknown> | undefined;
    const values = Array.isArray(arrayValue?.values) ? arrayValue.values : [];
    return values.map((entry) => decodeFirestoreValue(entry));
  }

  if ("mapValue" in candidate) {
    const mapValue = candidate.mapValue as Record<string, unknown> | undefined;
    const fields = mapValue?.fields as Record<string, unknown> | undefined;
    return decodeFirestoreFields(fields);
  }

  if ("timestampValue" in candidate) return candidate.timestampValue;

  return undefined;
}

function decodeFirestoreFields(fields: Record<string, unknown> | undefined): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  if (!fields) {
    return result;
  }

  for (const [key, value] of Object.entries(fields)) {
    result[key] = decodeFirestoreValue(value);
  }

  return result;
}

function getDocId(fullName: string): string {
  const parts = fullName.split("/");
  return parts[parts.length - 1] ?? "";
}

function toRestMenuItem(document: FirestoreRestDocument): CustomerMenuItem | null {
  const data = decodeFirestoreFields(document.fields);

  const isFeatured =
    parseBoolean(data.isFeatured, false) ||
    parseBoolean(data.featured, false) ||
    parseBoolean(data.isBestSeller, false);

  const isVeg =
    parseBoolean(data.isVeg, true) ||
    parseBoolean(data.veg, true);

  const isAvailable =
    parseBoolean(data.isAvailable, true) ||
    parseBoolean(data.available, true) ||
    parseBoolean(data.availability, true);

  const isHidden =
    parseBoolean(data.isHidden, false) ||
    parseBoolean(data.hidden, false);

  const isActive = typeof data.active === "boolean" ? data.active : true;

  const isDeleted =
    Boolean(data.isDeleted) ||
    Boolean(data.deleted) ||
    Boolean(data.deletedAt) ||
    isHidden ||
    isActive === false;

  if (isDeleted) {
    return null;
  }

  const variants = Array.isArray(data.variants) ? data.variants : [];
  const parsedVariantPrices = variants
    .map((entry) => {
      if (typeof entry !== "object" || entry === null) {
        return 0;
      }

      const candidate = entry as Record<string, unknown>;
      return parseNumber(candidate.price, 0);
    })
    .filter((value) => value > 0)
    .sort((a, b) => a - b);

  const singlePrice = parseNumber(data.singlePrice, parseNumber(data.price, 0));
  const halfPrice = parseNumber(data.halfPrice, 0);
  const offerPrice = parseNumber(data.offerPrice, parseNumber(data.discountPrice, 0));
  const basePrice = parsedVariantPrices[0] || halfPrice || singlePrice;

  return {
    id: getDocId(document.name),
    name: typeof data.name === "string" ? data.name : "",
    description: typeof data.description === "string" ? data.description : "",
    categoryId: typeof data.categoryId === "string" ? data.categoryId : "",
    category: typeof data.category === "string" ? data.category : "Uncategorized",
    price: offerPrice > 0 ? offerPrice : basePrice,
    image: typeof data.image === "string" ? data.image : "",
    isVeg,
    isFeatured,
    isAvailable,
    spiceLevel: parseSpiceLevel(data.spiceLevel),
    displayOrder: parseNumber(data.displayOrder, parseNumber(data.sortOrder, 0)),
  };
}

function toRestMenuCategory(document: FirestoreRestDocument): MenuCategory | null {
  const data = decodeFirestoreFields(document.fields);
  const name = typeof data.name === "string" ? data.name.trim() : "";

  if (!name) {
    return null;
  }

  return {
    id: getDocId(document.name),
    name,
    slug: typeof data.slug === "string" ? data.slug : slugify(name),
    image: typeof data.image === "string" ? data.image : "",
    sortOrder: parseNumber(data.sortOrder, 0),
    isHidden: parseBoolean(data.isHidden, parseBoolean(data.hidden, false)),
    isDeleted: parseBoolean(data.isDeleted, parseBoolean(data.deleted, false)),
    branchId: typeof data.branchId === "string" ? data.branchId : "default",
    createdAt: null,
    updatedAt: null,
  };
}

function sortItems(items: CustomerMenuItem[]): CustomerMenuItem[] {
  return [...items].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) {
      return a.displayOrder - b.displayOrder;
    }

    return a.name.localeCompare(b.name, "en-IN");
  });
}

function sortCategories(categories: MenuCategory[]): MenuCategory[] {
  return [...categories].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) {
      return a.sortOrder - b.sortOrder;
    }

    return a.name.localeCompare(b.name, "en-IN");
  });
}

function normalizeCategoryKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

// Categories removed from the customer-facing menu, matched by category id, slug or name.
// Their Firestore records (and their dishes) are left untouched; delete a key here to show
// the category again.
const HIDDEN_MENU_CATEGORY_KEYS: ReadonlySet<string> = new Set(["dosa", "cat-dosa"]);

function isHiddenMenuCategoryKey(value: string | undefined): boolean {
  return HIDDEN_MENU_CATEGORY_KEYS.has(normalizeCategoryKey(value ?? ""));
}

function isHiddenMenuCategory(category: MenuCategory): boolean {
  return [category.id, category.slug, category.name].some(isHiddenMenuCategoryKey);
}

function isItemInHiddenMenuCategory(item: CustomerMenuItem): boolean {
  return [item.categoryId, item.category].some(isHiddenMenuCategoryKey);
}

// Individual dishes removed from the customer-facing menu, matched by exact document id.
// Their categories stay visible and their Firestore records are left untouched; delete an id
// here to show the dish again.
const HIDDEN_MENU_ITEM_IDS: ReadonlySet<string> = new Set([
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

function isHiddenMenuItem(item: CustomerMenuItem): boolean {
  return HIDDEN_MENU_ITEM_IDS.has(item.id) || isItemInHiddenMenuCategory(item);
}

function buildSections(items: CustomerMenuItem[], categories: MenuCategory[]): CustomerMenuSection[] {
  const visibleCategories = sortCategories(
    categories.filter((category) => category.name.trim().length > 0 && !category.isDeleted && !category.isHidden)
  );

  const categoriesById = new Map(visibleCategories.map((category) => [category.id, category]));
  const categoryIdBySlug = new Map(
    visibleCategories
      .map((category) => [normalizeCategoryKey(category.slug), category.id] as const)
      .filter(([normalized]) => normalized.length > 0)
  );
  const categoryIdByName = new Map(
    visibleCategories
      .map((category) => [normalizeCategoryKey(category.name), category.id] as const)
      .filter(([normalized]) => normalized.length > 0)
  );
  const categoryIdByNormalizedId = new Map(
    visibleCategories
      .map((category) => [normalizeCategoryKey(category.id), category.id] as const)
      .filter(([normalized]) => normalized.length > 0)
  );
  const groupedByCategoryId = new Map<string, CustomerMenuItem[]>();
  const groupedFallback = new Map<string, CustomerMenuItem[]>();

  for (const item of items) {
    const rawCategoryId = item.categoryId.trim();
    const rawCategoryName = item.category.trim();
    const normalizedCategoryId = normalizeCategoryKey(rawCategoryId);
    const normalizedCategoryName = normalizeCategoryKey(rawCategoryName);

    let resolvedCategoryId = "";

    if (rawCategoryId.length > 0) {
      if (categoriesById.has(rawCategoryId)) {
        resolvedCategoryId = rawCategoryId;
      } else {
        resolvedCategoryId =
          categoryIdByNormalizedId.get(normalizedCategoryId) ??
          categoryIdBySlug.get(normalizedCategoryId) ??
          "";
      }
    }

    if (!resolvedCategoryId && rawCategoryName.length > 0) {
      resolvedCategoryId = categoryIdByName.get(normalizedCategoryName) ?? "";
    }

    if (resolvedCategoryId) {
      const bucket = groupedByCategoryId.get(resolvedCategoryId) ?? [];
      bucket.push(item);
      groupedByCategoryId.set(resolvedCategoryId, bucket);
      continue;
    }

    const fallbackName = rawCategoryName || "Uncategorized";
    const bucket = groupedFallback.get(fallbackName) ?? [];
    bucket.push(item);
    groupedFallback.set(fallbackName, bucket);
  }

  const sections = visibleCategories
    .map((category) => ({
      id: category.slug || slugify(category.name) || category.id,
      categoryId: category.id,
      title: category.name,
      image: category.image,
      items: sortItems(groupedByCategoryId.get(category.id) ?? []),
    }))
    .filter((section) => section.items.length > 0);

  const fallbackSections = [...groupedFallback.entries()]
    .sort(([left], [right]) => left.localeCompare(right, "en-IN"))
    .map(([categoryName, categoryItems]) => ({
      id: slugify(categoryName),
      categoryId: "",
      title: categoryName,
      image: "",
      items: sortItems(categoryItems),
    }));

  return [...sections, ...fallbackSections];
}

async function fetchCollectionDocuments(projectId: string, collectionName: string): Promise<FirestoreRestDocument[]> {
  const documents: FirestoreRestDocument[] = [];
  let pageToken = "";

  for (;;) {
    const params = new URLSearchParams({ pageSize: "500" });
    if (pageToken) {
      params.set("pageToken", pageToken);
    }

    const response = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionName}?${params.toString()}`
    );

    if (!response.ok) {
      throw new Error(`Failed to load ${collectionName} (${response.status}).`);
    }

    const payload = (await response.json()) as FirestoreRestListResponse;
    if (Array.isArray(payload.documents)) {
      documents.push(...payload.documents);
    }

    if (!payload.nextPageToken) {
      break;
    }

    pageToken = payload.nextPageToken;
  }

  return documents;
}

export function useLiveMenu(): UseLiveMenuValue {
  const restProjectId = (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "chaapwale-prod").trim();
  const canUseRestFallback = restProjectId.length > 0;
  const isConfigured = db !== null || canUseRestFallback;

  const [loadingMenu, setLoadingMenu] = useState(isConfigured);
  const [loadingCategories, setLoadingCategories] = useState(isConfigured);
  const [error, setError] = useState<string | null>(null);
  const [menuItems, setMenuItems] = useState<CustomerMenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);

  useEffect(() => {
    if (canUseRestFallback) {
      let cancelled = false;

      const loadFromRest = async () => {
        try {
          const [menuItemsDocs, menuDocs, categoryDocs] = await Promise.all([
            fetchCollectionDocuments(restProjectId, "menuItems"),
            fetchCollectionDocuments(restProjectId, "menu"),
            fetchCollectionDocuments(restProjectId, "menuCategories"),
          ]);

          if (cancelled) {
            return;
          }

          const mappedMenuItems = menuItemsDocs
            .map(toRestMenuItem)
            .filter((entry): entry is CustomerMenuItem => entry !== null);

          const mappedMenu = menuDocs
            .map(toRestMenuItem)
            .filter((entry): entry is CustomerMenuItem => entry !== null);

          const preferred = mappedMenuItems.length > 0 ? mappedMenuItems : mappedMenu;
          const mappedCategories = categoryDocs
            .map(toRestMenuCategory)
            .filter((entry): entry is MenuCategory => entry !== null);

          setMenuItems(sortItems(preferred));
          setCategories(sortCategories(mappedCategories));
          setLoadingMenu(false);
          setLoadingCategories(false);
          setError(null);
        } catch {
          if (cancelled) {
            return;
          }

          setLoadingMenu(false);
          setLoadingCategories(false);
          setError("Unable to load menu right now.");
        }
      };

      void loadFromRest();

      return () => {
        cancelled = true;
      };
    }

    if (!db) {
      return;
    }

    const menuItemsCollection = collection(db, "menuItems");
    const menuCollection = collection(db, "menu");
    const categoriesCollection = collection(db, "menuCategories");

    const menuByCollection: Record<"menuItems" | "menu", CustomerMenuItem[]> = {
      menuItems: [],
      menu: [],
    };

    let menuLoadErrors = 0;

    const applyResolvedMenu = () => {
      const preferredItems = menuByCollection.menuItems.length > 0 ? menuByCollection.menuItems : menuByCollection.menu;
      setMenuItems(sortItems(preferredItems));
      setLoadingMenu(false);
      setError(null);
    };

    const applyMenuSnapshot = (
      snapshot: QuerySnapshot<DocumentData>,
      sourceCollection: "menuItems" | "menu"
    ) => {
      const nextItems = snapshot.docs
        .map((documentSnapshot) => mapMenuItem(documentSnapshot, sourceCollection))
        .filter((item) => !item.isDeleted)
        .map(toCustomerMenuItem);

      return nextItems;
    };

    const unsubscribeMenuItems = onSnapshot(
      menuItemsCollection,
      (snapshot) => {
        menuByCollection.menuItems = applyMenuSnapshot(snapshot, "menuItems");
        applyResolvedMenu();
      },
      () => {
        menuLoadErrors += 1;
        if (menuLoadErrors >= 2) {
          setLoadingMenu(false);
          setError("Unable to load menu right now.");
        }
      }
    );

    const unsubscribeMenu = onSnapshot(
      menuCollection,
      (snapshot) => {
        menuByCollection.menu = applyMenuSnapshot(snapshot, "menu");
        applyResolvedMenu();
      },
      () => {
        menuLoadErrors += 1;
        if (menuLoadErrors >= 2) {
          setLoadingMenu(false);
          setError("Unable to load menu right now.");
        }
      }
    );

    const unsubscribeCategories = onSnapshot(
      categoriesCollection,
      (snapshot) => {
        const mapped = snapshot.docs.map(mapMenuCategory);
        setCategories(sortCategories(mapped));
        setLoadingCategories(false);
      },
      () => {
        setLoadingCategories(false);
      }
    );

    return () => {
      unsubscribeMenuItems();
      unsubscribeMenu();
      unsubscribeCategories();
    };
  }, [canUseRestFallback, restProjectId]);

  const visibleMenuItems = useMemo(
    () => menuItems.filter((item) => !isHiddenMenuItem(item)),
    [menuItems]
  );

  const visibleCategories = useMemo(
    () => categories.filter((category) => !isHiddenMenuCategory(category)),
    [categories]
  );

  const sections = useMemo(
    () => buildSections(visibleMenuItems, visibleCategories),
    [visibleCategories, visibleMenuItems]
  );

  const featuredItems = useMemo(
    () => sortItems(visibleMenuItems.filter((item) => item.isFeatured)).slice(0, 8),
    [visibleMenuItems]
  );

  return {
    loading: loadingMenu || loadingCategories,
    error,
    isConfigured,
    menuItems: visibleMenuItems,
    categories: visibleCategories,
    sections,
    featuredItems,
  };
}
