// Server-side order workflow: admin dispatch + Delivery Boy Portal, against a fake Firestore.
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { DispatchRuleError, dispatchOrder } from "../lib/server/admin-dispatch";
import { DeliveryRuleError, completeDelivery, listAssignedOrders, respondToAssignment, type DeliveryBoy } from "../lib/server/delivery";
import { startDelivery } from "../lib/server/live-tracking";
import { createFakeFirestore, type FakeFirestore } from "./fake-firestore";

const admin = { uid: "admin-1" };
const rider: DeliveryBoy = { uid: "rider-1", name: "Ravi", phone: "9000000001", email: "ravi@example.com" };

const baseOrder = {
  orderType: "delivery",
  orderStatus: "Accepted",
  assignedDeliveryBoyUid: "rider-1",
  assignedDeliveryBoyName: "Ravi",
  customerUid: "cust-1",
  customerName: "Asha",
  customerPhone: "9111111111",
  deliveryAddress: "TD College Road",
  items: [{ name: "Malai Chaap", variantLabel: "Full", quantity: 2 }],
  total: 480,
  paymentMethod: "COD",
  paymentStatus: "PENDING",
  statusHistory: [{ status: "Accepted", time: new Date("2026-11-27T12:01:00Z"), updatedBy: "admin-1" }],
  createdAt: new Date("2026-11-27T12:00:00Z"),
};

function seed(orders: Record<string, Record<string, unknown>>) {
  return createFakeFirestore({
    "deliveryBoys/rider-1": { name: "Ravi", role: "delivery_boy", active: true },
    "deliveryBoys/rider-off": { name: "Old", role: "delivery_boy", active: false },
    ...Object.fromEntries(Object.entries(orders).map(([id, data]) => [`orders/${id}`, { ...baseOrder, orderNumber: id, ...data }])),
  });
}

const history = (fs: FakeFirestore, id: string) =>
  ((fs.docs.get(`orders/${id}`)?.statusHistory as Array<{ status: string }>) ?? []).map((entry) => entry.status);

const notifications = (fs: FakeFirestore) => [...fs.docs.keys()].filter((path) => path.startsWith("notifications/"));

describe("admin dispatch (Mark Ready & Dispatch)", () => {
  let fs: FakeFirestore;

  beforeEach(() => {
    fs = seed({
      CW1: {},
      CW2: { orderStatus: "Preparing" },
      CW3: { orderStatus: "Ready" },
      CW4: { assignedDeliveryBoyUid: "", assignedDeliveryBoyName: "" },
      CW5: { paymentMethod: "ONLINE", paymentStatus: "PENDING" },
      CW6: { assignedDeliveryBoyUid: "rider-off" },
      CW7: { orderType: "pickup" },
      CW8: { orderStatus: "Pending" },
      CW9: { orderStatus: "Cancelled" },
      CW10: { paymentMethod: "ONLINE", paymentStatus: "PAID" },
    });
  });

  it("goes Accepted -> Out for Delivery in one action, history Ready + Out for Delivery, no Preparing", async () => {
    const result = await dispatchOrder({ firestore: fs, admin, orderId: "CW1" });
    const order = fs.docs.get("orders/CW1")!;

    assert.deepEqual(result.recordedSteps, ["Ready", "Out for Delivery"]);
    assert.equal(order.orderStatus, "Out for Delivery");
    assert.equal(order.deliveryStatus, "OUT_FOR_DELIVERY");
    assert.ok(order.deliveryOutForDeliveryAt instanceof Date);
    assert.equal(order.deliveryUpdatedBy, "admin-1");
    assert.deepEqual(history(fs, "CW1"), ["Accepted", "Ready", "Out for Delivery"]);
    assert.equal(fs.commits.length, 1, "one atomic commit");
    assert.equal(notifications(fs).length, 1, "customer gets one notification, not two");
    assert.equal(order.paymentStatus, "PENDING", "dispatch never touches payment");
  });

  it("keeps a real Preparing entry and adds Ready + Out for Delivery", async () => {
    fs.docs.get("orders/CW2")!.statusHistory = [
      ...(baseOrder.statusHistory as unknown[]),
      { status: "Preparing", time: new Date(), updatedBy: "admin-1" },
    ];
    await dispatchOrder({ firestore: fs, admin, orderId: "CW2" });
    assert.deepEqual(history(fs, "CW2"), ["Accepted", "Preparing", "Ready", "Out for Delivery"]);
  });

  it("only adds Out for Delivery for a Ready order", async () => {
    await dispatchOrder({ firestore: fs, admin, orderId: "CW3" });
    assert.deepEqual(history(fs, "CW3"), ["Accepted", "Out for Delivery"]);
  });

  it("blocks dispatch without a rider and writes nothing", async () => {
    await assert.rejects(dispatchOrder({ firestore: fs, admin, orderId: "CW4" }), (error: Error) =>
      error instanceof DispatchRuleError && /Assign a delivery partner/.test(error.message)
    );
    assert.equal(fs.docs.get("orders/CW4")!.orderStatus, "Accepted");
    assert.equal(fs.commits.length, 0);
  });

  it("blocks an inactive rider", async () => {
    await assert.rejects(dispatchOrder({ firestore: fs, admin, orderId: "CW6" }), /not active/);
  });

  it("blocks unverified online payments, allows verified ones", async () => {
    await assert.rejects(dispatchOrder({ firestore: fs, admin, orderId: "CW5" }), /payment is not verified/);
    await dispatchOrder({ firestore: fs, admin, orderId: "CW10" });
    assert.equal(fs.docs.get("orders/CW10")!.orderStatus, "Out for Delivery");
  });

  it("blocks pickup, pending, cancelled, missing and malformed orders", async () => {
    for (const orderId of ["CW7", "CW8", "CW9", "NOPE", "../admins/x"]) {
      await assert.rejects(dispatchOrder({ firestore: fs, admin, orderId }), DispatchRuleError, orderId);
    }
    assert.equal(fs.commits.length, 0);
  });

  it("is safe to click twice: the second call changes nothing", async () => {
    await dispatchOrder({ firestore: fs, admin, orderId: "CW1" });
    const again = await dispatchOrder({ firestore: fs, admin, orderId: "CW1" });
    assert.equal(again.alreadyDispatched, true);
    assert.equal(fs.commits.length, 1);
    assert.deepEqual(history(fs, "CW1"), ["Accepted", "Ready", "Out for Delivery"]);
  });

  it("retries after a concurrent change and re-checks the order", async () => {
    fs.abortNextCommits(1);
    const result = await dispatchOrder({ firestore: fs, admin, orderId: "CW1" });
    assert.equal(result.alreadyDispatched, false);
    assert.equal(fs.commits.length, 1);
  });
});

describe("Delivery Boy Portal", () => {
  let fs: FakeFirestore;
  const complete = (orderNumber: string, confirmCashCollected = false) =>
    completeDelivery({ firestore: fs, deliveryBoy: rider, orderNumber, confirmCashCollected });

  beforeEach(() => {
    fs = seed({
      D1: { orderStatus: "Out for Delivery" },
      D2: { orderStatus: "Out for Delivery", paymentMethod: "ONLINE", paymentStatus: "PAID", razorpayPaymentId: "pay_x" },
      D3: { orderStatus: "Out for Delivery", paymentMethod: "ONLINE", paymentStatus: "PENDING" },
      D4: { orderStatus: "Out for Delivery", assignedDeliveryBoyUid: "rider-2" },
      D5: { orderStatus: "Accepted", deliveryStatus: "ASSIGNED" },
      D6: { orderStatus: "Preparing", deliveryStatus: "ACCEPTED" },
      D7: { orderStatus: "Ready", deliveryStatus: "ACCEPTED" },
      D8: { orderStatus: "Delivered", paymentStatus: "PAID", deliveryDeliveredAt: new Date("2026-11-26T10:00:00Z") },
      D9: { orderStatus: "Cancelled" },
      D10: { orderStatus: "Pending", deliveryStatus: "ASSIGNED" },
    });
  });

  it("ROOT CAUSE: an order assigned while still Accepted/Preparing shows in the rider's portal", async () => {
    const { active, completed } = await listAssignedOrders(fs, "rider-1");
    assert.deepEqual(active.map((order) => order.orderNumber).sort(), ["D1", "D2", "D3", "D5", "D6", "D7"]);
    assert.deepEqual(completed.map((order) => order.orderNumber), ["D8"]);
    assert.ok(!active.some((order) => order.orderNumber === "D10"), "not before the restaurant accepts it");
  });

  it("shows the details the rider needs; phone only after accepting", async () => {
    const { active } = await listAssignedOrders(fs, "rider-1");
    const awaiting = active.find((order) => order.orderNumber === "D5")!;
    const accepted = active.find((order) => order.orderNumber === "D6")!;
    assert.equal(awaiting.assignment, "awaiting");
    assert.equal(awaiting.customerPhone, "");
    assert.equal(awaiting.customerName, "Asha");
    assert.equal(awaiting.deliveryAddress, "TD College Road");
    assert.equal(awaiting.grandTotal, 480);
    assert.equal(awaiting.items[0].quantity, 2);
    assert.equal(awaiting.paymentMethod, "COD");
    assert.equal(awaiting.canStart, false);
    assert.equal(accepted.assignment, "accepted");
    assert.equal(accepted.customerPhone, "9111111111");
    assert.equal(accepted.canStart, true);
    assert.equal(accepted.canComplete, false, "cannot deliver before picking up");
  });

  it("COD requires the cash confirmation", async () => {
    await assert.rejects(complete("D1", false), /Collect the cash/);
    assert.equal(fs.docs.get("orders/D1")!.paymentStatus, "PENDING");
    assert.equal(fs.commits.length, 0);
  });

  it("COD with confirmation sets PAID + Delivered in one commit, notifies customer and admin", async () => {
    const result = await complete("D1", true);
    const order = fs.docs.get("orders/D1")!;
    assert.equal(result.cashCollected, true);
    assert.equal(order.orderStatus, "Delivered");
    assert.equal(order.deliveryStatus, "DELIVERED");
    assert.equal(order.paymentStatus, "PAID");
    assert.equal(order.paymentCollectedBy, "rider-1");
    assert.equal(order.deliveredBy, "rider-1");
    assert.ok(order.paymentCollectedAt instanceof Date);
    assert.ok(order.deliveryDeliveredAt instanceof Date);
    assert.equal(fs.commits.length, 1);
    assert.equal([...fs.docs.keys()].filter((key) => key.startsWith("notifications/")).length, 1);
    assert.equal([...fs.docs.keys()].filter((key) => key.startsWith("adminNotifications/")).length, 1);
  });

  it("double click / retry does not repeat the payment or delivery update", async () => {
    await complete("D1", true);
    const again = await complete("D1", true);
    assert.equal(again.alreadyCompleted, true);
    assert.equal(again.cashCollected, false);
    assert.equal(fs.commits.length, 1);
    assert.deepEqual(history(fs, "D1"), ["Accepted", "Delivered"]);
  });

  it("online paid: delivered, payment untouched, no cash asked", async () => {
    await complete("D2", true);
    const order = fs.docs.get("orders/D2")!;
    assert.equal(order.orderStatus, "Delivered");
    assert.equal(order.paymentStatus, "PAID");
    assert.equal(order.razorpayPaymentId, "pay_x");
    assert.equal(order.paymentCollectedBy, undefined);
  });

  it("online unpaid can never be marked delivered", async () => {
    await assert.rejects(complete("D3", true), DeliveryRuleError);
    assert.equal(fs.docs.get("orders/D3")!.orderStatus, "Out for Delivery");
  });

  it("rejects other riders' orders, orders not picked up yet and cancelled orders", async () => {
    await assert.rejects(complete("D4", true), /not assigned to you/);
    for (const orderNumber of ["D5", "D6", "D7"]) {
      await assert.rejects(complete(orderNumber, true), /Start Delivery/, orderNumber);
    }
    await assert.rejects(complete("D9", true), /cancelled/);
    assert.equal(fs.commits.length, 0);
  });
});

describe("rider accepts / rejects an assignment", () => {
  let fs: FakeFirestore;
  const respond = (orderNumber: string, accept: boolean, reason = "") =>
    respondToAssignment({ firestore: fs, deliveryBoy: rider, orderNumber, accept, reason });

  beforeEach(() => {
    fs = seed({
      A1: { orderStatus: "Accepted", deliveryStatus: "ASSIGNED" },
      A2: { orderStatus: "Out for Delivery", deliveryStatus: "OUT_FOR_DELIVERY" },
      A3: { orderStatus: "Accepted", assignedDeliveryBoyUid: "rider-2" },
      A4: { orderStatus: "Cancelled" },
      A5: { orderStatus: "Pending", deliveryStatus: "ASSIGNED" },
    });
  });

  it("accept records deliveryAcceptedAt and notifies the admin", async () => {
    const result = await respond("A1", true);
    const order = fs.docs.get("orders/A1")!;
    assert.deepEqual(result, { accepted: true, alreadyDone: false });
    assert.equal(order.deliveryStatus, "ACCEPTED");
    assert.ok(order.deliveryAcceptedAt instanceof Date);
    assert.equal(order.assignedDeliveryBoyUid, "rider-1");
    const notes = [...fs.docs.entries()].filter(([key]) => key.startsWith("adminNotifications/")).map(([, value]) => value);
    assert.equal(notes.length, 1);
    assert.match(String(notes[0].title), /accepted A1/);
  });

  it("accepting twice is harmless", async () => {
    await respond("A1", true);
    const again = await respond("A1", true);
    assert.deepEqual(again, { accepted: true, alreadyDone: true });
    assert.equal(fs.commits.length, 1);
  });

  it("reject removes the rider, keeps who/why, and notifies the admin", async () => {
    await respond("A1", false, "Bike puncture");
    const order = fs.docs.get("orders/A1")!;
    assert.equal(order.assignedDeliveryBoyUid, "");
    assert.equal(order.deliveryStatus, "REJECTED");
    assert.equal(order.deliveryRejectedBy, "rider-1");
    assert.equal(order.deliveryRejectionReason, "Bike puncture");
    assert.equal(order.orderStatus, "Accepted", "the order itself is untouched");
    const notes = [...fs.docs.entries()].filter(([key]) => key.startsWith("adminNotifications/")).map(([, value]) => value);
    assert.match(String(notes[0].message), /Bike puncture/);
    const { active } = await listAssignedOrders(fs, "rider-1");
    assert.ok(!active.some((entry) => entry.orderNumber === "A1"), "gone from the rider's list");
  });

  it("cannot reject once the delivery has started; cannot touch others' or closed orders", async () => {
    await assert.rejects(respond("A2", false), /already started/);
    await assert.rejects(respond("A3", true), /not assigned to you/);
    await assert.rejects(respond("A4", true), /cancelled/);
    await assert.rejects(respond("A5", true), /not confirmed/);
    assert.equal(fs.commits.length, 0);
  });
});

describe("end-to-end: assign -> accept -> picked up -> live tracking -> delivered (COD)", () => {
  it("follows the order through all three portals with honest history", async () => {
    const fs = seed({ E1: { deliveryStatus: "ASSIGNED", assignedDeliveryBoyUid: "rider-1" } }); // admin accepted + assigned

    // Rider sees the new assignment immediately (status Accepted, not yet Ready).
    let view = await listAssignedOrders(fs, "rider-1");
    assert.deepEqual(view.active.map((order) => [order.orderNumber, order.assignment]), [["E1", "awaiting"]]);

    await respondToAssignment({ firestore: fs, deliveryBoy: rider, orderNumber: "E1", accept: true });
    await startDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "E1" });
    let order = fs.docs.get("orders/E1")!;
    assert.equal(order.orderStatus, "Out for Delivery");
    assert.equal(order.trackingActive, true);
    assert.ok(order.deliveryPickedUpAt instanceof Date);

    await completeDelivery({ firestore: fs, deliveryBoy: rider, orderNumber: "E1", confirmCashCollected: true });
    order = fs.docs.get("orders/E1")!;
    assert.equal(order.orderStatus, "Delivered");
    assert.equal(order.paymentStatus, "PAID");
    assert.equal(order.trackingActive, false);
    assert.deepEqual(history(fs, "E1"), ["Accepted", "Ready", "Out for Delivery", "Delivered"]);

    view = await listAssignedOrders(fs, "rider-1");
    assert.equal(view.active.length, 0);
    assert.deepEqual(view.completed.map((entry) => entry.orderNumber), ["E1"]);
  });
});
