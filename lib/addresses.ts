import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  type Firestore,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import {
  type AddressFormErrors,
  type AddressFormValues,
  type CustomerAddress,
} from "../types/address";

const MAX_ADDRESSES = 10;

function ensureDb(): Firestore {
  if (!db) {
    throw new Error("Firestore is not configured.");
  }

  return db;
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

function mapAddress(snapshot: QueryDocumentSnapshot): CustomerAddress {
  const data = snapshot.data() as Record<string, unknown>;
  const legacyAddressParts = [
    typeof data.house === "string" ? data.house : "",
    typeof data.building === "string" ? data.building : "",
    typeof data.street === "string" ? data.street : "",
  ]
    .map((part) => part.trim())
    .filter(Boolean);

  const fullAddress =
    typeof data.fullAddress === "string" && data.fullAddress.trim().length > 0
      ? data.fullAddress
      : legacyAddressParts.join(", ");
  const latitude =
    typeof data.latitude === "number"
      ? data.latitude
      : typeof data.latitude === "string" && data.latitude.trim().length > 0
        ? Number(data.latitude)
        : null;
  const longitude =
    typeof data.longitude === "number"
      ? data.longitude
      : typeof data.longitude === "string" && data.longitude.trim().length > 0
        ? Number(data.longitude)
        : null;

  return {
    id: snapshot.id,
    uid: typeof data.uid === "string" ? data.uid : "",
    label: data.label === "Work" || data.label === "Other" ? data.label : data.type === "Work" || data.type === "Other" ? data.type : "Home",
    fullAddress,
    landmark: typeof data.landmark === "string" ? data.landmark : "",
    city: typeof data.city === "string" ? data.city : "",
    state: typeof data.state === "string" ? data.state : "",
    pincode: typeof data.pincode === "string" ? data.pincode : "",
    latitude: Number.isFinite(latitude) ? latitude : null,
    longitude: Number.isFinite(longitude) ? longitude : null,
    isDefault: Boolean(data.isDefault),
    createdAt: parseDate(data.createdAt),
    updatedAt: parseDate(data.updatedAt),
  };
}

function normalizePincode(pincode: string): string {
  return pincode.replace(/\D/g, "");
}

function parseCoordinate(value: string): number | null {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function validateAddressForm(values: AddressFormValues): AddressFormErrors {
  const errors: AddressFormErrors = {};

  if (!values.fullAddress.trim() || values.fullAddress.trim().length < 8) {
    errors.fullAddress = "Please enter a complete address.";
  }

  if (!values.city.trim()) {
    errors.city = "City is required.";
  }

  if (!values.state.trim()) {
    errors.state = "State is required.";
  }

  if (!/^\d{6}$/.test(normalizePincode(values.pincode))) {
    errors.pincode = "Pincode must be a valid 6-digit number.";
  }

  const latitude = parseCoordinate(values.latitude);
  const longitude = parseCoordinate(values.longitude);

  if (!Number.isNaN(latitude) && latitude !== null && (latitude < -90 || latitude > 90)) {
    errors.latitude = "Latitude must be between -90 and 90.";
  }

  if (!Number.isNaN(longitude) && longitude !== null && (longitude < -180 || longitude > 180)) {
    errors.longitude = "Longitude must be between -180 and 180.";
  }

  if ((latitude === null) !== (longitude === null)) {
    errors.latitude = errors.latitude ?? "Provide both latitude and longitude together.";
    errors.longitude = errors.longitude ?? "Provide both latitude and longitude together.";
  }

  if (Number.isNaN(latitude)) {
    errors.latitude = "Latitude must be a valid number.";
  }

  if (Number.isNaN(longitude)) {
    errors.longitude = "Longitude must be a valid number.";
  }

  return errors;
}

function sanitizeAddressInput(values: AddressFormValues) {
  const latitude = parseCoordinate(values.latitude);
  const longitude = parseCoordinate(values.longitude);

  return {
    label: values.label,
    fullAddress: values.fullAddress.trim(),
    landmark: values.landmark.trim(),
    city: values.city.trim(),
    state: values.state.trim(),
    pincode: normalizePincode(values.pincode),
    latitude: Number.isNaN(latitude) ? null : latitude,
    longitude: Number.isNaN(longitude) ? null : longitude,
    isDefault: values.isDefault,
  };
}

function addressesQuery(uid: string) {
  const firestore = ensureDb();
  return query(collection(firestore, "customers", uid, "addresses"), orderBy("updatedAt", "desc"));
}

export function subscribeCustomerAddresses(
  uid: string,
  onChange: (addresses: CustomerAddress[]) => void,
  onError: (error: unknown) => void
): Unsubscribe {
  return onSnapshot(
    addressesQuery(uid),
    (snapshot) => {
      const mapped = snapshot.docs.map(mapAddress);
      const sorted = [...mapped].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
      onChange(sorted);
    },
    onError
  );
}

async function getExistingAddresses(uid: string): Promise<CustomerAddress[]> {
  const firestore = ensureDb();
  const snap = await getDocs(collection(firestore, "customers", uid, "addresses"));
  return snap.docs.map(mapAddress);
}

export async function addCustomerAddress(uid: string, values: AddressFormValues): Promise<void> {
  const firestore = ensureDb();
  const existing = await getExistingAddresses(uid);

  if (existing.length >= MAX_ADDRESSES) {
    throw new Error("You can save up to 10 addresses only.");
  }

  const next = sanitizeAddressInput(values);
  const shouldBeDefault = existing.length === 0 ? true : next.isDefault;
  const addressesRef = collection(firestore, "customers", uid, "addresses");
  const newRef = doc(addressesRef);
  const batch = writeBatch(firestore);

  if (shouldBeDefault) {
    for (const address of existing) {
      batch.update(doc(addressesRef, address.id), {
        isDefault: false,
        updatedAt: serverTimestamp(),
      });
    }
  }

  batch.set(newRef, {
    id: newRef.id,
    uid,
    ...next,
    isDefault: shouldBeDefault,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function updateCustomerAddress(uid: string, addressId: string, values: AddressFormValues): Promise<void> {
  const firestore = ensureDb();
  const addressesRef = collection(firestore, "customers", uid, "addresses");
  const targetRef = doc(addressesRef, addressId);
  const targetSnapshot = await getDoc(targetRef);

  if (!targetSnapshot.exists()) {
    throw new Error("Address not found.");
  }

  const existing = await getExistingAddresses(uid);
  const next = sanitizeAddressInput(values);
  const batch = writeBatch(firestore);

  if (next.isDefault) {
    for (const address of existing) {
      if (address.id === addressId) {
        continue;
      }

      batch.update(doc(addressesRef, address.id), {
        isDefault: false,
        updatedAt: serverTimestamp(),
      });
    }
  }

  batch.update(targetRef, {
    ...next,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function deleteCustomerAddress(uid: string, addressId: string): Promise<void> {
  const firestore = ensureDb();
  const addressesRef = collection(firestore, "customers", uid, "addresses");
  const targetRef = doc(addressesRef, addressId);
  const targetSnapshot = await getDoc(targetRef);

  if (!targetSnapshot.exists()) {
    return;
  }

  const existing = await getExistingAddresses(uid);
  const target = existing.find((address) => address.id === addressId);
  const batch = writeBatch(firestore);

  batch.delete(targetRef);

  if (target?.isDefault) {
    const fallback = existing.find((address) => address.id !== addressId);

    if (fallback) {
      batch.update(doc(addressesRef, fallback.id), {
        isDefault: true,
        updatedAt: serverTimestamp(),
      });
    }
  }

  await batch.commit();
}

export async function setDefaultCustomerAddress(uid: string, addressId: string): Promise<void> {
  const firestore = ensureDb();
  const addresses = await getExistingAddresses(uid);
  const addressesRef = collection(firestore, "customers", uid, "addresses");
  const batch = writeBatch(firestore);

  for (const address of addresses) {
    const isDefault = address.id === addressId;

    batch.update(doc(addressesRef, address.id), {
      isDefault,
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
}

export function formatAddressForDisplay(address: CustomerAddress): string {
  const parts = [
    address.fullAddress,
    address.landmark,
    address.city,
    address.state,
    address.pincode,
  ].filter((value) => value.trim().length > 0);

  return parts.join(", ");
}

export function getAddressErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: unknown }).code);

    if (code.includes("permission-denied")) {
      return "You do not have permission to manage addresses.";
    }

    if (code.includes("unavailable") || code.includes("network-request-failed")) {
      return "Network issue detected. Please check your internet and retry.";
    }

    if (code.includes("not-found")) {
      return "The address no longer exists.";
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unable to process your address request right now.";
}

export { MAX_ADDRESSES };
