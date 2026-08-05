"use client";

import { app } from "./firebase";
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
  type UserCredential,
} from "firebase/auth";

const customerAuth: Auth | null = typeof window !== "undefined" && app ? getAuth(app) : null;

let persistencePromise: Promise<void> | null = null;

function ensureAuth(): Auth {
  if (!customerAuth) {
    throw new Error("Firebase Authentication is not configured.");
  }

  return customerAuth;
}

async function ensurePersistence(instance: Auth): Promise<void> {
  if (!persistencePromise) {
    persistencePromise = setPersistence(instance, browserLocalPersistence).catch((error) => {
      persistencePromise = null;
      throw error;
    });
  }

  await persistencePromise;
}

export function isCustomerAuthConfigured(): boolean {
  return customerAuth !== null;
}

export async function signInCustomerWithEmail(email: string, password: string): Promise<UserCredential> {
  const auth = ensureAuth();
  await ensurePersistence(auth);
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signUpCustomerWithEmail(email: string, password: string): Promise<UserCredential> {
  const auth = ensureAuth();
  await ensurePersistence(auth);
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export async function sendCustomerPasswordReset(email: string): Promise<void> {
  const auth = ensureAuth();
  await ensurePersistence(auth);
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutCustomer(): Promise<void> {
  const auth = ensureAuth();
  await signOut(auth);
}

export function observeCustomerAuthState(callback: (user: User | null) => void): () => void {
  const auth = ensureAuth();
  void ensurePersistence(auth);
  return onAuthStateChanged(auth, callback);
}

export function getCustomerAuthInstance(): Auth {
  return ensureAuth();
}

export type { User, UserCredential };
