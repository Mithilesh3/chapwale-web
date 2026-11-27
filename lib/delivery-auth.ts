"use client";

import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import { collection, getFirestore, onSnapshot, query, where } from "firebase/firestore";
import { getBrowserAuth } from "./firebase-client-auth";

// The Delivery Boy Portal signs in on its own named Firebase app, so its session is separate
// from the customer website (the site-wide customer provider would otherwise treat a delivery
// boy as a customer and create a customer profile for them).
const APP_NAME = "delivery-portal";

let cachedAuth: Auth | null = null;

export function getDeliveryAuth(): Auth | null {
  if (typeof window === "undefined") {
    return null;
  }

  if (cachedAuth) {
    return cachedAuth;
  }

  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };

  if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) {
    return null;
  }

  const app: FirebaseApp = getApps().find((candidate) => candidate.name === APP_NAME) ?? initializeApp(config, APP_NAME);
  cachedAuth = getBrowserAuth(app);
  return cachedAuth;
}

export async function signInDeliveryBoy(email: string, password: string): Promise<User> {
  const auth = getDeliveryAuth();

  if (!auth) {
    throw new Error("Login is unavailable right now.");
  }

  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    return credential.user;
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String((error as { code: unknown }).code) : "";

    if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found") || code.includes("invalid-email")) {
      throw new Error("Incorrect email or password.");
    }

    if (code.includes("too-many-requests")) {
      throw new Error("Too many attempts. Please wait a few minutes and try again.");
    }

    if (code.includes("network-request-failed")) {
      throw new Error("No internet connection. Please try again.");
    }

    if (code.includes("user-disabled")) {
      throw new Error("This account has been disabled. Please contact the restaurant.");
    }

    throw new Error("Could not sign in. Please try again.");
  }
}

export async function signOutDeliveryBoy(): Promise<void> {
  const auth = getDeliveryAuth();
  if (auth) {
    await signOut(auth);
  }
}

export function observeDeliveryBoy(callback: (user: User | null) => void): () => void {
  const auth = getDeliveryAuth();

  if (!auth) {
    callback(null);
    return () => {};
  }

  return onAuthStateChanged(auth, callback);
}

/**
 * Real-time "something changed" signal for the rider's assigned orders (Firestore listener on
 * the rider's own app/session). The order data itself still comes from /api/delivery/orders.
 * Returns an unsubscribe function; calls onError if the rules or network refuse the listener,
 * so the caller can rely on polling instead.
 */
export function watchAssignedOrders(uid: string, onChange: () => void, onError: () => void): () => void {
  const auth = getDeliveryAuth();
  if (!auth) {
    onError();
    return () => undefined;
  }
  const firestore = getFirestore(auth.app);
  let first = true;
  return onSnapshot(
    query(collection(firestore, "orders"), where("assignedDeliveryBoyUid", "==", uid)),
    () => {
      // The first snapshot is the current state (already loaded); react to later changes.
      if (first) {
        first = false;
        return;
      }
      onChange();
    },
    () => onError()
  );
}
