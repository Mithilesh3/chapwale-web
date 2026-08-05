import { doc, serverTimestamp, updateDoc, type Firestore } from "firebase/firestore";
import {
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type FirebaseStorage,
} from "firebase/storage";
import { db, storage } from "./firebase";
import { type ProfileSaveInput } from "../types/profile";

function ensureDb(): Firestore {
  if (!db) {
    throw new Error("Firestore is not configured.");
  }

  return db;
}

function ensureStorage(): FirebaseStorage {
  if (!storage) {
    throw new Error("Storage is not configured.");
  }

  return storage;
}

export function getProfileErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: unknown }).code);

    if (code.includes("permission-denied")) {
      return "You do not have permission to update this profile.";
    }

    if (code.includes("unavailable") || code.includes("network-request-failed")) {
      return "Network issue detected. Please check your connection and try again.";
    }

    if (code.includes("storage/unauthorized") || code.includes("storage/cannot-slice-blob")) {
      return "Unable to upload this image right now. Please try another image.";
    }

    if (code.includes("storage/retry-limit-exceeded")) {
      return "Image upload is taking too long. Please retry.";
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Something went wrong while updating your profile. Please try again.";
}

export async function uploadCustomerProfileImage(
  uid: string,
  file: File,
  onProgress: (progress: number) => void
): Promise<string> {
  const firebaseStorage = ensureStorage();
  const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "-");
  const imageRef = ref(firebaseStorage, `customers/${uid}/profile/${Date.now()}-${safeName}`);

  return new Promise((resolve, reject) => {
    const uploadTask = uploadBytesResumable(imageRef, file, {
      contentType: file.type,
      cacheControl: "public,max-age=31536000",
    });

    uploadTask.on(
      "state_changed",
      (snapshot) => {
        const progress = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        onProgress(progress);
      },
      (error) => {
        reject(error);
      },
      async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(url);
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

export async function saveCustomerProfile(input: ProfileSaveInput): Promise<void> {
  const firestore = ensureDb();
  const profileRef = doc(firestore, "customers", input.uid);
  const trimmedName = input.fullName.trim();

  await updateDoc(profileRef, {
    name: trimmedName,
    fullName: trimmedName,
    email: input.email.trim(),
    photoURL: input.photoURL,
    updatedAt: serverTimestamp(),
  });
}
