// Pure workflow rules shared by the admin panel, server and Delivery Boy Portal.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getNextActions } from "../lib/admin/order-details";
import {
  canTransitionOrderStatus,
  customerStatusLabel,
  getMilestoneTime,
  getProgressIndex,
  getProgressMilestones,
  type OrderStatus,
} from "../lib/order-status";
import { RIDER_ACTIVE_STATUSES, dispatchActionLabel, planDispatch, riderAssignmentState, type DispatchInput } from "../lib/order-workflow";

const base: DispatchInput = {
  orderStatus: "Accepted",
  fulfilment: "delivery",
  assignedRiderUid: "rider-1",
  paymentMethod: "COD",
  paymentStatus: "PENDING",
};

describe("planDispatch", () => {
  it("dispatches straight from Accepted, recording Ready + Out for Delivery but no Preparing", () => {
    assert.deepEqual(planDispatch(base), { ok: true, alreadyDispatched: false, steps: ["Ready", "Out for Delivery"] });
  });

  it("dispatches from Preparing with Ready + Out for Delivery", () => {
    const plan = planDispatch({ ...base, orderStatus: "Preparing" });
    assert.deepEqual(plan, { ok: true, alreadyDispatched: false, steps: ["Ready", "Out for Delivery"] });
  });

  it("only records Out for Delivery when the order is already Ready", () => {
    const plan = planDispatch({ ...base, orderStatus: "Ready" });
    assert.deepEqual(plan, { ok: true, alreadyDispatched: false, steps: ["Out for Delivery"] });
  });

  it("blocks dispatch without an assigned rider", () => {
    for (const rider of ["", "   ", null, undefined]) {
      const plan = planDispatch({ ...base, assignedRiderUid: rider });
      assert.equal(plan.ok, false);
      assert.equal(!plan.ok && plan.code, "no-rider");
    }
  });

  it("blocks online orders whose payment is not verified", () => {
    const plan = planDispatch({ ...base, paymentMethod: "ONLINE", paymentStatus: "PENDING" });
    assert.equal(!plan.ok && plan.code, "payment");
    assert.equal(planDispatch({ ...base, paymentMethod: "ONLINE", paymentStatus: "PAID" }).ok, true);
  });

  it("blocks pending, closed and pickup orders", () => {
    assert.equal(!planDispatch({ ...base, orderStatus: "Pending" }).ok, true);
    assert.equal(!planDispatch({ ...base, orderStatus: "Delivered" }).ok, true);
    assert.equal(!planDispatch({ ...base, orderStatus: "Cancelled" }).ok, true);
    assert.equal(!planDispatch({ ...base, orderStatus: "Unknown" }).ok, true);
    assert.equal(!planDispatch({ ...base, fulfilment: "pickup" }).ok, true);
  });

  it("treats an already dispatched order as done (safe repeat)", () => {
    assert.deepEqual(planDispatch({ ...base, orderStatus: "Out for Delivery" }), { ok: true, alreadyDispatched: true, steps: [] });
  });

  it("labels the action by stage", () => {
    assert.equal(dispatchActionLabel("Accepted"), "Mark Ready & Dispatch");
    assert.equal(dispatchActionLabel("Preparing"), "Mark Ready & Dispatch");
    assert.equal(dispatchActionLabel("Ready"), "Send Out for Delivery");
  });
});

describe("admin status transitions", () => {
  it("makes Preparing optional: Accepted may go to Ready or Preparing", () => {
    assert.equal(canTransitionOrderStatus("Accepted", "Ready", "delivery"), true);
    assert.equal(canTransitionOrderStatus("Accepted", "Preparing", "delivery"), true);
    assert.equal(canTransitionOrderStatus("Accepted", "Ready", "pickup"), true);
    assert.deepEqual(getNextActions("Accepted", "pickup"), ["Ready", "Preparing"]);
  });

  it("still forbids skipping further ahead or going backwards", () => {
    assert.equal(canTransitionOrderStatus("Accepted", "Delivered", "delivery"), false);
    assert.equal(canTransitionOrderStatus("Pending", "Ready", "delivery"), false);
    assert.equal(canTransitionOrderStatus("Ready", "Preparing", "delivery"), false);
    assert.equal(canTransitionOrderStatus("Delivered", "Cancelled", "delivery"), false);
  });
});

describe("customer progress: Accepted -> Delivered only", () => {
  const labels = (type: "delivery" | "pickup") => getProgressMilestones(type).map((step) => step.label);
  const stage = (status: OrderStatus, type: "delivery" | "pickup" = "delivery") =>
    getProgressIndex(status, getProgressMilestones(type));

  it("delivery timeline is Accepted -> Delivered (no Preparing / Ready / Out for Delivery)", () => {
    assert.deepEqual(labels("delivery"), ["Accepted", "Delivered"]);
  });

  it("pickup timeline is Accepted -> Picked Up", () => {
    assert.deepEqual(labels("pickup"), ["Accepted", "Picked Up"]);
  });

  it("maps internal statuses onto the two stages", () => {
    assert.equal(stage("Pending"), -1, "not accepted yet: no stage reached");
    for (const status of ["Accepted", "Preparing", "Ready", "Out for Delivery"] as const) {
      assert.equal(stage(status), 0, status);
    }
    assert.equal(stage("Delivered"), 1);
    assert.equal(stage("Cancelled"), -1);
  });

  it("stage time is when the stage was first reached", () => {
    const accepted = getProgressMilestones("delivery")[0];
    const times = { Accepted: new Date("2026-11-27T12:01:00Z"), Ready: new Date("2026-11-27T12:20:00Z") };
    assert.equal(getMilestoneTime(accepted, times)?.toISOString(), "2026-11-27T12:01:00.000Z");
    assert.equal(getMilestoneTime(getProgressMilestones("delivery")[1], times), null);
  });

  it("customer badges never show Preparing or Ready for delivery orders", () => {
    assert.equal(customerStatusLabel("Preparing"), "Order Accepted");
    assert.equal(customerStatusLabel("Ready"), "Order Accepted");
    assert.equal(customerStatusLabel("Ready", "pickup"), "Ready for Pickup");
  });
});

describe("rider assignment state", () => {
  const state = (orderStatus: OrderStatus, rider: string, deliveryStatus: string) => riderAssignmentState({ orderStatus, assignedRiderUid: rider, deliveryStatus });
  it("reads the existing order fields", () => {
    assert.equal(state("Accepted", "", ""), "unassigned");
    assert.equal(state("Accepted", "r1", "ASSIGNED"), "awaiting");
    assert.equal(state("Preparing", "r1", "ACCEPTED"), "accepted");
    assert.equal(state("Accepted", "", "REJECTED"), "rejected");
    assert.equal(state("Out for Delivery", "r1", "OUT_FOR_DELIVERY"), "out");
    assert.equal(state("Delivered", "r1", "DELIVERED"), "delivered");
  });
  it("the rider portal shows assignments from Accepted onwards", () => {
    assert.deepEqual([...RIDER_ACTIVE_STATUSES], ["Accepted", "Preparing", "Ready", "Out for Delivery"]);
  });
});
