"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, orderBy, query, type Query, type QuerySnapshot, type DocumentData } from "firebase/firestore";
import { db } from "../lib/firebase";
import { mapMenuCategory, mapMenuItem, slugify, type MenuCategory, type MenuItem } from "../lib/menu";

type CustomerMenuItem = {
  id: string;
  name: string;
  description: string;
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
  title: string;
  items: CustomerMenuItem[];
};

type UseLiveMenuValue = {
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  menuItems: CustomerMenuItem[];
  sections: CustomerMenuSection[];
  featuredItems: CustomerMenuItem[];
};

function toCustomerMenuItem(item: MenuItem): CustomerMenuItem {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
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

function sortItems(items: CustomerMenuItem[]): CustomerMenuItem[] {
  return [...items].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) {
      return a.displayOrder - b.displayOrder;
    }

    return a.name.localeCompare(b.name, "en-IN");
  });
}

function buildSections(items: CustomerMenuItem[], categories: MenuCategory[]): CustomerMenuSection[] {
  const visibleCategories = categories.filter((category) => !category.isDeleted && !category.isHidden);
  const visibleCategoryNames = new Set(visibleCategories.map((category) => category.name));
  const grouped = new Map<string, CustomerMenuItem[]>();

  for (const item of items) {
    if (!item.category.trim()) {
      continue;
    }

    if (!visibleCategoryNames.has(item.category)) {
      continue;
    }

    const bucket = grouped.get(item.category) ?? [];
    bucket.push(item);
    grouped.set(item.category, bucket);
  }

  const sections = visibleCategories
    .map((category) => ({
      id: category.slug || slugify(category.name),
      title: category.name,
      items: sortItems(grouped.get(category.name) ?? []),
    }))
    .filter((section) => section.items.length > 0);

  if (sections.length > 0) {
    return sections;
  }

  const fallbackGroups = new Map<string, CustomerMenuItem[]>();

  for (const item of items) {
    const categoryName = item.category.trim() || "Uncategorized";
    const bucket = fallbackGroups.get(categoryName) ?? [];
    bucket.push(item);
    fallbackGroups.set(categoryName, bucket);
  }

  return [...fallbackGroups.entries()].map(([categoryName, categoryItems]) => ({
    id: slugify(categoryName),
    title: categoryName,
    items: sortItems(categoryItems),
  }));
}

export function useLiveMenu(): UseLiveMenuValue {
  const isConfigured = db !== null;
  const [loadingMenu, setLoadingMenu] = useState(isConfigured);
  const [loadingCategories, setLoadingCategories] = useState(isConfigured);
  const [error, setError] = useState<string | null>(null);
  const [menuItems, setMenuItems] = useState<CustomerMenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);

  useEffect(() => {
    if (!db) {
      return;
    }

    const menuPrimaryQuery = query(collection(db, "menu"), orderBy("displayOrder", "asc"));
    const menuFallbackQuery = query(collection(db, "menu"), orderBy("category", "asc"));
    const categoriesQuery = query(collection(db, "menuCategories"), orderBy("name", "asc"));

    const applyMenuSnapshot = (snapshot: QuerySnapshot<DocumentData>) => {
      const nextItems = snapshot.docs
        .map(mapMenuItem)
        .filter((item) => !item.isDeleted)
        .map(toCustomerMenuItem);

      setMenuItems(sortItems(nextItems));
      setLoadingMenu(false);
      setError(null);
    };

    let unsubscribeMenu: (() => void) | null = null;

    const subscribeMenu = (menuQuery: Query<DocumentData>, fallbackAttempted: boolean) => {
      unsubscribeMenu = onSnapshot(
        menuQuery,
        (snapshot) => {
          applyMenuSnapshot(snapshot);
        },
        () => {
          if (!fallbackAttempted) {
            subscribeMenu(menuFallbackQuery, true);
            return;
          }

          setLoadingMenu(false);
          setError("Unable to load menu right now.");
        }
      );
    };

    subscribeMenu(menuPrimaryQuery, false);

    const unsubscribeCategories = onSnapshot(
      categoriesQuery,
      (snapshot) => {
        setCategories(snapshot.docs.map(mapMenuCategory));
        setLoadingCategories(false);
      },
      () => {
        setLoadingCategories(false);
      }
    );

    return () => {
      if (unsubscribeMenu) {
        unsubscribeMenu();
      }
      unsubscribeCategories();
    };
  }, []);

  const sections = useMemo(() => buildSections(menuItems, categories), [categories, menuItems]);

  const featuredItems = useMemo(
    () => sortItems(menuItems.filter((item) => item.isFeatured)).slice(0, 8),
    [menuItems]
  );

  return {
    loading: loadingMenu || loadingCategories,
    error,
    isConfigured,
    menuItems,
    sections,
    featuredItems,
  };
}
