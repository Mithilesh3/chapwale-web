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
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { db, storage } from "../lib/firebase";
import {
  COUPON_COLLECTION,
  COUPON_USAGE_COLLECTION,
  mapCoupon,
  mapCouponUsage,
  normalizeCouponCode,
  parseCommaSeparated,
  validateCouponForm,
  type Coupon,
  type CouponDashboardStats,
  type CouponFormValues,
  type CouponUsage,
} from "../lib/coupon";
import { deriveCouponStats } from "../lib/admin/coupons";

export type CouponSearchFilter = "all" | "active" | "inactive" | "expired";

type SaveCouponInput = {
  adminUid: string;
  values: CouponFormValues;
  bannerFile: File | null;
  editId?: string;
  existingBanner?: string;
};

type UseCouponsValue = {
  coupons: Coupon[];
  usage: CouponUsage[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  busyId: string | null;
  stats: CouponDashboardStats;
  validateForm: (values: CouponFormValues) => Record<string, string>;
  saveCoupon: (input: SaveCouponInput) => Promise<void>;
  duplicateCoupon: (coupon: Coupon) => Promise<void>;
  toggleCouponActive: (id: string, isActive: boolean, adminUid: string) => Promise<void>;
  deleteCoupon: (id: string, adminUid: string) => Promise<void>;
};

async function compressBanner(file: File): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Unable to read banner image."));
      img.src = objectUrl;
    });

    const maxDimension = 1400;
    const ratio = Math.min(1, maxDimension / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * ratio));
    const height = Math.max(1, Math.round(image.height * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Unable to process image.");
    }

    context.drawImage(image, 0, 0, width, height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Unable to compress image."));
            return;
          }

          resolve(blob);
        },
        "image/webp",
        0.82
      );
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function uploadCouponBanner(file: File, code: string): Promise<string> {
  if (!storage) {
    throw new Error("Firebase Storage is not configured.");
  }

  const compressed = await compressBanner(file);
  const bannerRef = ref(storage, `coupons/${code}-${Date.now()}.webp`);
  await uploadBytes(bannerRef, compressed, { contentType: "image/webp" });
  return getDownloadURL(bannerRef);
}

export function useCoupons(): UseCouponsValue {
  const isConfigured = db !== null;
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [usage, setUsage] = useState<CouponUsage[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(isConfigured);
  const [loadingUsage, setLoadingUsage] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!db) {
      return;
    }

    const couponsQuery = query(collection(db, COUPON_COLLECTION), orderBy("priority", "desc"));
    const usageQuery = query(collection(db, COUPON_USAGE_COLLECTION), orderBy("usedAt", "desc"));

    const unsubCoupons = onSnapshot(
      couponsQuery,
      (snapshot) => {
        setCoupons(snapshot.docs.map(mapCoupon).filter((coupon) => !coupon.isDeleted));
        setLoadingCoupons(false);
        setRuntimeError(null);
      },
      () => {
        setRuntimeError("Unable to load coupons.");
        setLoadingCoupons(false);
      }
    );

    const unsubUsage = onSnapshot(
      usageQuery,
      (snapshot) => {
        setUsage(snapshot.docs.map(mapCouponUsage));
        setLoadingUsage(false);
      },
      () => {
        setLoadingUsage(false);
      }
    );

    return () => {
      unsubCoupons();
      unsubUsage();
    };
  }, []);

  const error = useMemo(() => {
    if (!isConfigured) {
      return "Firestore is not configured.";
    }

    return runtimeError;
  }, [isConfigured, runtimeError]);

  const stats = useMemo(() => deriveCouponStats(coupons, usage), [coupons, usage]);

  const saveCoupon = async ({ adminUid, values, bannerFile, editId, existingBanner }: SaveCouponInput) => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!adminUid.trim()) {
      throw new Error("Admin session is invalid. Please sign in again.");
    }

    const formErrors = validateCouponForm(values);
    if (Object.keys(formErrors).length > 0) {
      throw new Error("Please fix coupon validation errors.");
    }

    const codeNormalized = normalizeCouponCode(values.code);
    const bannerImage = bannerFile
      ? await uploadCouponBanner(bannerFile, codeNormalized)
      : existingBanner ?? values.bannerImage;

    const payload = {
      code: codeNormalized,
      codeNormalized,
      title: values.title.trim(),
      description: values.description.trim(),
      offerType: values.offerType,
      discountType: values.discountType,
      discountValue: Number(values.discountValue),
      minimumOrder: Number(values.minimumOrderAmount || "0"),
      minimumOrderAmount: Number(values.minimumOrderAmount || "0"),
      maximumDiscount: Number(values.maximumDiscount || "0"),
      applicableCategories: parseCommaSeparated(values.applicableCategories),
      applicableMenuItems: parseCommaSeparated(values.applicableMenuItems),
      excludeCategories: parseCommaSeparated(values.excludeCategories),
      excludeMenuItems: parseCommaSeparated(values.excludeMenuItems),
      firstOrderOnly: values.firstOrderOnly,
      newCustomerOnly: values.newCustomerOnly,
      customerIdsAllowed: parseCommaSeparated(values.customerIdsAllowed),
      maximumUses: Number(values.maximumUses || "0"),
      usageLimit: Number(values.maximumUses || "0"),
      perCustomerLimit: Number(values.perCustomerLimit || "0"),
      usagePerCustomer: Number(values.perCustomerLimit || "0"),
      validFrom: values.validFrom ? new Date(values.validFrom) : null,
      startDate: values.validFrom ? new Date(values.validFrom) : null,
      validUntil: values.validUntil ? new Date(values.validUntil) : null,
      endDate: values.validUntil ? new Date(values.validUntil) : null,
      status: values.isActive ? "active" : "inactive",
      isActive: values.isActive,
      autoApply: values.autoApply,
      bannerImage,
      priority: Number(values.priority || "0"),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    };

    if (editId) {
      const existingQuery = query(
        collection(db, COUPON_COLLECTION),
        where("codeNormalized", "==", codeNormalized),
        where("isDeleted", "==", false)
      );
      const existingSnapshot = await getDocs(existingQuery);

      const duplicate = existingSnapshot.docs.some((snapshot) => snapshot.id !== editId);
      if (duplicate) {
        throw new Error("Coupon code already exists.");
      }

      setBusyId(editId);
      try {
        await updateDoc(doc(db, COUPON_COLLECTION, editId), payload);
      } finally {
        setBusyId(null);
      }
      return;
    }

    const existingQuery = query(
      collection(db, COUPON_COLLECTION),
      where("codeNormalized", "==", codeNormalized),
      where("isDeleted", "==", false)
    );
    const existingSnapshot = await getDocs(existingQuery);

    if (existingSnapshot.size > 0) {
      throw new Error("Coupon code already exists.");
    }

    setBusyId("create");
    try {
      await addDoc(collection(db, COUPON_COLLECTION), {
        ...payload,
        usedCount: 0,
        totalUsed: 0,
        isDeleted: false,
        createdAt: serverTimestamp(),
      });
    } finally {
      setBusyId(null);
    }
  };

  const duplicateCoupon = async (coupon: Coupon) => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    const duplicateCode = `${coupon.code}-COPY-${Date.now().toString().slice(-4)}`;

    await addDoc(collection(db, COUPON_COLLECTION), {
      code: duplicateCode,
      codeNormalized: normalizeCouponCode(duplicateCode),
      title: `${coupon.title} (Copy)`,
      description: coupon.description,
      offerType: coupon.offerType,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minimumOrder: coupon.minimumOrderAmount,
      minimumOrderAmount: coupon.minimumOrderAmount,
      maximumDiscount: coupon.maximumDiscount,
      applicableCategories: coupon.applicableCategories,
      applicableMenuItems: coupon.applicableMenuItems,
      excludeCategories: coupon.excludeCategories,
      excludeMenuItems: coupon.excludeMenuItems,
      firstOrderOnly: coupon.firstOrderOnly,
      newCustomerOnly: coupon.newCustomerOnly,
      customerIdsAllowed: coupon.customerIdsAllowed,
      maximumUses: coupon.maximumUses,
      usageLimit: coupon.maximumUses,
      perCustomerLimit: coupon.perCustomerLimit,
      usagePerCustomer: coupon.perCustomerLimit,
      validFrom: coupon.validFrom,
      startDate: coupon.validFrom,
      validUntil: coupon.validUntil,
      endDate: coupon.validUntil,
      autoApply: coupon.autoApply,
      bannerImage: coupon.bannerImage,
      priority: coupon.priority,
      usedCount: 0,
      totalUsed: 0,
      status: "inactive",
      isActive: false,
      isDeleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  };

  const toggleCouponActive = async (id: string, isActive: boolean, adminUid: string) => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!adminUid.trim()) {
      throw new Error("Admin session is invalid. Please sign in again.");
    }

    setBusyId(id);
    try {
      await updateDoc(doc(db, COUPON_COLLECTION, id), {
        status: isActive ? "active" : "inactive",
        isActive,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    } finally {
      setBusyId(null);
    }
  };

  const deleteCoupon = async (id: string, adminUid: string) => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!adminUid.trim()) {
      throw new Error("Admin session is invalid. Please sign in again.");
    }

    setBusyId(id);
    try {
      await updateDoc(doc(db, COUPON_COLLECTION, id), {
        isDeleted: true,
        status: "inactive",
        isActive: false,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    } finally {
      setBusyId(null);
    }
  };

  return {
    coupons,
    usage,
    loading: loadingCoupons || loadingUsage,
    error,
    isConfigured,
    busyId,
    stats,
    validateForm: validateCouponForm,
    saveCoupon,
    duplicateCoupon,
    toggleCouponActive,
    deleteCoupon,
  };
}
