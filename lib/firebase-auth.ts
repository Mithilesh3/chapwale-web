"use client";

import {
  browserLocalPersistence,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import { app } from "./firebase";

const auth: Auth | null = typeof window !== "undefined" && app ? getAuth(app) : null;

let persistencePromise: Promise<void> | null = null;

function ensureAuth(): Auth {
  if (!auth) {
    throw new Error("Firebase Auth is not configured.");
  }

  return auth;
}

function ensurePersistence(instance: Auth): Promise<void> {
  if (!persistencePromise) {
    persistencePromise = setPersistence(instance, browserLocalPersistence).catch((error) => {
      persistencePromise = null;
      throw error;
    });
  }

  return persistencePromise;
}

export function isAdminAuthConfigured(): boolean {
  return auth !== null;
}

export async function signInAdmin(email: string, password: string): Promise<User> {
  const instance = ensureAuth();
  await ensurePersistence(instance);
  const credential = await signInWithEmailAndPassword(instance, email.trim(), password);
  return credential.user;
}

export async function signOutAdmin(): Promise<void> {
  const instance = ensureAuth();
  await signOut(instance);
}

export function observeAdminAuthState(callback: (user: User | null) => void): () => void {
  const instance = ensureAuth();
  void ensurePersistence(instance);
  return onAuthStateChanged(instance, callback);
}

export type { User };
