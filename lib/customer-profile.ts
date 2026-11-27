import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import { db } from "./firebase";
import { type CustomerProfile } from "../types/customer";
import { isValidIndianMobile } from "./phone";

function normalizeIndianPhone(value: string): string {
  const digits = value.replace(/\D/g, "");

  if (digits.startsWith("91") && digits.length === 12) {
    return digits.slice(2);
  }

  return digits;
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

function normalizeProfile(uid: string, data: Record<string, unknown>): CustomerProfile {
  const normalizedName =
    typeof data.fullName === "string"
      ? data.fullName
      : typeof data.name === "string"
        ? data.name
        : "";

  const totalOrders = typeof data.totalOrders === "number" ? data.totalOrders : 0;
  const totalSpent = typeof data.totalSpent === "number" ? data.totalSpent : 0;

  return {
    uid,
    name: normalizedName,
    fullName: normalizedName,
    phone: typeof data.phone === "string" ? data.phone : "",
    email: typeof data.email === "string" ? data.email : "",
    photoURL: typeof data.photoURL === "string" ? data.photoURL : "",
    authMethod: data.authMethod === "email" ? "email" : "phone",
    isBlocked: Boolean(data.isBlocked),
    totalOrders,
    totalSpent,
    isProfileComplete: Boolean(data.isProfileComplete),
    createdAt: parseDate(data.createdAt),
    lastLogin: parseDate(data.lastLogin),
    updatedAt: parseDate(data.updatedAt),
  };
}

function ensureDb(): Firestore {
  if (!db) {
    throw new Error("Firestore is not configured.");
  }

  return db;
}

export async function getCustomerProfile(uid: string): Promise<CustomerProfile | null> {
  const firestore = ensureDb();
  const reference = doc(firestore, "customers", uid);
  const snapshot = await getDoc(reference);

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data() as Record<string, unknown>;
  return normalizeProfile(uid, data);
}

export type ProfileSaveInput = {
  uid: string;
  fullName: string;
  phone: string;
  /** Optional: when omitted, an email already stored on the profile is kept as is. */
  email?: string;
  authMethod: "phone" | "email";
};

/**
 * The profile fields written when a customer completes their profile (timestamps are added
 * by the caller). Pure, so it can be tested without Firestore:
 * - the phone entered on the form is saved when it is a valid 10-digit mobile number;
 * - email is never required: it is only written when given, so a stored email is never erased;
 * - blocked status and order totals of an existing profile are preserved.
 */
export function buildProfileSaveFields(
  existingData: Record<string, unknown> | null,
  input: ProfileSaveInput
): Record<string, unknown> {
  const trimmedName = input.fullName.trim();
  const inputPhone = normalizeIndianPhone(input.phone);
  const emailField = typeof input.email === "string" ? { email: input.email.trim() } : {};

  if (!existingData) {
    return {
      uid: input.uid,
      name: trimmedName,
      fullName: trimmedName,
      phone: inputPhone,
      email: typeof input.email === "string" ? input.email.trim() : "",
      authMethod: input.authMethod,
      isBlocked: false,
      totalOrders: 0,
      totalSpent: 0,
      isProfileComplete: true,
    };
  }

  const existingPhone = typeof existingData.phone === "string" ? normalizeIndianPhone(existingData.phone) : "";

  return {
    uid: input.uid,
    name: trimmedName,
    fullName: trimmedName,
    phone: isValidIndianMobile(inputPhone) ? inputPhone : existingPhone || inputPhone,
    ...emailField,
    authMethod: input.authMethod,
    isBlocked: typeof existingData.isBlocked === "boolean" ? existingData.isBlocked : false,
    totalOrders: typeof existingData.totalOrders === "number" ? existingData.totalOrders : 0,
    totalSpent: typeof existingData.totalSpent === "number" ? existingData.totalSpent : 0,
    isProfileComplete: true,
  };
}

export async function createOrUpdateCustomerProfile(input: ProfileSaveInput): Promise<void> {
  const firestore = ensureDb();
  const reference = doc(firestore, "customers", input.uid);
  const existing = await getDoc(reference);
  const existingData = existing.exists() ? (existing.data() as Record<string, unknown>) : null;
  const fields = buildProfileSaveFields(existingData, input);

  await setDoc(
    reference,
    existingData
      ? { ...fields, lastLogin: serverTimestamp(), updatedAt: serverTimestamp() }
      : { ...fields, createdAt: serverTimestamp(), lastLogin: serverTimestamp(), updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function updateCustomerLastLogin(uid: string): Promise<void> {
  const firestore = ensureDb();
  const reference = doc(firestore, "customers", uid);
  await updateDoc(reference, { lastLogin: serverTimestamp() });
}

export async function updateCustomerProfile(input: {
  uid: string;
  fullName: string;
  email: string;
  photoURL?: string;
}): Promise<void> {
  const firestore = ensureDb();
  const reference = doc(firestore, "customers", input.uid);

  const payload: Record<string, unknown> = {
    name: input.fullName.trim(),
    fullName: input.fullName.trim(),
    email: input.email.trim(),
    updatedAt: serverTimestamp(),
  };

  if (typeof input.photoURL === "string") {
    payload.photoURL = input.photoURL;
  }

  await updateDoc(reference, payload);
}

export async function ensureCustomerProfileFromAuthUser(input: {
  uid: string;
  phone: string;
  name: string;
  email: string;
  photoURL: string;
}): Promise<void> {
  const firestore = ensureDb();
  const reference = doc(firestore, "customers", input.uid);
  const snapshot = await getDoc(reference);
  const normalizedAuthPhone = normalizeIndianPhone(input.phone);

  if (!snapshot.exists()) {
    const trimmedName = input.name.trim();
    const trimmedEmail = input.email.trim();

    await setDoc(
      reference,
      {
        uid: input.uid,
        phone: normalizedAuthPhone,
        name: trimmedName,
        fullName: trimmedName,
        email: trimmedEmail,
        photoURL: input.photoURL,
        authMethod: "phone",
        isBlocked: false,
        totalOrders: 0,
        totalSpent: 0,
        isProfileComplete: Boolean(trimmedName),
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return;
  }

  const existing = snapshot.data() as Record<string, unknown>;
  const mergedName =
    typeof existing.fullName === "string" && existing.fullName.trim().length > 0
      ? existing.fullName.trim()
      : typeof existing.name === "string" && existing.name.trim().length > 0
        ? existing.name.trim()
        : input.name.trim();
  const mergedEmail =
    typeof existing.email === "string" && existing.email.trim().length > 0
      ? existing.email.trim()
      : input.email.trim();
  const mergedPhotoURL =
    typeof existing.photoURL === "string" && existing.photoURL.trim().length > 0
      ? existing.photoURL
      : input.photoURL;
  const mergedPhone =
    typeof existing.phone === "string" && normalizeIndianPhone(existing.phone).length > 0
      ? normalizeIndianPhone(existing.phone)
      : normalizedAuthPhone;

  await setDoc(
    reference,
    {
      uid: input.uid,
      phone: mergedPhone,
      name: mergedName,
      fullName: mergedName,
      email: mergedEmail,
      photoURL: mergedPhotoURL,
      isBlocked: typeof existing.isBlocked === "boolean" ? existing.isBlocked : false,
      totalOrders: typeof existing.totalOrders === "number" ? existing.totalOrders : 0,
      totalSpent: typeof existing.totalSpent === "number" ? existing.totalSpent : 0,
      isProfileComplete:
        typeof existing.isProfileComplete === "boolean"
          ? existing.isProfileComplete
          : Boolean(mergedName),
      lastLogin: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function findCustomerProfileByPhone(phone: string): Promise<CustomerProfile | null> {
  const firestore = ensureDb();
  const normalizedPhone = phone.replace(/\D/g, "").replace(/^91/, "").slice(-10);

  if (!normalizedPhone) {
    return null;
  }

  const customersRef = collection(firestore, "customers");
  const phoneQuery = query(customersRef, where("phone", "==", normalizedPhone), limit(1));
  const snapshot = await getDocs(phoneQuery);

  if (!snapshot.empty) {
    const match = snapshot.docs[0];
    return normalizeProfile(match.id, match.data() as Record<string, unknown>);
  }

  const prefixedPhoneQuery = query(customersRef, where("phone", "==", `+91${normalizedPhone}`), limit(1));
  const prefixedSnapshot = await getDocs(prefixedPhoneQuery);

  if (prefixedSnapshot.empty) {
    return null;
  }

  const prefixedMatch = prefixedSnapshot.docs[0];
  return normalizeProfile(prefixedMatch.id, prefixedMatch.data() as Record<string, unknown>);
}
