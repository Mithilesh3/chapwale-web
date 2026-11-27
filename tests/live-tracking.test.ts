// Live delivery tracking: rider Start Delivery, GPS updates, who may see them, and clean-up.
// Fake Firestore + simulated Google/OSRM/Nominatim responses: no network, no real data.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { checkLocationUpdate, estimateRoute, haversineMeters, isValidLatLng } from "../lib/geo";
import { DeliveryRuleError, completeDelivery, listAssignedOrders, type DeliveryBoy } from "../lib/server/delivery";
import {
  TrackingAccessError,
  getOrderTracking,
  recordRiderLocation,
  setCustomerDropPoint,
  startDelivery,
  stopRiderTrackingIfIdle,
  type LocationInput,
} from "../lib/server/live-tracking";
import { createFakeFirestore, type FakeFirestore } from "./fake-firestore";

process.env.NEXT_PUBLIC_FIREBASE_API_KEY = "unit-test-key";

const rider: DeliveryBoy = { uid: "rider-1", name: "Ravi Kumar", phone: "9000000001", email: "ravi@example.com" };
const restaurant = { latitude: 25.7464, longitude: 82.6837 };
const home = { latitude: 25.7564, longitude: 82.6937 }; // ~1.5 km away

const baseOrder = {
  orderType: "delivery",
  orderStatus: "Ready",
  assignedDeliveryBoyUid: "rider-1",
  deliveryStatus: "ACCEPTED", // the rider accepted the assignment
  assignedDeliveryBoyName: "Ravi Kumar",
  customerUid: "cust-1",
  customerName: "Asha",
  customerPhone: "9111111111",
  deliveryAddress: "TD College Road",
  items: [{ name: "Malai Chaap", variantLabel: "Full", quantity: 1 }],
  total: 230,
  paymentMethod: "COD",
  paymentStatus: "PENDING",
  savedAddressSnapshot: { ...home },
  statusHistory: [{ status: "Accepted", time: new Date("2026-11-27T12:00:00Z"), updatedBy: "admin-1" }],
  createdAt: new Date("2026-11-27T12:00:00Z"),
};

function seed(orders: Record<string, Record<string, unknown>>, extra: Record<string, Record<string, unknown>> = {}) {
  return createFakeFirestore({
    "admins/admin-1": { role: "admin", active: true },
    ...extra,
    ...Object.fromEntries(Object.entries(orders).map(([id, data]) => [`orders/${id}`, { ...baseOrder, orderNumber: id, ...data }])),
  });
}

const fix = (point: { latitude: number; longitude: number }, capturedAt: number, accuracy = 12): LocationInput => ({
  ...point,
  accuracy,
  heading: null,
  speed: null,
  capturedAt,
});

// Token -> uid via the simulated identitytoolkit; other hosts per test.
const realFetch = globalThis.fetch;
let extraFetch: ((url: string) => Response | null) | null = null;
let externalCalls: string[] = [];
beforeEach(() => {
  process.env.TRACKING_ROUTING = "none";
  process.env.TRACKING_GEOCODER = "none";
  extraFetch = null;
  externalCalls = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("identitytoolkit")) {
      const token = JSON.parse(String(init?.body ?? "{}")).idToken as string;
      return token.startsWith("token-")
        ? new Response(JSON.stringify({ users: [{ localId: token.slice(6) }] }), { status: 200 })
        : new Response("{}", { status: 400 });
    }
    externalCalls.push(url);
    const answer = extraFetch?.(url);
    return answer ?? new Response("{}", { status: 500 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

const asViewer = (uid: string | null) =>
  new Request("http://localhost/api/orders/X/tracking", { headers: uid ? { Authorization: `Bearer token-${uid}` } : {} });

describe("geo checks (no fake or teleporting rider positions)", () => {
  const now = Date.now();
  it("accepts a normal GPS fix", () => {
    assert.deepEqual(checkLocationUpdate(null, fix(restaurant, now - 1000), now), { ok: true });
  });
  it("rejects invalid, (0,0), imprecise, stale and future positions", () => {
    assert.equal(isValidLatLng({ latitude: 0, longitude: 0 }), false);
    const codes = [
      checkLocationUpdate(null, fix({ latitude: 95, longitude: 10 }, now), now),
      checkLocationUpdate(null, fix(restaurant, now, 5000), now),
      checkLocationUpdate(null, fix(restaurant, now - 10 * 60_000), now),
      checkLocationUpdate(null, fix(restaurant, now + 10 * 60_000), now),
    ].map((result) => (result.ok ? "ok" : result.code));
    assert.deepEqual(codes, ["invalid", "inaccurate", "stale", "future"]);
  });
  it("rate-limits floods and rejects impossible jumps", () => {
    const previous = fix(restaurant, now - 2000);
    const tooSoon = checkLocationUpdate(previous, fix(home, now - 1000), now);
    assert.equal(!tooSoon.ok && tooSoon.code, "rate_limited");
    const teleport = checkLocationUpdate(fix(restaurant, now - 10_000), fix({ latitude: 26.85, longitude: 80.95 }, now), now); // Lucknow in 10s
    assert.equal(!teleport.ok && teleport.code, "implausible");
    const bike = checkLocationUpdate(fix(restaurant, now - 60_000), fix({ latitude: 25.7514, longitude: 82.6887 }, now), now); // ~700 m/min
    assert.equal(bike.ok, true);
  });
  it("estimates road distance and time without a routing service", () => {
    const straight = haversineMeters(restaurant, home);
    const estimate = estimateRoute(restaurant, home);
    assert.ok(straight > 1300 && straight < 1600, `${straight}`);
    assert.equal(estimate.distanceMeters, Math.round(straight * 1.3));
    assert.ok(estimate.durationSeconds > 200 && estimate.durationSeconds < 500);
  });
});

describe("rider Start Delivery", () => {
  let fs: FakeFirestore;
  beforeEach(() => {
    fs = seed({
      R1: {},
      R2: { orderStatus: "Out for Delivery", deliveryStatus: "OUT_FOR_DELIVERY" }, // admin already dispatched
      R3: { orderStatus: "Accepted", deliveryStatus: "ASSIGNED" }, // rider has not accepted yet
      R4: { paymentMethod: "ONLINE", paymentStatus: "PENDING" },
      R5: { assignedDeliveryBoyUid: "rider-2" },
      R6: { orderStatus: "Cancelled" },
    });
  });

  it("Ready -> Out for Delivery with tracking on, one history entry and one notification", async () => {
    const result = await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "R1" });
    const order = fs.docs.get("orders/R1")!;
    assert.deepEqual(result, { statusChanged: true, alreadyTracking: false });
    assert.equal(order.orderStatus, "Out for Delivery");
    assert.equal(order.deliveryStatus, "OUT_FOR_DELIVERY");
    assert.equal(order.trackingActive, true);
    assert.ok(order.trackingStartedAt instanceof Date);
    assert.deepEqual((order.statusHistory as Array<{ status: string }>).map((entry) => entry.status), ["Accepted", "Out for Delivery"]);
    assert.equal([...fs.docs.keys()].filter((key) => key.startsWith("notifications/")).length, 1);
  });

  it("picked up while the kitchen still shows Preparing: records Ready + Out for Delivery", async () => {
    const extra = seed({ P1: { orderStatus: "Preparing" } });
    await startDelivery({ firestore: extra, deliveryBoy: rider, orderNumber: "P1" });
    const order = extra.docs.get("orders/P1")!;
    assert.deepEqual((order.statusHistory as Array<{ status: string }>).map((entry) => entry.status), ["Accepted", "Ready", "Out for Delivery"]);
    assert.ok(order.deliveryPickedUpAt instanceof Date);
  });

  it("an admin-dispatched order only switches tracking on (no duplicate status)", async () => {
    const result = await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "R2" });
    assert.equal(result.statusChanged, false);
    assert.equal(fs.docs.get("orders/R2")!.trackingActive, true);
    assert.equal((fs.docs.get("orders/R2")!.statusHistory as unknown[]).length, 1);
    assert.equal([...fs.docs.keys()].filter((key) => key.startsWith("notifications/")).length, 0);
  });

  it("is safe to tap twice", async () => {
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "R1" });
    const again = await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "R1" });
    assert.deepEqual(again, { statusChanged: false, alreadyTracking: true });
    assert.equal(fs.commits.length, 1);
  });

  it("refuses before the rider accepts, unpaid-online, someone else's and cancelled orders", async () => {
    for (const orderNumber of ["R3", "R4", "R5", "R6"]) {
      await assert.rejects(startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber }), DeliveryRuleError, orderNumber);
    }
    assert.equal(fs.commits.length, 0);
  });
});

describe("rider GPS updates", () => {
  it("only stored while the rider has a started delivery; otherwise wiped and told to stop", async () => {
    const fs = seed({ G1: {} }, { "riderLocations/rider-1": { active: true, latitude: 1, longitude: 1 } });
    const result = await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, Date.now()) });
    assert.equal(result.status, "stopped");
    assert.deepEqual(Object.keys(fs.docs.get("riderLocations/rider-1")!).sort(), ["active", "clearedAt"]);
  });

  it("stores a valid fix for the rider's active orders", async () => {
    const fs = seed({ G1: {} });
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "G1" });
    const now = Date.now();
    const result = await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, now - 500), nowMs: now });
    assert.deepEqual(result, { status: "stored", orderIds: ["G1"] });
    const stored = fs.docs.get("riderLocations/rider-1")!;
    assert.equal(stored.active, true);
    assert.equal(stored.latitude, restaurant.latitude);
  });

  it("ignores floods and rejects teleports", async () => {
    const fs = seed({ G1: {} });
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "G1" });
    const now = Date.now();
    await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, now - 3000), nowMs: now });
    const flood = await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, now - 2000), nowMs: now });
    assert.equal(flood.status, "ignored");
    await assert.rejects(
      recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix({ latitude: 26.85, longitude: 80.95 }, now + 5000), nowMs: now + 5000 }),
      /jumped too far/
    );
    assert.equal(fs.docs.get("riderLocations/rider-1")!.latitude, restaurant.latitude, "bad fix not stored");
  });
});

describe("who can see the live location", () => {
  async function outForDelivery() {
    const fs = seed({ T1: {}, T2: { orderStatus: "Accepted" } });
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "T1" });
    await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, Date.now() - 1000) });
    return fs;
  }

  it("the order's customer sees rider and drop point; no invented ETA when routing is off", async () => {
    const fs = await outForDelivery();
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "T1" });
    assert.equal(view.live, true);
    assert.equal(view.riderName, "Ravi");
    assert.equal(view.rider?.latitude, restaurant.latitude);
    assert.deepEqual({ lat: view.customer?.latitude, approximate: view.customer?.approximate }, { lat: home.latitude, approximate: false });
    assert.equal(view.route, null, "no road route / ETA without a routing service");
    assert.ok((view.straightLineMeters ?? 0) > 1300 && (view.straightLineMeters ?? 0) < 1600, String(view.straightLineMeters));
  });

  it("an admin can see it too", async () => {
    const fs = await outForDelivery();
    const view = await getOrderTracking({ firestore: fs, request: asViewer("admin-1"), orderNumber: "T1" });
    assert.equal(view.live, true);
    assert.ok(view.rider);
  });

  it("another customer, a signed-out visitor or a bad token cannot", async () => {
    const fs = await outForDelivery();
    await assert.rejects(getOrderTracking({ firestore: fs, request: asViewer("someone-else"), orderNumber: "T1" }), (error: Error) => error instanceof TrackingAccessError && error.message === "not_found");
    await assert.rejects(getOrderTracking({ firestore: fs, request: asViewer(null), orderNumber: "T1" }), TrackingAccessError);
    await assert.rejects(
      getOrderTracking({ firestore: fs, request: new Request("http://x", { headers: { Authorization: "Bearer forged" } }), orderNumber: "T1" }),
      TrackingAccessError
    );
  });

  it("no live location before Out for Delivery", async () => {
    const fs = await outForDelivery();
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "T2" });
    assert.equal(view.live, false);
    assert.equal(view.rider, null);
  });

  it("a stale rider position (phone off for 20 min) is not shown", async () => {
    const fs = await outForDelivery();
    fs.docs.get("riderLocations/rider-1")!.capturedAt = new Date(Date.now() - 20 * 60_000);
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "T1" });
    assert.equal(view.rider, null);
    assert.match(String(view.message), /GPS/);
  });

  it("delivery completion stops tracking and wipes the rider's coordinates", async () => {
    const fs = await outForDelivery();
    await completeDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "T1", confirmCashCollected: true });
    assert.equal(await stopRiderTrackingIfIdle(fs, rider.uid), true);
    assert.equal(fs.docs.get("orders/T1")!.trackingActive, false);
    assert.equal(fs.docs.get("riderLocations/rider-1")!.latitude, undefined);
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "T1" });
    assert.deepEqual({ status: view.status, live: view.live, rider: view.rider }, { status: "Delivered", live: false, rider: null });
    const { active } = await listAssignedOrders(fs, rider.uid);
    assert.deepEqual(active.map((entry) => entry.orderNumber), ["T2"], "only the other (not yet picked up) assignment remains");
  });

  it("tracking keeps running while the rider still has another order on the way", async () => {
    const fs = seed({ M1: {}, M2: {} });
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "M1" });
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "M2" });
    await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, Date.now() - 1000) });
    await completeDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "M1", confirmCashCollected: true });
    assert.equal(await stopRiderTrackingIfIdle(fs, rider.uid), false);
    assert.equal(fs.docs.get("riderLocations/rider-1")!.active, true);
  });
});

describe("map providers (simulated responses)", () => {
  it("uses the OSRM road route when available", async () => {
    process.env.TRACKING_ROUTING = "osrm";
    extraFetch = (url) =>
      url.includes("/route/v1/driving/")
        ? new Response(JSON.stringify({ routes: [{ distance: 2100, duration: 420, geometry: { coordinates: [[82.6837, 25.7464], [82.69, 25.75], [82.6937, 25.7564]] } }] }), { status: 200 })
        : null;
    const fs = seed({ O1: {} });
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "O1" });
    await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, Date.now() - 1000) });
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "O1" });
    assert.deepEqual(
      { source: view.route?.source, distance: view.route?.distanceMeters, eta: view.route?.durationSeconds, first: view.route?.path[0] },
      { source: "osrm", distance: 2100, eta: 420, first: [25.7464, 82.6837] }
    );
  });

  it("geocodes an address without a pin once, marks it approximate and caches it on the order", async () => {
    process.env.TRACKING_GEOCODER = "nominatim";
    extraFetch = (url) => (url.includes("nominatim") ? new Response(JSON.stringify([{ lat: "25.7560", lon: "82.6930" }]), { status: 200 }) : null);
    const fs = seed({ N1: { savedAddressSnapshot: null } });
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "N1" });
    await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, Date.now() - 1000) });
    const first = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "N1" });
    assert.deepEqual(first.customer, { latitude: 25.756, longitude: 82.693, approximate: true });
    assert.equal(first.route, null, "approximate drop point: no distance/ETA");
    assert.equal(first.straightLineMeters, null);
    const geocoderCalls = externalCalls.filter((url) => url.includes("nominatim")).length;
    assert.equal(geocoderCalls, 1);
    assert.match(externalCalls.find((url) => url.includes("nominatim"))!, /Jaunpur/);
    await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "N1" });
    assert.equal(externalCalls.filter((url) => url.includes("nominatim")).length, 1, "cached, not looked up again");
  });

  it("with TRACKING_GEOCODER=none no address ever leaves the server", async () => {
    const fs = seed({ N2: { savedAddressSnapshot: null } });
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "N2" });
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "N2" });
    assert.equal(view.customer, null);
    assert.equal(externalCalls.length, 0);
  });
});

describe("customer shares their drop point", () => {
  const post = (uid: string | null) =>
    new Request("http://localhost/api/orders/X/tracking", { method: "POST", headers: uid ? { Authorization: `Bearer token-${uid}` } : {} });
  const spot = { latitude: 25.758, longitude: 82.695, accuracy: 15 };

  it("the order's customer can set it; it beats the saved pin and is not approximate", async () => {
    const fs = seed({ D1: {} });
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "D1" });
    await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, Date.now() - 1000) });
    await setCustomerDropPoint({ firestore: fs, request: post("cust-1"), orderNumber: "D1", input: spot });
    const geo = fs.docs.get("orders/D1")!.deliveryGeo as Record<string, unknown>;
    assert.equal(geo.source, "customer_gps");
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "D1" });
    assert.deepEqual(view.customer, { latitude: 25.758, longitude: 82.695, approximate: false });
  });

  it("nobody else can set it, and not on finished orders or with a coarse fix", async () => {
    const fs = seed({ D1: {}, D2: { orderStatus: "Delivered" } });
    await assert.rejects(setCustomerDropPoint({ firestore: fs, request: post("someone-else"), orderNumber: "D1", input: spot }), /not_found/);
    await assert.rejects(setCustomerDropPoint({ firestore: fs, request: post("admin-1"), orderNumber: "D1", input: spot }), /not_found/);
    await assert.rejects(setCustomerDropPoint({ firestore: fs, request: post(null), orderNumber: "D1", input: spot }), TrackingAccessError);
    await assert.rejects(setCustomerDropPoint({ firestore: fs, request: post("cust-1"), orderNumber: "D2", input: spot }), DeliveryRuleError);
    await assert.rejects(setCustomerDropPoint({ firestore: fs, request: post("cust-1"), orderNumber: "D1", input: { ...spot, accuracy: 5000 } }), /not precise/);
    await assert.rejects(setCustomerDropPoint({ firestore: fs, request: post("cust-1"), orderNumber: "D1", input: { latitude: "x" } }), /Invalid location/);
    assert.equal(fs.commits.length, 0);
  });
});

describe("live tracking: honesty about location freshness and the start point", () => {
  async function tracked(extra: Record<string, Record<string, unknown>> = {}) {
    const fs = seed({ Z1: {} }, extra);
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "Z1" });
    await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, Date.now() - 1000) });
    return fs;
  }

  it("a fresh fix is live (not stale) and shows its update time", async () => {
    const fs = await tracked();
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "Z1" });
    assert.equal(view.rider?.stale, false);
    assert.ok(Date.now() - new Date(view.rider!.updatedAt).getTime() < 5_000);
    assert.equal(view.message, null);
  });

  it("no update for over a minute: last known position flagged 'temporarily unavailable'", async () => {
    const fs = await tracked();
    fs.docs.get("riderLocations/rider-1")!.capturedAt = new Date(Date.now() - 2 * 60_000);
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "Z1" });
    assert.equal(view.rider?.stale, true);
    assert.match(String(view.message), /temporarily unavailable/);
  });

  it("no restaurant marker unless its coordinates are configured (never guessed)", async () => {
    const fs = await tracked();
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "Z1" });
    assert.equal(view.restaurant, null);
  });

  it("restaurant start point comes from Settings > Address", async () => {
    const fs = await tracked({ "settings/restaurant": { address: { latitude: "25.7451", longitude: "82.6829" } } });
    const view = await getOrderTracking({ firestore: fs, request: asViewer("cust-1"), orderNumber: "Z1" });
    assert.deepEqual(view.restaurant, { latitude: 25.7451, longitude: 82.6829 });
  });

  it("location updates are tied to the rider's own tracked orders only", async () => {
    const fs = seed({ Z2: { assignedDeliveryBoyUid: "rider-2" } });
    const result = await recordRiderLocation({ firestore: fs, deliveryBoy: rider, location: fix(restaurant, Date.now() - 1000) });
    assert.equal(result.status, "stopped", "rider-1 has no started delivery, so nothing is stored");
    assert.equal(fs.docs.get("riderLocations/rider-1")!.latitude, undefined);
  });
});
