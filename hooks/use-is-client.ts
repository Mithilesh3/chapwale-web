"use client";

import { useSyncExternalStore } from "react";

const subscribeNoop = () => () => {};

/**
 * false during server render and hydration, true afterwards. Firebase only exists in the
 * browser, so Firestore-driven UI must not render its "not configured" branch on the server
 * (that would cause a hydration mismatch).
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribeNoop, () => true, () => false);
}
