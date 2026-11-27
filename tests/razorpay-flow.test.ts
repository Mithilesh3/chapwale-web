// Online payment (Razorpay) verification with a simulated Razorpay API (no network, no real keys).
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { afterEach, beforeEach, describe, it } from "node:test";
import { errorResponse } from "../lib/server/api-helpers";
import { parseCartLines } from "../lib/server/order-pricing";
import { PaymentVerificationError, placeOrder, type CustomerDetailsInput } from "../lib/server/place-order";
import { RazorpayApiError } from "../lib/server/razorpay";
import { createFakeFirestore } from "./fake-firestore";

process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = "rzp_test_unit";
process.env.RAZORPAY_KEY_SECRET = "unit-test-secret";

const menu = {
  "menuCategories/cat-chaap": { name: "Chaap" },
  "menuItems/malai-chaap": { name: "Malai Chaap", categoryId: "cat-chaap", halfPrice: 120, fullPrice: 220, available: true },
};
const details: CustomerDetailsInput = {
  customerName: "Asha Verma",
  phone: "9876543210",
  orderType: "pickup",
  deliveryAddress: "",
  landmark: "",
  deliveryInstructions: "",
  selectedAddressId: null,
};
const lines = parseCartLines([{ menuItemId: "malai-chaap", portionId: "full", quantity: 1 }]);
const sign = (orderId: string, paymentId: string) => crypto.createHmac("sha256", "unit-test-secret").update(`${orderId}|${paymentId}`).digest("hex");

type FakeGateway = { payments: Record<string, unknown>; orders: Record<string, unknown>; status?: number };
let gateway: FakeGateway;
const realFetch = globalThis.fetch;

beforeEach(() => {
  gateway = { payments: {}, orders: {} };
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (gateway.status) {
      return new Response(JSON.stringify({ error: { description: "Authentication failed" } }), { status: gateway.status });
    }
    const [, kind, id] = url.match(/\/v1\/(payments|orders)\/([^/?]+)/) ?? [];
    const body = kind === "payments" ? gateway.payments[id] : kind === "orders" ? gateway.orders[id] : undefined;
    return body
      ? new Response(JSON.stringify(body), { status: 200 })
      : new Response(JSON.stringify({ error: { description: "The id provided does not exist" } }), { status: 400 });
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

async function quoteTotal() {
  // Price once with COD on a throwaway fake to learn the server total for this cart.
  const fs = createFakeFirestore({ ...menu });
  return (await placeOrder({ firestore: fs, customerUid: "cust-1", details, lines, paymentMethod: "COD", razorpay: null })).total;
}

function payFor(total: number, overrides: { amount?: number; customerUid?: string; status?: string } = {}) {
  const paise = Math.round(total * 100);
  gateway.orders.order_1 = { id: "order_1", amount: paise, amount_paid: paise, currency: "INR", status: "paid", notes: { customerUid: overrides.customerUid ?? "cust-1" } };
  gateway.payments.pay_1 = { id: "pay_1", order_id: "order_1", amount: overrides.amount ?? paise, currency: "INR", status: overrides.status ?? "captured" };
  return { orderId: "order_1", paymentId: "pay_1", signature: sign("order_1", "pay_1") };
}

describe("Razorpay online payment", () => {
  it("creates a PAID online order only after Razorpay confirms the captured amount", async () => {
    const total = await quoteTotal();
    const fs = createFakeFirestore({ ...menu });
    const result = await placeOrder({ firestore: fs, customerUid: "cust-1", details, lines, paymentMethod: "ONLINE", razorpay: payFor(total) });
    const order = fs.docs.get(`orders/${result.orderNumber}`)!;
    assert.equal(order.paymentStatus, "PAID");
    assert.equal(order.paymentMethod, "ONLINE");
    assert.equal(order.razorpayPaymentId, "pay_1");
    assert.equal(order.total, total);
  });

  it("rejects a payment for a different amount", async () => {
    const total = await quoteTotal();
    const fs = createFakeFirestore({ ...menu });
    await assert.rejects(
      placeOrder({ firestore: fs, customerUid: "cust-1", details, lines, paymentMethod: "ONLINE", razorpay: payFor(total, { amount: 100 }) }),
      /amount does not match/
    );
    assert.equal(fs.commits.length, 0);
  });

  it("rejects a payment started by another customer", async () => {
    const total = await quoteTotal();
    await assert.rejects(
      placeOrder({ firestore: createFakeFirestore({ ...menu }), customerUid: "cust-1", details, lines, paymentMethod: "ONLINE", razorpay: payFor(total, { customerUid: "someone-else" }) }),
      /different account/
    );
  });

  it("rejects a payment that is not captured/authorized", async () => {
    const total = await quoteTotal();
    await assert.rejects(
      placeOrder({ firestore: createFakeFirestore({ ...menu }), customerUid: "cust-1", details, lines, paymentMethod: "ONLINE", razorpay: payFor(total, { status: "failed" }) }),
      /not been completed/
    );
  });

  it("an unknown payment id is a payment error (HTTP 402), not a server crash", async () => {
    const proof = { orderId: "order_x", paymentId: "pay_x", signature: sign("order_x", "pay_x") };
    await assert.rejects(
      placeOrder({ firestore: createFakeFirestore({ ...menu }), customerUid: "cust-1", details, lines, paymentMethod: "ONLINE", razorpay: proof }),
      PaymentVerificationError
    );
    assert.equal(errorResponse(new PaymentVerificationError("x"), "test").status, 402);
  });

  it("rejected Razorpay keys (401) tell the customer to use COD (HTTP 503), not a generic 500", async () => {
    gateway.status = 401;
    const proof = { orderId: "order_x", paymentId: "pay_x", signature: sign("order_x", "pay_x") };
    let caught: unknown;
    try {
      await placeOrder({ firestore: createFakeFirestore({ ...menu }), customerUid: "cust-1", details, lines, paymentMethod: "ONLINE", razorpay: proof });
    } catch (error) {
      caught = error;
    }
    assert.ok(caught instanceof RazorpayApiError);
    const response = errorResponse(caught, "test");
    assert.equal(response.status, 503);
    assert.match(String((await response.json()).error), /Cash on Delivery/);
  });
});
