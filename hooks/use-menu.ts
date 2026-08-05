"use client";

import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  DEFAULT_MENU_CATEGORIES,
  mapMenuCategory,
  mapMenuItem,
  parseCommaSeparated,
  slugify,
  uploadMenuImage,
  type MenuCategory,
  type MenuFormValues,
  type MenuItem,
} from "../lib/menu";

type SaveMenuItemInput = {
  adminUid: string;
  values: MenuFormValues;
  imageFile: File | null;
  editId?: string;
  existingImage?: string;
};

type UseMenuValue = {
  items: MenuItem[];
  categories: MenuCategory[];
  selectableCategories: MenuCategory[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  busyId: string | null;
  saveMenuItem: (input: SaveMenuItemInput) => Promise<void>;
  deleteMenuItem: (id: string, adminUid: string) => Promise<void>;
  toggleAvailability: (id: string, isAvailable: boolean, adminUid: string) => Promise<void>;
  toggleFeatured: (id: string, isFeatured: boolean, adminUid: string) => Promise<void>;
  duplicateMenuItem: (id: string, adminUid: string) => Promise<void>;
  reorderMenuItems: (draggedId: string, targetId: string) => Promise<void>;
  addCategory: (name: string) => Promise<void>;
  renameCategory: (categoryId: string, nextName: string) => Promise<void>;
  setCategoryHidden: (categoryId: string, isHidden: boolean) => Promise<void>;
  deleteEmptyCategory: (categoryId: string) => Promise<void>;
};

function sortByDisplayOrder(items: MenuItem[]): MenuItem[] {
  return [...items].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) {
      return a.displayOrder - b.displayOrder;
    }

    const aTime = a.createdAt?.getTime() ?? 0;
    const bTime = b.createdAt?.getTime() ?? 0;
    return bTime - aTime;
  });
}

function normalizeCategories(raw: MenuCategory[]): MenuCategory[] {
  if (raw.length > 0) {
    return raw;
  }

  return DEFAULT_MENU_CATEGORIES.map((name, index) => ({
    id: `default-${index}`,
    name,
    slug: slugify(name),
    isHidden: false,
    isDeleted: false,
    createdAt: null,
    updatedAt: null,
  }));
}

export function useMenu(): UseMenuValue {
  const isConfigured = db !== null;
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>(
    DEFAULT_MENU_CATEGORIES.map((name, index) => ({
      id: `default-${index}`,
      name,
      slug: slugify(name),
      isHidden: false,
      isDeleted: false,
      createdAt: null,
      updatedAt: null,
    }))
  );
  const [loadingItems, setLoadingItems] = useState(isConfigured);
  const [loadingCategories, setLoadingCategories] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!db) {
      return;
    }

    const itemsQuery = query(collection(db, "menu"), orderBy("displayOrder", "asc"));

    const unsubscribeItems = onSnapshot(
      itemsQuery,
      (snapshot) => {
        const nextItems = snapshot.docs.map(mapMenuItem).filter((item) => !item.isDeleted);
        setItems(sortByDisplayOrder(nextItems));
        setLoadingItems(false);
        setRuntimeError(null);
      },
      () => {
        setRuntimeError("Unable to load menu items.");
        setLoadingItems(false);
      }
    );

    const categoriesQuery = query(collection(db, "menuCategories"), orderBy("name", "asc"));

    const unsubscribeCategories = onSnapshot(
      categoriesQuery,
      (snapshot) => {
        const raw = snapshot.docs
          .map(mapMenuCategory)
          .filter((category) => category.name.length > 0 && !category.isDeleted);

        setCategories(normalizeCategories(raw));
        setLoadingCategories(false);
      },
      () => {
        setLoadingCategories(false);
      }
    );

    return () => {
      unsubscribeItems();
      unsubscribeCategories();
    };
  }, []);

  const error = useMemo(() => {
    if (!isConfigured) {
      return "Firestore is not configured.";
    }

    return runtimeError;
  }, [isConfigured, runtimeError]);

  const selectableCategories = useMemo(
    () => categories.filter((category) => !category.isHidden),
    [categories]
  );

  const saveMenuItem = async ({ adminUid, values, imageFile, editId, existingImage }: SaveMenuItemInput): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!adminUid.trim()) {
      throw new Error("Admin session is invalid. Please sign in again.");
    }

    const normalizedName = values.name.trim();
    const normalizedSlug = slugify(values.slug || normalizedName);
    const image = imageFile ? await uploadMenuImage(imageFile, normalizedSlug) : existingImage ?? "";

    const payload = {
      name: normalizedName,
      slug: normalizedSlug,
      description: values.description.trim(),
      category: values.category.trim(),
      price: Number(values.price),
      discountPrice: Number(values.discountPrice || "0"),
      image,
      veg: values.isVeg,
      isVeg: values.isVeg,
      featured: values.isFeatured,
      isFeatured: values.isFeatured,
      isBestSeller: values.isFeatured,
      available: values.isAvailable,
      isAvailable: values.isAvailable,
      displayOrder: Number(values.displayOrder),
      preparationTime: Number(values.preparationTime),
      ingredients: parseCommaSeparated(values.ingredients),
      spiceLevel: values.spiceLevel,
      tags: parseCommaSeparated(values.tags),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    };

    if (editId) {
      setBusyId(editId);
      try {
        await updateDoc(doc(db, "menu", editId), payload);
      } finally {
        setBusyId(null);
      }
      return;
    }

    setBusyId("create");
    try {
      await addDoc(collection(db, "menu"), {
        ...payload,
        createdAt: serverTimestamp(),
        isDeleted: false,
      });
    } finally {
      setBusyId(null);
    }
  };

  const deleteMenuItem = async (id: string, adminUid: string): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!adminUid.trim()) {
      throw new Error("Admin session is invalid. Please sign in again.");
    }

    setBusyId(id);
    try {
      await updateDoc(doc(db, "menu", id), {
        isDeleted: true,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
        deletedAt: serverTimestamp(),
      });
    } finally {
      setBusyId(null);
    }
  };

  const toggleAvailability = async (id: string, isAvailable: boolean, adminUid: string): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!adminUid.trim()) {
      throw new Error("Admin session is invalid. Please sign in again.");
    }

    setBusyId(id);
    try {
      await updateDoc(doc(db, "menu", id), {
        available: isAvailable,
        isAvailable,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    } finally {
      setBusyId(null);
    }
  };

  const toggleFeatured = async (id: string, isFeatured: boolean, adminUid: string): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!adminUid.trim()) {
      throw new Error("Admin session is invalid. Please sign in again.");
    }

    setBusyId(id);
    try {
      await updateDoc(doc(db, "menu", id), {
        featured: isFeatured,
        isFeatured,
        isBestSeller: isFeatured,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    } finally {
      setBusyId(null);
    }
  };

  const duplicateMenuItem = async (id: string, adminUid: string): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!adminUid.trim()) {
      throw new Error("Admin session is invalid. Please sign in again.");
    }

    const source = items.find((item) => item.id === id);
    if (!source) {
      throw new Error("Menu item not found.");
    }

    setBusyId(`duplicate-${id}`);
    try {
      await addDoc(collection(db, "menu"), {
        name: `${source.name} Copy`,
        slug: slugify(`${source.slug}-${Date.now()}`),
        description: source.description,
        category: source.category,
        price: source.price,
        discountPrice: source.discountPrice,
        image: source.image,
        veg: source.isVeg,
        isVeg: source.isVeg,
        featured: source.isFeatured,
        isFeatured: source.isFeatured,
        isBestSeller: source.isFeatured,
        available: source.isAvailable,
        isAvailable: source.isAvailable,
        displayOrder: source.displayOrder + 1,
        preparationTime: source.preparationTime,
        ingredients: source.ingredients,
        spiceLevel: source.spiceLevel,
        tags: source.tags,
        updatedBy: adminUid,
        isDeleted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } finally {
      setBusyId(null);
    }
  };

  const reorderMenuItems = async (draggedId: string, targetId: string): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    const firestore = db;

    if (draggedId === targetId) {
      return;
    }

    const working = [...items];
    const fromIndex = working.findIndex((item) => item.id === draggedId);
    const toIndex = working.findIndex((item) => item.id === targetId);

    if (fromIndex < 0 || toIndex < 0) {
      return;
    }

    const [moved] = working.splice(fromIndex, 1);
    working.splice(toIndex, 0, moved);

    const batch = writeBatch(firestore);
    working.forEach((item, index) => {
      batch.update(doc(firestore, "menu", item.id), {
        displayOrder: index,
        updatedAt: serverTimestamp(),
      });
    });

    setBusyId("reorder");
    try {
      await batch.commit();
    } finally {
      setBusyId(null);
    }
  };

  const addCategory = async (name: string): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error("Category name is required.");
    }

    await addDoc(collection(db, "menuCategories"), {
      name: trimmed,
      slug: slugify(trimmed),
      isHidden: false,
      isDeleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  };

  const renameCategory = async (categoryId: string, nextName: string): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    const trimmed = nextName.trim();
    if (!trimmed) {
      throw new Error("Category name is required.");
    }

    const currentCategory = categories.find((category) => category.id === categoryId);
    if (!currentCategory) {
      throw new Error("Category not found.");
    }

    if (currentCategory.name === trimmed) {
      return;
    }

    const relatedItemsSnapshot = await getDocs(
      query(collection(db, "menu"), where("category", "==", currentCategory.name))
    );
    const batch = writeBatch(db);

    setBusyId(`category-rename-${categoryId}`);
    try {
      batch.update(doc(db, "menuCategories", categoryId), {
        name: trimmed,
        slug: slugify(trimmed),
        updatedAt: serverTimestamp(),
      });

      for (const item of relatedItemsSnapshot.docs) {
        batch.update(item.ref, {
          category: trimmed,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } finally {
      setBusyId(null);
    }
  };

  const setCategoryHidden = async (categoryId: string, isHidden: boolean): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    setBusyId(`category-hide-${categoryId}`);
    try {
      await updateDoc(doc(db, "menuCategories", categoryId), {
        isHidden,
        updatedAt: serverTimestamp(),
      });
    } finally {
      setBusyId(null);
    }
  };

  const deleteEmptyCategory = async (categoryId: string): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    const category = categories.find((item) => item.id === categoryId);
    if (!category) {
      throw new Error("Category not found.");
    }

    const categoryItemsSnapshot = await getDocs(query(collection(db, "menu"), where("category", "==", category.name)));
    const hasActiveItems = categoryItemsSnapshot.docs
      .map(mapMenuItem)
      .some((item) => !item.isDeleted);

    if (hasActiveItems) {
      throw new Error("Only empty categories can be deleted.");
    }

    setBusyId(`category-delete-${categoryId}`);
    try {
      await updateDoc(doc(db, "menuCategories", categoryId), {
        isDeleted: true,
        updatedAt: serverTimestamp(),
      });
    } finally {
      setBusyId(null);
    }
  };

  return {
    items,
    categories,
    selectableCategories,
    loading: loadingItems || loadingCategories,
    error,
    isConfigured,
    busyId,
    saveMenuItem,
    deleteMenuItem,
    toggleAvailability,
    toggleFeatured,
    duplicateMenuItem,
    reorderMenuItems,
    addCategory,
    renameCategory,
    setCategoryHidden,
    deleteEmptyCategory,
  };
}
