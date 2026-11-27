"use client";

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import { app } from "./firebase";
import { getBrowserAuth } from "./firebase-client-auth";

// Same Auth instance as the customer website; persistence is set once in getBrowserAuth.
const auth: Auth | null = typeof window !== "undefined" && app ? getBrowserAuth(app) : null;

function ensureAuth(): Auth {
  if (!auth) {
    throw new Error("Firebase Auth is not configured.");
  }

  return auth;
}

export function isAdminAuthConfigured(): boolean {
  return auth !== null;
}

export async function signInAdmin(email: string, password: string): Promise<User> {
  const instance = ensureAuth();
  const credential = await signInWithEmailAndPassword(instance, email.trim(), password);
  return credential.user;
}

export async function signOutAdmin(): Promise<void> {
  const instance = ensureAuth();
  await signOut(instance);
}

export function observeAdminAuthState(callback: (user: User | null) => void): () => void {
  const instance = ensureAuth();
  return onAuthStateChanged(instance, callback);
}

export type { User };
