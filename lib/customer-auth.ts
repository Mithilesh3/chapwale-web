"use client";

import { app } from "./firebase";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
  type UserCredential,
} from "firebase/auth";

import { getBrowserAuth } from "./firebase-client-auth";

// Same Auth instance as the admin panel (one Firebase app); persistence is set once in getBrowserAuth.
const customerAuth: Auth | null = typeof window !== "undefined" && app ? getBrowserAuth(app) : null;

function ensureAuth(): Auth {
  if (!customerAuth) {
    throw new Error("Firebase Authentication is not configured.");
  }

  return customerAuth;
}

export function isCustomerAuthConfigured(): boolean {
  return customerAuth !== null;
}

export async function signInCustomerWithEmail(email: string, password: string): Promise<UserCredential> {
  const auth = ensureAuth();
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signUpCustomerWithEmail(email: string, password: string): Promise<UserCredential> {
  const auth = ensureAuth();
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export async function sendCustomerPasswordReset(email: string): Promise<void> {
  const auth = ensureAuth();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutCustomer(): Promise<void> {
  const auth = ensureAuth();
  await signOut(auth);
}

export function observeCustomerAuthState(callback: (user: User | null) => void): () => void {
  const auth = ensureAuth();
  return onAuthStateChanged(auth, callback);
}

export function getCustomerAuthInstance(): Auth {
  return ensureAuth();
}

export type { User, UserCredential };
