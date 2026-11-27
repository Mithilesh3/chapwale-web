// Small geo helpers shared by the live delivery tracking (server checks + UI). No dependencies.

export type LatLng = { latitude: number; longitude: number };

export type RiderFix = LatLng & {
  /** Accuracy radius reported by the device GPS, in metres. */
  accuracy: number;
  /** When the device captured this fix (ms since epoch). */
  capturedAt: number;
};

export function isValidLatLng(value: Partial<LatLng> | null | undefined): value is LatLng {
  return (
    !!value &&
    typeof value.latitude === "number" &&
    typeof value.longitude === "number" &&
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude) &&
    Math.abs(value.latitude) <= 90 &&
    Math.abs(value.longitude) <= 180 &&
    // (0, 0) is what broken GPS stacks report; nobody orders chaap from the Gulf of Guinea.
    !(value.latitude === 0 && value.longitude === 0)
  );
}

/** Great-circle distance in metres. */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const radius = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Rough road distance/time when no routing service answers: city roads ~1.3x straight line, ~20 km/h. */
export function estimateRoute(from: LatLng, to: LatLng): { distanceMeters: number; durationSeconds: number } {
  const distanceMeters = Math.round(haversineMeters(from, to) * 1.3);
  return { distanceMeters, durationSeconds: Math.round(distanceMeters / (20_000 / 3600)) };
}

export const LOCATION_RULES = {
  /** Updates closer together than this are ignored (rate limit). */
  minIntervalMs: 4_000,
  /** Device timestamps must be recent... */
  maxAgeMs: 2 * 60_000,
  /** ...and not in the future (small clock skew allowed). */
  maxFutureMs: 60_000,
  /** Fixes less precise than this are rejected (no GPS, coarse network location). */
  maxAccuracyMeters: 3_000,
  /** Faster than ~180 km/h between fixes is not a delivery bike. */
  maxSpeedMetersPerSecond: 50,
} as const;

export type LocationCheck =
  | { ok: true }
  | { ok: false; code: "invalid" | "inaccurate" | "stale" | "future" | "rate_limited" | "implausible"; reason: string };

/**
 * Plausibility checks for a rider GPS update. They do not make spoofing impossible (a rooted
 * phone can fake GPS), but they reject hand-typed, replayed, teleporting or flooded positions.
 */
export function checkLocationUpdate(previous: RiderFix | null, next: RiderFix, nowMs: number): LocationCheck {
  if (!isValidLatLng(next) || !Number.isFinite(next.accuracy) || next.accuracy < 0 || !Number.isFinite(next.capturedAt)) {
    return { ok: false, code: "invalid", reason: "Invalid location." };
  }

  if (next.accuracy > LOCATION_RULES.maxAccuracyMeters) {
    return { ok: false, code: "inaccurate", reason: "GPS signal is too weak. Move to an open area and turn on precise location." };
  }

  if (next.capturedAt < nowMs - LOCATION_RULES.maxAgeMs) {
    return { ok: false, code: "stale", reason: "Location is too old." };
  }

  if (next.capturedAt > nowMs + LOCATION_RULES.maxFutureMs) {
    return { ok: false, code: "future", reason: "Phone clock looks wrong. Set the time automatically." };
  }

  if (previous && isValidLatLng(previous) && Number.isFinite(previous.capturedAt)) {
    const elapsedMs = next.capturedAt - previous.capturedAt;

    if (elapsedMs < LOCATION_RULES.minIntervalMs) {
      return { ok: false, code: "rate_limited", reason: "Too many updates." };
    }

    // Allow for both fixes' GPS error before calling a jump impossible.
    const moved = Math.max(0, haversineMeters(previous, next) - previous.accuracy - next.accuracy);
    if (moved / (elapsedMs / 1000) > LOCATION_RULES.maxSpeedMetersPerSecond) {
      return { ok: false, code: "implausible", reason: "Location jumped too far too fast." };
    }
  }

  return { ok: true };
}
