// Checkout: server-side order creation (POST /api/orders) against a fake Firestore.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import { OrderConflictError, PaymentVerificationError, placeOrder, type CustomerDetailsInput } from "../lib/server/place-order";
import { parseCartLines } from "../lib/server/order-pricing";
import { verifyRazorpaySignature } from "../lib/server/razorpay";
import { createFakeFirestore } from "./fake-firestore";

// Dummy values for this test process only (never real keys).
process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = "rzp_test_unit";
process.env.RAZORPAY_KEY_SECRET = "unit-test-secret";

const menu = {
  "menuCategories/cat-chaap": { name: "Chaap" },
  "menuItems/malai-chaap": { name: "Malai Chaap", categoryId: "cat-chaap", halfPrice: 120, fullPrice: 220, available: true },
  "menuItems/sold-out": { name: "Sold Out Chaap", categoryId: "cat-chaap", halfPrice: 100, fullPrice: 180, available: false },
};

// The two stub documents found in production: QA test data left at CW100009/CW100010.
const qaStubs = {
  "orders/CW100009": { orderNumber: "CW100009", orderStatus: "Ready", customerName: "QA Customer", grandTotal: 100 },
  "orders/CW100010": { orderNumber: "CW100010", orderStatus: "Ready", customerName: "QA Customer", grandTotal: 100 },
};

const details: CustomerDetailsInput = {
  customerName: "Asha Verma",
  phone: "9876543210",
  orderType: "delivery",
  deliveryAddress: "T D College Road, Jaunpur",
  landmark: "Near Sai Mandir",
  deliveryInstructions: "",
  selectedAddressId: null,
};

// Prices sent by the browser are ignored: only ids, portion and quantity are read.
const cart = parseCartLines([{ menuItemId: "malai-chaap", portionId: "full", quantity: 2, price: 1, total: 2 }]);

describe("placeOrder: order numbers", () => {
  it("ROOT CAUSE: skips numbers already taken by stray documents instead of failing with 500", async () => {
    const fs = createFakeFirestore({ ...menu, ...qaStubs, "meta/ordersCounter": { current: 100008 } });

    const result = await placeOrder({ firestore: fs, customerUid: "cust-1", details, lines: cart, paymentMethod: "COD", razorpay: null });

    assert.equal(result.orderNumber, "CW100011");
    assert.equal(fs.docs.get("meta/ordersCounter")!.current, 100011);
    assert.deepEqual(fs.docs.get("orders/CW100009"), qaStubs["orders/CW100009"], "existing documents are never touched");
    assert.deepEqual(fs.docs.get("orders/CW100010"), qaStubs["orders/CW100010"]);
  });

  it("uses the next number when nothing collides, and numbers stay unique", async () => {
    const fs = createFakeFirestore({ ...menu, "meta/ordersCounter": { current: 100008 } });
    const first = await placeOrder({ firestore: fs, customerUid: "cust-1", details, lines: cart, paymentMethod: "COD", razorpay: null });
    const second = await placeOrder({ firestore: fs, customerUid: "cust-1", details, lines: cart, paymentMethod: "COD", razorpay: null });
    assert.equal(first.orderNumber, "CW100009");
    assert.equal(second.orderNumber, "CW100010");
  });

  it("starts at CW100001 when the counter does not exist yet", async () => {
    const fs = createFakeFirestore({ ...menu });
    const result = await placeOrder({ firestore: fs, customerUid: "cust-1", details, lines: cart, paymentMethod: "COD", razorpay: null });
    assert.equal(result.orderNumber, "CW100001");
  });
});

describe("placeOrder: COD", () => {
  it("creates a pending, unpaid COD order priced from the menu on the server", async () => {
    const fs = createFakeFirestore({ ...menu, "meta/ordersCounter": { current: 100008 } });
    const result = await placeOrder({ firestore: fs, customerUid: "cust-1", details, lines: cart, paymentMethod: "COD", razorpay: null });
    const order = fs.docs.get(`orders/${result.orderNumber}`)!;
    const items = order.items as Array<Record<string, unknown>>;

    assert.equal(order.paymentMethod, "COD");
    assert.equal(order.paymentStatus, "PENDING", "COD is never marked paid at checkout");
    assert.equal(order.orderStatus, "PENDING");
    assert.equal(order.customerUid, "cust-1");
    assert.equal(order.pricedBy, "server");
    assert.equal(items[0].unitPrice, 220, "server menu price, not the browser's");
    assert.equal(items[0].quantity, 2);
    assert.equal(order.itemsTotal, 440);
    assert.equal(order.total, result.total);
    assert.ok(result.total >= 440);
    assert.equal([...fs.docs.keys()].filter((key) => key.startsWith("adminNotifications/")).length, 1, "admin is notified once");
  });

  it("rejects unavailable dishes and writes nothing", async () => {
    const fs = createFakeFirestore({ ...menu, "meta/ordersCounter": { current: 100008 } });
    await assert.rejects(
      placeOrder({ firestore: fs, customerUid: "cust-1", details, lines: parseCartLines([{ menuItemId: "sold-out", portionId: "full", quantity: 1 }]), paymentMethod: "COD", razorpay: null }),
      OrderConflictError
    );
    assert.equal(fs.commits.length, 0);
  });
});

describe("placeOrder: online payment checks", () => {
  it("refuses an online order without payment proof", async () => {
    const fs = createFakeFirestore({ ...menu });
    await assert.rejects(
      placeOrder({ firestore: fs, customerUid: "cust-1", details, lines: cart, paymentMethod: "ONLINE", razorpay: null }),
      PaymentVerificationError
    );
    assert.equal(fs.commits.length, 0);
  });

  it("refuses a forged Razorpay signature before calling Razorpay", async () => {
    const fs = createFakeFirestore({ ...menu });
    await assert.rejects(
      placeOrder({
        firestore: fs,
        customerUid: "cust-1",
        details,
        lines: cart,
        paymentMethod: "ONLINE",
        razorpay: { orderId: "order_x", paymentId: "pay_x", signature: "0".repeat(64) },
      }),
      /signature is invalid/
    );
    assert.equal(fs.commits.length, 0);
  });

  it("returns the existing order for a repeated payment (no duplicate order)", async () => {
    const fs = createFakeFirestore({ ...menu, "orders/CW100005": { orderNumber: "CW100005", razorpayPaymentId: "pay_dup", total: 462 } });
    const result = await placeOrder({
      firestore: fs,
      customerUid: "cust-1",
      details,
      lines: cart,
      paymentMethod: "ONLINE",
      razorpay: { orderId: "order_dup", paymentId: "pay_dup", signature: "x" },
    });
    assert.deepEqual(result, { orderNumber: "CW100005", total: 462, alreadyPlaced: true });
    assert.equal(fs.commits.length, 0);
  });

  it("verifies Razorpay signatures with HMAC-SHA256 of order|payment", () => {
    const good = crypto.createHmac("sha256", "unit-test-secret").update("order_1|pay_1").digest("hex");
    assert.equal(verifyRazorpaySignature({ razorpayOrderId: "order_1", razorpayPaymentId: "pay_1", razorpaySignature: good }), true);
    assert.equal(verifyRazorpaySignature({ razorpayOrderId: "order_1", razorpayPaymentId: "pay_2", razorpaySignature: good }), false);
    assert.equal(verifyRazorpaySignature({ razorpayOrderId: "order_1", razorpayPaymentId: "pay_1", razorpaySignature: "short" }), false);
  });
});
