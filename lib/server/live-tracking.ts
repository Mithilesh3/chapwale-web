import "server-only";
import crypto from "node:crypto";
import { checkLocationUpdate, haversineMeters, isValidLatLng, type LatLng, type RiderFix } from "../geo";
import { normalizeFulfilmentType, normalizeOrderStatus } from "../order-status";
import { DELIVERY_STATUS, planDispatch } from "../order-workflow";
import { readStoredPaymentStatus } from "../payment";
import { SERVER_TIMESTAMP, fetchWithRetry, verifyCustomerIdToken, type ServerDoc, type ServerFirestore } from "./firestore-admin";
import { DeliveryRuleError, type DeliveryBoy } from "./delivery";

// Live delivery tracking.
//
// - riderLocations/{riderUid}: the rider's latest GPS fix while they have an active delivery.
//   Written only by this server code (clients have no Firestore access to it) and wiped
//   (coordinates removed) as soon as the rider has no active delivery left.
// - orders/{id}.trackingActive / trackingStartedAt / trackingEndedAt: whether the rider has
//   started sharing for that order.
// - The customer (order owner) or an admin reads it only through GET /api/orders/{id}/tracking.

export class TrackingAccessError extends Error {}

/** Older than this, the last known position is not shown at all. */
export const RIDER_LOCATION_STALE_MS = 15 * 60_000;
/** Older than this, the position is shown but flagged "temporarily unavailable". */
export const RIDER_LOCATION_LAGGING_MS = 60_000;
const riderLocationPath = (uid: string) => `riderLocations/${uid}`;

function asDate(value: unknown): Date | null {
  return value instanceof Date && !Number.isNaN(value.getTime()) ? value : null;
}

function readFix(data: Record<string, unknown> | undefined): RiderFix | null {
  if (!data || data.active !== true) {
    return null;
  }
  const capturedAt = asDate(data.capturedAt);
  const fix = {
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
    accuracy: Number(data.accuracy),
    capturedAt: capturedAt ? capturedAt.getTime() : NaN,
  };
  return isValidLatLng(fix) && Number.isFinite(fix.capturedAt) ? fix : null;
}

/** Orders this rider is out delivering with tracking switched on. */
async function trackedOrdersFor(firestore: ServerFirestore, riderUid: string): Promise<ServerDoc[]> {
  const rows = await firestore.query("orders", [{ field: "assignedDeliveryBoyUid", op: "EQUAL", value: riderUid }], 300);
  return rows.filter(
    (row) =>
      normalizeOrderStatus(row.data.orderStatus) === "Out for Delivery" &&
      normalizeFulfilmentType(row.data.orderType) === "delivery" &&
      row.data.trackingActive === true
  );
}

/** Removes the rider's coordinates (keeps a tiny "inactive" marker document). */
async function clearRiderLocation(firestore: ServerFirestore, riderUid: string): Promise<void> {
  await firestore.commit([{ kind: "set", path: riderLocationPath(riderUid), data: { active: false, clearedAt: SERVER_TIMESTAMP } }]);
}

/** Called after a delivery finishes: stop sharing if the rider has nothing else on the way. */
export async function stopRiderTrackingIfIdle(firestore: ServerFirestore, riderUid: string): Promise<boolean> {
  if ((await trackedOrdersFor(firestore, riderUid)).length > 0) {
    return false;
  }
  await clearRiderLocation(firestore, riderUid);
  return true;
}

// ---- Rider: start delivery ------------------------------------------------------------------

/**
 * "Start Delivery / Picked Up" from the rider app, after the rider accepted the assignment.
 * The order becomes Out for Delivery (history: "Ready" too if the kitchen never marked it,
 * since handing it over means it was ready; customer notified) and tracking switches on.
 * An order the admin already dispatched only switches tracking on. Repeating is harmless.
 */
export async function startDelivery(params: {
  firestore: ServerFirestore;
  deliveryBoy: DeliveryBoy;
  orderNumber: string;
}): Promise<{ statusChanged: boolean; alreadyTracking: boolean }> {
  const { firestore, deliveryBoy, orderNumber } = params;

  if (!/^[A-Za-z0-9_-]{1,60}$/.test(orderNumber)) {
    throw new DeliveryRuleError("Invalid order number.");
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const transaction = await firestore.beginTransaction();

    try {
      const order = await firestore.getDoc(`orders/${orderNumber}`, transaction);

      if (!order || order.data.assignedDeliveryBoyUid !== deliveryBoy.uid) {
        throw new DeliveryRuleError("This order is not assigned to you.");
      }

      const data = order.data;
      const status = normalizeOrderStatus(data.orderStatus);

      if (status === "Delivered" || status === "Cancelled") {
        throw new DeliveryRuleError(status === "Cancelled" ? "This order was cancelled. Do not deliver it." : "This order is already delivered.");
      }

      if (status === "Pending" || status === "Unknown") {
        throw new DeliveryRuleError("This order is not confirmed by the restaurant yet.");
      }

      if (status !== "Out for Delivery" && data.deliveryStatus !== DELIVERY_STATUS.accepted) {
        throw new DeliveryRuleError("Accept the order first.");
      }

      const plan = planDispatch({
        orderStatus: status,
        fulfilment: normalizeFulfilmentType(data.orderType),
        assignedRiderUid: deliveryBoy.uid,
        paymentMethod: data.paymentMethod,
        paymentStatus: readStoredPaymentStatus(data.paymentStatus),
      });

      if (!plan.ok) {
        throw new DeliveryRuleError(plan.reason);
      }

      if (plan.alreadyDispatched && data.trackingActive === true) {
        await firestore.rollback(transaction);
        return { statusChanged: false, alreadyTracking: true };
      }

      const now = new Date();
      const update: Record<string, unknown> = {
        trackingActive: true,
        trackingStartedAt: SERVER_TIMESTAMP,
        deliveryUpdatedAt: SERVER_TIMESTAMP,
        deliveryUpdatedBy: deliveryBoy.uid,
        updatedAt: SERVER_TIMESTAMP,
      };

      const customerUid = typeof data.customerUid === "string" ? data.customerUid : "";
      const displayNumber = typeof data.orderNumber === "string" && data.orderNumber ? data.orderNumber : order.id;
      const statusChanged = !plan.alreadyDispatched;

      if (statusChanged) {
        Object.assign(update, {
          orderStatus: "Out for Delivery",
          deliveryStatus: DELIVERY_STATUS.outForDelivery,
          deliveryPickedUpAt: SERVER_TIMESTAMP,
          deliveryOutForDeliveryAt: SERVER_TIMESTAMP,
        });
      }

      await firestore.commit(
        [
          {
            kind: "set",
            path: `orders/${order.id}`,
            merge: true,
            mustExist: true,
            data: update,
            ...(statusChanged ? { arrayUnions: { statusHistory: plan.steps.map((step) => ({ status: step, time: now, updatedBy: deliveryBoy.uid })) } } : {}),
          },
          ...(statusChanged && customerUid
            ? [
                {
                  kind: "set" as const,
                  path: `notifications/${crypto.randomUUID().replace(/-/g, "")}`,
                  data: {
                    customerUid,
                    orderNumber: displayNumber,
                    orderId: order.id,
                    type: "order_status",
                    title: "Rider is on the way",
                    message: `Your order ${displayNumber} is out for delivery. Tap "Track My Order" to see the rider live.`,
                    status: "Out for Delivery",
                    read: false,
                    deleted: false,
                    createdAt: SERVER_TIMESTAMP,
                  },
                },
              ]
            : []),
        ],
        transaction
      );

      return { statusChanged, alreadyTracking: false };
    } catch (error) {
      await firestore.rollback(transaction);
      const status = (error as Error & { status?: string }).status;
      if ((status === "ABORTED" || status === "FAILED_PRECONDITION") && attempt < 3) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Could not start the delivery. Please try again.");
}

// ---- Rider: location updates -----------------------------------------------------------------

export type LocationInput = { latitude: number; longitude: number; accuracy: number; heading: number | null; speed: number | null; capturedAt: number };

export function parseLocationInput(raw: unknown): LocationInput {
  const data = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : NaN);
  const optional = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
  return {
    latitude: num(data.latitude),
    longitude: num(data.longitude),
    accuracy: num(data.accuracy),
    heading: optional(data.heading),
    speed: optional(data.speed),
    capturedAt: num(data.capturedAt),
  };
}

export type LocationResult =
  | { status: "stored"; orderIds: string[] }
  | { status: "ignored"; reason: string }
  | { status: "stopped"; reason: string };

/**
 * Stores the rider's GPS fix if they have an active, tracked delivery. When they have none
 * (delivered, cancelled, reassigned) the stored location is wiped and the app is told to stop.
 */
export async function recordRiderLocation(params: {
  firestore: ServerFirestore;
  deliveryBoy: DeliveryBoy;
  location: LocationInput;
  nowMs?: number;
}): Promise<LocationResult> {
  const { firestore, deliveryBoy, location } = params;
  const nowMs = params.nowMs ?? Date.now();

  const active = await trackedOrdersFor(firestore, deliveryBoy.uid);
  if (active.length === 0) {
    await clearRiderLocation(firestore, deliveryBoy.uid);
    return { status: "stopped", reason: "No active delivery. Location sharing stopped." };
  }

  const previous = readFix((await firestore.getDoc(riderLocationPath(deliveryBoy.uid)))?.data);
  const check = checkLocationUpdate(previous, location, nowMs);

  if (!check.ok) {
    if (check.code === "rate_limited") {
      return { status: "ignored", reason: check.reason };
    }
    throw new DeliveryRuleError(check.reason);
  }

  const orderIds = active.map((row) => row.id);
  await firestore.commit([
    {
      kind: "set",
      path: riderLocationPath(deliveryBoy.uid),
      data: {
        active: true,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: Math.round(location.accuracy),
        heading: location.heading,
        speed: location.speed,
        capturedAt: new Date(location.capturedAt),
        updatedAt: SERVER_TIMESTAMP,
        orderIds,
      },
    },
  ]);

  return { status: "stored", orderIds };
}

/** Rider app stopped sharing (logout, no active orders): wipe the location if nothing is on the way. */
export async function riderStoppedSharing(firestore: ServerFirestore, riderUid: string): Promise<void> {
  await stopRiderTrackingIfIdle(firestore, riderUid);
}

// ---- Customer / admin: read tracking ---------------------------------------------------------

export type TrackingView = {
  orderNumber: string;
  status: string;
  live: boolean;
  message: string | null;
  riderName: string;
  /** Rider's last GPS fix; `stale` when no new fix arrived for over a minute. */
  rider: (LatLng & { accuracy: number; updatedAt: string; stale: boolean }) | null;
  customer: (LatLng & { approximate: boolean }) | null;
  /** Restaurant (start point) from Settings > Address; null when not configured. */
  restaurant: LatLng | null;
  /** Road route + ETA from the routing service; null when it is unavailable (never guessed). */
  route: { distanceMeters: number; durationSeconds: number; path: Array<[number, number]>; source: "osrm" } | null;
  /** Straight-line distance between two real points, when no road route is available. */
  straightLineMeters: number | null;
};

/** Customer who owns the order, or an active admin. Everyone else gets "not found". */
export async function authorizeTrackingViewer(request: Request, firestore: ServerFirestore, order: ServerDoc | null): Promise<void> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const account = token ? await verifyCustomerIdToken(token) : null;

  if (!account) {
    throw new TrackingAccessError("Please sign in to track your order.");
  }

  if (order && order.data.customerUid === account.uid) {
    return;
  }

  const admin = await firestore.getDoc(`admins/${account.uid}`);
  const role = typeof admin?.data.role === "string" ? admin.data.role.trim().toLowerCase() : "";
  if (admin && role === "admin" && admin.data.active === true) {
    return;
  }

  throw new TrackingAccessError("not_found");
}

function firstName(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim().split(/\s+/)[0] : "Your rider";
}

function coordinatesFrom(value: unknown): LatLng | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const data = value as Record<string, unknown>;
  const point = { latitude: Number(data.latitude), longitude: Number(data.longitude) };
  return data.latitude !== null && data.longitude !== null && isValidLatLng(point) ? point : null;
}

/** Customer drop point: saved pin on the address, else a geocoded (approximate) point, cached on the order. */
async function resolveCustomerLocation(firestore: ServerFirestore, order: ServerDoc): Promise<(LatLng & { approximate: boolean }) | null> {
  const cached = order.data.deliveryGeo as Record<string, unknown> | undefined;
  const cachedPoint = coordinatesFrom(cached);

  // 1. The customer shared their phone location for this order (most accurate).
  if (cachedPoint && cached?.source === "customer_gps") {
    return { ...cachedPoint, approximate: false };
  }

  // 2. A pin saved on the delivery address.
  const pinned = coordinatesFrom(order.data.savedAddressSnapshot);
  if (pinned) {
    return { ...pinned, approximate: false };
  }

  // 3. A geocoded point from the address text (approximate), cached on the order.
  if (cachedPoint) {
    return { ...cachedPoint, approximate: true };
  }

  const failedAt = asDate(cached?.failedAt);
  if (failedAt && Date.now() - failedAt.getTime() < 6 * 3_600_000) {
    return null;
  }

  const address = [order.data.deliveryAddress, order.data.landmark].filter((part) => typeof part === "string" && part.trim()).join(", ");
  const point = address ? await geocodeAddress(address) : null;

  await firestore
    .commit([
      {
        kind: "set",
        path: `orders/${order.id}`,
        merge: true,
        mustExist: true,
        // Nested fields cannot use SERVER_TIMESTAMP (only top-level transforms are supported).
        data: { deliveryGeo: point ? { ...point, source: geocoderName(), geocodedAt: new Date() } : { failedAt: new Date(), source: geocoderName() } },
      },
    ])
    .catch(() => undefined);

  return point ? { ...point, approximate: true } : null;
}

function geocoderName(): string {
  return (process.env.TRACKING_GEOCODER ?? "nominatim").trim().toLowerCase();
}

/** Free OpenStreetMap geocoder (no key). Set TRACKING_GEOCODER=none to never send addresses out. */
export async function geocodeAddress(address: string): Promise<LatLng | null> {
  if (geocoderName() !== "nominatim") {
    return null;
  }

  const region = process.env.TRACKING_DEFAULT_REGION ?? "Jaunpur, Uttar Pradesh, India";
  const query = address.toLowerCase().includes(region.split(",")[0].trim().toLowerCase()) ? address : `${address}, ${region}`;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`;

  try {
    const response = await fetchWithRetry(
      url,
      { headers: { "User-Agent": process.env.GEOCODER_USER_AGENT || "OrderTracking/1.0", Accept: "application/json" }, cache: "no-store" },
      { retry: true }
    );
    if (!response.ok) {
      return null;
    }
    const rows = (await response.json()) as Array<{ lat?: string; lon?: string }>;
    const point = { latitude: Number(rows[0]?.lat), longitude: Number(rows[0]?.lon) };
    return isValidLatLng(point) ? point : null;
  } catch {
    return null;
  }
}

const routeCache = new Map<string, { at: number; from: LatLng; to: LatLng; route: NonNullable<TrackingView["route"]> | null }>();

/**
 * Road route + ETA via OSRM (public demo server by default, no key). Returns null when the
 * routing service is off or unavailable: distance/ETA are never invented.
 */
export async function routeBetween(cacheKey: string, from: LatLng, to: LatLng): Promise<NonNullable<TrackingView["route"]> | null> {
  const cached = routeCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 30_000 && haversineMeters(cached.from, from) < 40 && haversineMeters(cached.to, to) < 5) {
    return cached.route;
  }

  let route: NonNullable<TrackingView["route"]> | null = null;
  const provider = (process.env.TRACKING_ROUTING ?? "osrm").trim().toLowerCase();

  if (provider === "osrm") {
    const base = (process.env.OSRM_BASE_URL || "https://router.project-osrm.org").replace(/\/$/, "");
    const url = `${base}/route/v1/driving/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson`;
    try {
      const response = await fetchWithRetry(url, { cache: "no-store" }, { retry: false });
      if (response.ok) {
        const body = (await response.json()) as {
          routes?: Array<{ distance: number; duration: number; geometry?: { coordinates?: Array<[number, number]> } }>;
        };
        const best = body.routes?.[0];
        if (best && Number.isFinite(best.distance) && Number.isFinite(best.duration)) {
          const coords = best.geometry?.coordinates ?? [];
          const step = Math.max(1, Math.ceil(coords.length / 300));
          route = {
            distanceMeters: Math.round(best.distance),
            durationSeconds: Math.round(best.duration),
            path: coords.filter((_, index) => index % step === 0 || index === coords.length - 1).map(([lng, lat]) => [lat, lng]),
            source: "osrm",
          };
        }
      }
    } catch {
      route = null;
    }
  }

  routeCache.set(cacheKey, { at: Date.now(), from, to, route });
  return route;
}

export async function getOrderTracking(params: { firestore: ServerFirestore; request: Request; orderNumber: string }): Promise<TrackingView> {
  const { firestore, request, orderNumber } = params;

  if (!/^[A-Za-z0-9_-]{1,60}$/.test(orderNumber)) {
    throw new TrackingAccessError("not_found");
  }

  const order = await firestore.getDoc(`orders/${orderNumber}`);
  await authorizeTrackingViewer(request, firestore, order);

  if (!order) {
    throw new TrackingAccessError("not_found");
  }

  const status = normalizeOrderStatus(order.data.orderStatus);
  const base: TrackingView = {
    orderNumber: typeof order.data.orderNumber === "string" ? order.data.orderNumber : order.id,
    status,
    live: false,
    message: null,
    riderName: firstName(order.data.assignedDeliveryBoyName),
    rider: null,
    customer: null,
    restaurant: null,
    route: null,
    straightLineMeters: null,
  };

  if (normalizeFulfilmentType(order.data.orderType) !== "delivery") {
    return { ...base, message: "Live tracking is only for delivery orders." };
  }

  if (status !== "Out for Delivery") {
    return {
      ...base,
      message: status === "Delivered" ? "Your order has been delivered." : status === "Cancelled" ? "This order was cancelled." : "Live tracking starts when your order is out for delivery.",
    };
  }

  const riderUid = typeof order.data.assignedDeliveryBoyUid === "string" ? order.data.assignedDeliveryBoyUid : "";
  const riderDoc = riderUid && order.data.trackingActive === true ? await firestore.getDoc(riderLocationPath(riderUid)) : null;
  const fix = readFix(riderDoc?.data);
  const sharedForThisOrder = Array.isArray(riderDoc?.data.orderIds) && (riderDoc!.data.orderIds as unknown[]).includes(order.id);
  const age = fix ? Date.now() - fix.capturedAt : Infinity;
  const rider =
    fix && sharedForThisOrder && age < RIDER_LOCATION_STALE_MS
      ? { latitude: fix.latitude, longitude: fix.longitude, accuracy: fix.accuracy, updatedAt: new Date(fix.capturedAt).toISOString(), stale: age > RIDER_LOCATION_LAGGING_MS }
      : null;

  const customer = await resolveCustomerLocation(firestore, order);
  // Distance/ETA only between two real points: an approximate (geocoded) drop point could be
  // far off, so it gets no distance or arrival time.
  const precise = rider && customer && !customer.approximate;
  const route = precise ? await routeBetween(order.id, rider, customer) : null;
  const straightLineMeters = precise && !route ? Math.round(haversineMeters(rider, customer)) : null;

  return {
    ...base,
    live: true,
    rider,
    customer,
    restaurant: await restaurantLocation(firestore),
    route,
    straightLineMeters,
    message: rider
      ? rider.stale
        ? "Rider's location is temporarily unavailable (weak GPS or network). Showing the last known position."
        : null
      : order.data.trackingActive === true
        ? "Waiting for the rider's GPS…"
        : "The rider has not started live location yet.",
  };
}

// ---- Customer: share drop point ---------------------------------------------------------------

/**
 * The order's customer shares their phone's current location as the exact drop point (street
 * addresses in Jaunpur often cannot be geocoded). Only the customer, only while the order is active.
 */
export async function setCustomerDropPoint(params: { firestore: ServerFirestore; request: Request; orderNumber: string; input: unknown }): Promise<LatLng> {
  const { firestore, request, orderNumber } = params;

  if (!/^[A-Za-z0-9_-]{1,60}$/.test(orderNumber)) {
    throw new TrackingAccessError("not_found");
  }

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const account = token ? await verifyCustomerIdToken(token) : null;
  if (!account) {
    throw new TrackingAccessError("Please sign in to share your location.");
  }

  const order = await firestore.getDoc(`orders/${orderNumber}`);
  if (!order || order.data.customerUid !== account.uid) {
    throw new TrackingAccessError("not_found");
  }

  const status = normalizeOrderStatus(order.data.orderStatus);
  if (normalizeFulfilmentType(order.data.orderType) !== "delivery" || status === "Delivered" || status === "Cancelled" || status === "Unknown") {
    throw new DeliveryRuleError("This order cannot be updated any more.");
  }

  const data = (typeof params.input === "object" && params.input !== null ? params.input : {}) as Record<string, unknown>;
  const point = { latitude: Number(data.latitude), longitude: Number(data.longitude) };
  const accuracy = Number(data.accuracy);
  if (!isValidLatLng(point) || !Number.isFinite(accuracy) || accuracy < 0) {
    throw new DeliveryRuleError("Invalid location.");
  }
  if (accuracy > 1_000) {
    throw new DeliveryRuleError("Your location is not precise enough. Turn on precise location / GPS and try again.");
  }

  await firestore.commit([
    {
      kind: "set",
      path: `orders/${order.id}`,
      merge: true,
      mustExist: true,
      data: { deliveryGeo: { ...point, accuracy: Math.round(accuracy), source: "customer_gps", setAt: new Date() } },
    },
  ]);
  routeCache.delete(order.id);
  return point;
}

let restaurantCache: { at: number; point: LatLng | null } | null = null;

/** Restaurant coordinates from Settings > Address (settings/restaurant), else TRACKING_RESTAURANT_LAT/LNG. */
export async function restaurantLocation(firestore: ServerFirestore): Promise<LatLng | null> {
  if (restaurantCache && Date.now() - restaurantCache.at < 5 * 60_000) {
    return restaurantCache.point;
  }
  const settings = await firestore.getDoc("settings/restaurant").catch(() => null);
  const address = (settings?.data.address ?? {}) as Record<string, unknown>;
  const fromSettings = {
    latitude: typeof address.latitude === "string" && address.latitude.trim() ? Number(address.latitude) : Number.NaN,
    longitude: typeof address.longitude === "string" && address.longitude.trim() ? Number(address.longitude) : Number.NaN,
  };
  const fromEnv = { latitude: Number(process.env.TRACKING_RESTAURANT_LAT), longitude: Number(process.env.TRACKING_RESTAURANT_LNG) };
  const point = isValidLatLng(fromSettings) ? fromSettings : isValidLatLng(fromEnv) && process.env.TRACKING_RESTAURANT_LAT ? fromEnv : null;
  // Cache only a found point, so coordinates entered in Settings show up immediately.
  if (point) {
    restaurantCache = { at: Date.now(), point };
  }
  return point;
}
