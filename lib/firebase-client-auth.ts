"use client";

import type { FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";

// One Auth instance per Firebase app, created with its persistence up front.
//
// Previously the customer and admin modules each called setPersistence(browserLocalPersistence)
// at runtime on the same Auth instance. That call migrates the stored session out of IndexedDB,
// and Firebase's IndexedDB storage refuses all work while the tab is hidden ("Database is
// closing/hidden"). The racing, uncaught calls produced unhandled rejections and could stall
// auth start-up, leaving the admin panel on "Checking admin session…".
//
// localStorage is the primary store (that is where existing sessions already live, so nobody is
// signed out). IndexedDB stays in the list only so a session stored there is found and moved.
const instances = new WeakMap<FirebaseApp, Auth>();

export function getBrowserAuth(app: FirebaseApp): Auth {
  const existing = instances.get(app);
  if (existing) {
    return existing;
  }

  let auth: Auth;
  try {
    auth = initializeAuth(app, {
      persistence: [browserLocalPersistence, indexedDBLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    // Already initialised for this app (e.g. after a hot reload): reuse it.
    auth = getAuth(app);
  }

  instances.set(app, auth);
  return auth;
}
