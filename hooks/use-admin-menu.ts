"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { prepareAdminImage, type ImageKind } from "../lib/admin/image-upload";
import { buildPricingFields } from "../lib/menu-pricing";
import {
  MENU_CATEGORIES_COLLECTION,
  MENU_ITEMS_COLLECTION,
  mapAdminCategory,
  mapAdminDish,
  slugifyId,
  type AdminCategory,
  type AdminDish,
  type DishFormValues,
} from "../lib/admin/menu-items";

type UseAdminMenuValue = {
  dishes: AdminDish[];
  categories: AdminCategory[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  saveDish: (values: DishFormValues, editId: string | null, adminUid: string) => Promise<void>;
  setDishAvailability: (dishId: string, isAvailable: boolean, adminUid: string) => Promise<void>;
  deleteDish: (dishId: string, adminUid: string) => Promise<void>;
  /** Resizes/compresses an image in the browser and returns the value to store. */
  uploadImage: (file: File, kind: ImageKind) => Promise<string>;
  addCategory: (name: string, image?: string) => Promise<string>;
  /** Sets or (with "") removes a category's uploaded image. */
  setCategoryImage: (categoryId: string, image: string) => Promise<void>;
  renameCategory: (categoryId: string, name: string) => Promise<void>;
  setCategoryHidden: (categoryId: string, isHidden: boolean) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
};

function requireDb() {
  if (!db) {
    throw new Error("Firestore is not configured.");
  }

  return db;
}

export function useAdminMenu(): UseAdminMenuValue {
  const isConfigured = db !== null;
  const [dishes, setDishes] = useState<AdminDish[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loadingDishes, setLoadingDishes] = useState(isConfigured);
  const [loadingCategories, setLoadingCategories] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  useEffect(() => {
    if (!db) {
      return;
    }

    // No orderBy: Firestore drops documents that lack the ordered field. Sort in memory.
    const unsubscribeDishes = onSnapshot(
      collection(db, MENU_ITEMS_COLLECTION),
      (snapshot) => {
        const mapped = snapshot.docs
          .map(mapAdminDish)
          .filter((dish): dish is AdminDish => dish !== null)
          .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name, "en-IN"));
        setDishes(mapped);
        setLoadingDishes(false);
        setRuntimeError(null);
      },
      () => {
        setRuntimeError("Unable to load dishes. Check your connection and admin access.");
        setLoadingDishes(false);
      }
    );

    const unsubscribeCategories = onSnapshot(
      collection(db, MENU_CATEGORIES_COLLECTION),
      (snapshot) => {
        const mapped = snapshot.docs
          .map(mapAdminCategory)
          .filter((category): category is AdminCategory => category !== null)
          .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name, "en-IN"));
        setCategories(mapped);
        setLoadingCategories(false);
      },
      () => {
        setRuntimeError("Unable to load categories.");
        setLoadingCategories(false);
      }
    );

    return () => {
      unsubscribeDishes();
      unsubscribeCategories();
    };
  }, []);

  const saveDish = useCallback(
    async (values: DishFormValues, editId: string | null, adminUid: string) => {
      const firestore = requireDb();

      const pricingFields = values.hasPortions
        ? buildPricingFields({
            model: "half_full",
            firstLabel: values.firstLabel,
            firstPrice: Number(values.firstPrice),
            secondLabel: values.secondLabel,
            secondPrice: Number(values.secondPrice),
          })
        : buildPricingFields({ model: "single", price: Number(values.price) });

      const fields: Record<string, unknown> = {
        name: values.name.trim(),
        description: values.description.trim(),
        categoryId: values.categoryId,
        image: values.image.trim(),
        veg: values.isVeg,
        isVeg: values.isVeg,
        available: values.isAvailable,
        isAvailable: values.isAvailable,
        ...pricingFields,
        updatedAt: serverTimestamp(),
        updatedBy: adminUid,
      };

      if (editId) {
        await updateDoc(doc(firestore, MENU_ITEMS_COLLECTION, editId), fields);
        return;
      }

      // Same id pattern as the existing items: item-<category>-<dish>.
      const baseId = `item-${values.categoryId.replace(/^cat-/, "")}-${slugifyId(values.name) || "dish"}`;
      let newId = baseId;
      for (let attempt = 2; (await getDoc(doc(firestore, MENU_ITEMS_COLLECTION, newId))).exists(); attempt += 1) {
        newId = `${baseId}-${attempt}`;
      }

      const nextSortOrder = dishes.reduce((max, dish) => Math.max(max, dish.sortOrder), -1) + 1;

      await setDoc(doc(firestore, MENU_ITEMS_COLLECTION, newId), {
        id: newId,
        ...fields,
        featured: false,
        bestSeller: false,
        gst: 5,
        discount: 0,
        discountPrice: 0,
        offerPrice: 0,
        preparationTime: 15,
        sortOrder: nextSortOrder,
        isDeleted: false,
        createdAt: serverTimestamp(),
        createdBy: adminUid,
      });
    },
    [dishes]
  );

  const setDishAvailability = useCallback(async (dishId: string, isAvailable: boolean, adminUid: string) => {
    await updateDoc(doc(requireDb(), MENU_ITEMS_COLLECTION, dishId), {
      available: isAvailable,
      isAvailable,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
  }, []);

  // Soft delete (same as the existing admin delete): the record is kept but hidden everywhere.
  const deleteDish = useCallback(async (dishId: string, adminUid: string) => {
    await updateDoc(doc(requireDb(), MENU_ITEMS_COLLECTION, dishId), {
      isDeleted: true,
      deletedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
  }, []);

  const uploadImage = useCallback((file: File, kind: ImageKind) => prepareAdminImage(file, kind), []);

  const addCategory = useCallback(
    async (name: string, image = "") => {
      const firestore = requireDb();
      const trimmed = name.trim();

      if (trimmed.length < 2) {
        throw new Error("Enter a category name.");
      }

      if (categories.some((category) => category.name.toLowerCase() === trimmed.toLowerCase())) {
        throw new Error("A category with this name already exists.");
      }

      const baseId = `cat-${slugifyId(trimmed) || "category"}`;
      let newId = baseId;
      for (let attempt = 2; (await getDoc(doc(firestore, MENU_CATEGORIES_COLLECTION, newId))).exists(); attempt += 1) {
        newId = `${baseId}-${attempt}`;
      }

      const nextSortOrder = categories.reduce((max, category) => Math.max(max, category.sortOrder), -1) + 1;

      await setDoc(doc(firestore, MENU_CATEGORIES_COLLECTION, newId), {
        id: newId,
        name: trimmed,
        image,
        sortOrder: nextSortOrder,
        isDeleted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return newId;
    },
    [categories]
  );

  const renameCategory = useCallback(
    async (categoryId: string, name: string) => {
      const trimmed = name.trim();

      if (trimmed.length < 2) {
        throw new Error("Enter a category name.");
      }

      if (categories.some((category) => category.id !== categoryId && category.name.toLowerCase() === trimmed.toLowerCase())) {
        throw new Error("A category with this name already exists.");
      }

      // Dishes link by categoryId, so renaming the category is enough.
      await updateDoc(doc(requireDb(), MENU_CATEGORIES_COLLECTION, categoryId), {
        name: trimmed,
        updatedAt: serverTimestamp(),
      });
    },
    [categories]
  );

  // "" removes the uploaded image; the website then shows its bundled category photo again.
  const setCategoryImage = useCallback(async (categoryId: string, image: string) => {
    await updateDoc(doc(requireDb(), MENU_CATEGORIES_COLLECTION, categoryId), {
      image,
      updatedAt: serverTimestamp(),
    });
  }, []);

  const setCategoryHidden = useCallback(async (categoryId: string, isHidden: boolean) => {
    await updateDoc(doc(requireDb(), MENU_CATEGORIES_COLLECTION, categoryId), {
      isHidden,
      updatedAt: serverTimestamp(),
    });
  }, []);

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      const dishCount = dishes.filter((dish) => dish.categoryId === categoryId).length;

      if (dishCount > 0) {
        throw new Error(
          `This category still has ${dishCount} dish${dishCount === 1 ? "" : "es"}. Move or delete them first.`
        );
      }

      await updateDoc(doc(requireDb(), MENU_CATEGORIES_COLLECTION, categoryId), {
        isDeleted: true,
        updatedAt: serverTimestamp(),
      });
    },
    [dishes]
  );

  const error = useMemo(() => (isConfigured ? runtimeError : "Firestore is not configured."), [isConfigured, runtimeError]);

  return {
    dishes,
    categories,
    loading: loadingDishes || loadingCategories,
    error,
    isConfigured,
    saveDish,
    setDishAvailability,
    deleteDish,
    uploadImage,
    addCategory,
    setCategoryImage,
    renameCategory,
    setCategoryHidden,
    deleteCategory,
  };
}
