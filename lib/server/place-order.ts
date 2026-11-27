import "server-only";
import crypto from "node:crypto";
import { SERVER_TIMESTAMP, type ServerFirestore, type ServerWrite } from "./firestore-admin";
import { OrderInputError, quoteOrder, type CartLineInput, type OrderQuote } from "./order-pricing";
import { RazorpayApiError, fetchRazorpayOrder, fetchRazorpayPayment, verifyRazorpaySignature } from "./razorpay";

export type CustomerDetailsInput = {
  customerName: string;
  phone: string;
  orderType: "delivery" | "pickup";
  deliveryAddress: string;
  landmark: string;
  deliveryInstructions: string;
  selectedAddressId: string | null;
};

export type RazorpayProof = { orderId: string; paymentId: string; signature: string };

export class OrderConflictError extends Error {
  constructor(
    message: string,
    readonly quote: OrderQuote | null = null
  ) {
    super(message);
  }
}

export class PaymentVerificationError extends Error {}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function parseCustomerDetails(raw: unknown): CustomerDetailsInput {
  const data = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const customerName = text(data.customerName, 80);
  const phone = text(data.phone, 20).replace(/\D/g, "");
  const orderType = data.orderType === "pickup" ? "pickup" : "delivery";
  const deliveryAddress = text(data.deliveryAddress, 400);
  const deliveryInstructions = text(data.deliveryInstructions, 250);

  if (customerName.length < 2) {
    throw new OrderInputError("Please enter a valid customer name.");
  }

  if (!/^\d{10}$/.test(phone)) {
    throw new OrderInputError("Please enter a valid 10-digit phone number.");
  }

  if (orderType === "delivery" && !deliveryAddress) {
    throw new OrderInputError("Delivery address is required for delivery orders.");
  }

  return {
    customerName,
    phone,
    orderType,
    deliveryAddress,
    landmark: text(data.landmark, 160),
    deliveryInstructions,
    selectedAddressId: typeof data.selectedAddressId === "string" && /^[A-Za-z0-9_-]{1,120}$/.test(data.selectedAddressId) ? data.selectedAddressId : null,
  };
}

export function parseRazorpayProof(raw: unknown): RazorpayProof {
  const data = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const orderId = text(data.orderId, 128);
  const paymentId = text(data.paymentId, 128);
  const signature = text(data.signature, 128);

  if (!orderId || !paymentId || !/^[a-fA-F0-9]{64}$/.test(signature)) {
    throw new PaymentVerificationError("Payment details are incomplete.");
  }

  return { orderId, paymentId, signature };
}

const toPaise = (rupees: number) => Math.round(rupees * 100);

/** Confirms with Razorpay that this payment really paid this customer's order in full. */
async function verifyOnlinePayment(proof: RazorpayProof, expectedTotal: number, customerUid: string): Promise<void> {
  if (!verifyRazorpaySignature({ razorpayOrderId: proof.orderId, razorpayPaymentId: proof.paymentId, razorpaySignature: proof.signature })) {
    throw new PaymentVerificationError("Payment signature is invalid.");
  }

  let payment: Awaited<ReturnType<typeof fetchRazorpayPayment>>;
  let razorpayOrder: Awaited<ReturnType<typeof fetchRazorpayOrder>>;

  try {
    [payment, razorpayOrder] = await Promise.all([fetchRazorpayPayment(proof.paymentId), fetchRazorpayOrder(proof.orderId)]);
  } catch (error) {
    // Razorpay does not know this payment/order (forged or wrong ids): a payment problem, not a server crash.
    if (error instanceof RazorpayApiError && (error.httpStatus === 400 || error.httpStatus === 404)) {
      throw new PaymentVerificationError("Payment could not be verified with Razorpay.");
    }
    throw error;
  }

  if (payment.order_id !== proof.orderId) {
    throw new PaymentVerificationError("Payment does not belong to this order.");
  }

  if (payment.status !== "captured" && payment.status !== "authorized") {
    throw new PaymentVerificationError("Payment has not been completed.");
  }

  if (payment.currency !== "INR" || payment.amount !== toPaise(expectedTotal) || razorpayOrder.amount !== toPaise(expectedTotal)) {
    throw new PaymentVerificationError("Paid amount does not match the order total.");
  }

  const notes = Array.isArray(razorpayOrder.notes) ? {} : razorpayOrder.notes;
  if (notes.customerUid !== customerUid) {
    throw new PaymentVerificationError("Payment was started by a different account.");
  }
}

async function readSavedAddress(firestore: ServerFirestore, customerUid: string, addressId: string | null) {
  if (!addressId) {
    return null;
  }

  const address = await firestore.getDoc(`customers/${customerUid}/addresses/${addressId}`);
  if (!address) {
    return null;
  }

  const data = address.data;
  const pick = (key: string) => (typeof data[key] === "string" ? (data[key] as string) : "");
  const coord = (key: string) => (typeof data[key] === "number" && Number.isFinite(data[key]) ? (data[key] as number) : null);

  return {
    id: address.id,
    uid: customerUid,
    label: pick("label") || pick("type") || "Home",
    fullAddress: pick("fullAddress"),
    landmark: pick("landmark"),
    city: pick("city"),
    state: pick("state"),
    pincode: pick("pincode"),
    latitude: coord("latitude"),
    longitude: coord("longitude"),
    isDefault: data.isDefault === true,
  };
}

const MAX_ORDER_NUMBER_SKIPS = 50;

export function formatOrderNumber(sequence: number): string {
  return `CW${String(sequence).padStart(6, "0")}`;
}

/** First sequence number >= `start` whose orders/CW###### document does not exist yet. */
async function findFreeOrderNumber(firestore: ServerFirestore, transaction: string, start: number): Promise<number> {
  for (let candidate = start; candidate < start + MAX_ORDER_NUMBER_SKIPS; candidate += 1) {
    const taken = await firestore.getDoc(`orders/${formatOrderNumber(candidate)}`, transaction);
    if (!taken) {
      return candidate;
    }
    console.warn(`[orders/place] order number ${formatOrderNumber(candidate)} is already used; skipping it.`);
  }

  throw new Error(`No free order number found after ${formatOrderNumber(start)}; check meta/ordersCounter.`);
}

/**
 * Creates an order from trusted data only. Throws OrderInputError (bad input),
 * OrderConflictError (items unavailable / prices changed) or PaymentVerificationError.
 */
export async function placeOrder(params: {
  firestore: ServerFirestore;
  customerUid: string;
  details: CustomerDetailsInput;
  lines: CartLineInput[];
  couponCode?: string;
  paymentMethod: "COD" | "ONLINE";
  razorpay: RazorpayProof | null;
}): Promise<{ orderNumber: string; total: number; alreadyPlaced: boolean }> {
  const { firestore, customerUid, details, lines, paymentMethod, razorpay } = params;

  if (paymentMethod === "ONLINE") {
    if (!razorpay) {
      throw new PaymentVerificationError("Online payment details are missing.");
    }

    // Idempotency: a retried request for the same payment returns the existing order.
    const existing = await firestore.query("orders", [{ field: "razorpayPaymentId", op: "EQUAL", value: razorpay.paymentId }], 1);
    if (existing.length > 0) {
      return { orderNumber: String(existing[0].data.orderNumber ?? existing[0].id), total: Number(existing[0].data.total ?? 0), alreadyPlaced: true };
    }
  }

  const quote = await quoteOrder({ firestore, lines, couponCode: params.couponCode, customerId: details.phone, customerUid });

  if (quote.problems.length > 0 || quote.lines.length === 0) {
    throw new OrderConflictError(
      paymentMethod === "ONLINE"
        ? "Some items became unavailable after payment. Please contact the restaurant for a refund."
        : "Some items in your cart are no longer available.",
      quote
    );
  }

  if (params.couponCode && quote.coupon && !quote.coupon.valid) {
    throw new OrderConflictError(quote.coupon.message, quote);
  }

  if (paymentMethod === "ONLINE") {
    if (quote.total <= 0) {
      throw new OrderInputError("Online payment is not available for zero-value orders.");
    }
    await verifyOnlinePayment(razorpay!, quote.total, customerUid);
  }

  const savedAddress = await readSavedAddress(firestore, customerUid, details.selectedAddressId);
  const paid = paymentMethod === "ONLINE";

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const transaction = await firestore.beginTransaction();

    try {
      const counter = await firestore.getDoc("meta/ordersCounter", transaction);
      const current = Number(counter?.data.current ?? 100000);
      // Skip numbers that are already taken by a document the counter does not know about
      // (e.g. old test/imported orders). Without this, every checkout retried the same taken
      // number and failed with "Document already exists" (HTTP 500).
      const next = await findFreeOrderNumber(firestore, transaction, (Number.isFinite(current) ? current : 100000) + 1);
      const orderNumber = formatOrderNumber(next);

      const order: Record<string, unknown> = {
        orderNumber,
        customerUid,
        selectedAddressId: savedAddress?.id ?? null,
        customerName: details.customerName,
        customerId: details.phone,
        customerPhone: details.phone,
        phone: details.phone,
        orderType: details.orderType,
        deliveryAddress: details.orderType === "delivery" ? details.deliveryAddress : "",
        landmark: details.orderType === "delivery" ? details.landmark : "",
        savedAddressSnapshot: savedAddress,
        deliveryInstructions: details.deliveryInstructions,
        items: quote.lines.map((line) => ({
          id: `${line.menuItemId}-${line.portionId}`,
          menuItemId: line.menuItemId,
          name: line.name,
          // Inline (data:) images uploaded from the admin panel are not copied into orders.
          image: line.image.startsWith("data:") ? "" : line.image,
          categoryId: line.categoryId,
          category: line.categoryName,
          pricingModel: line.pricingModel,
          variantId: line.portionId,
          variantLabel: line.portionLabel,
          gstRate: 5,
          unitPrice: line.unitPrice,
          price: line.unitPrice,
          quantity: line.quantity,
          lineTotal: line.lineTotal,
        })),
        itemsTotal: quote.itemsTotal,
        subtotal: quote.subtotal,
        tax: quote.gst,
        gst: quote.gst,
        deliveryCharge: quote.deliveryCharge,
        discount: quote.discount,
        discountAmount: quote.discount,
        total: quote.total,
        grandTotal: quote.total,
        paymentMethod,
        paymentGateway: paid ? "razorpay" : null,
        paymentStatus: paid ? "PAID" : "PENDING",
        paymentId: razorpay?.paymentId ?? null,
        orderId: razorpay?.orderId ?? null,
        signature: razorpay?.signature ?? null,
        razorpayOrderId: razorpay?.orderId ?? null,
        razorpayPaymentId: razorpay?.paymentId ?? null,
        razorpaySignature: razorpay?.signature ?? null,
        orderStatus: "PENDING",
        couponCode: quote.coupon?.valid ? quote.coupon.code : null,
        couponTitle: quote.coupon?.valid ? quote.coupon.title : null,
        pricedBy: "server",
        createdAt: SERVER_TIMESTAMP,
        updatedAt: SERVER_TIMESTAMP,
        ...(paid ? { paidAt: SERVER_TIMESTAMP } : { paidAt: null }),
      };

      const writes: ServerWrite[] = [
        { kind: "set", path: "meta/ordersCounter", data: { current: next, updatedAt: SERVER_TIMESTAMP }, merge: true },
        { kind: "set", path: `orders/${orderNumber}`, data: order, mustNotExist: true },
        {
          kind: "set",
          path: `adminNotifications/${crypto.randomUUID().replace(/-/g, "")}`,
          data: {
            type: "new_order",
            title: `New order ${orderNumber}`,
            message: `${details.customerName} placed an order for Rs ${quote.total.toFixed(0)}.`,
            orderId: orderNumber,
            orderNumber,
            orderStatus: "PENDING",
            customerName: details.customerName,
            grandTotal: quote.total,
            isRead: false,
            createdAt: SERVER_TIMESTAMP,
            readAt: null,
          },
        },
      ];

      if (quote.coupon?.valid && quote.coupon.id) {
        writes.push(
          {
            kind: "set",
            path: `coupons/${quote.coupon.id}`,
            data: { lastUsedAt: SERVER_TIMESTAMP, updatedAt: SERVER_TIMESTAMP },
            merge: true,
            increments: { usedCount: 1, totalUsed: 1 },
          },
          {
            kind: "set",
            path: `couponUsages/${quote.coupon.code}-${details.phone}-${orderNumber}`,
            data: {
              couponCode: quote.coupon.code,
              customerId: details.phone,
              customerUid,
              orderId: orderNumber,
              usedAt: SERVER_TIMESTAMP,
              discountAmount: quote.discount,
              orderAmount: quote.total,
            },
          }
        );
      }

      await firestore.commit(writes, transaction);
      return { orderNumber, total: quote.total, alreadyPlaced: false };
    } catch (error) {
      await firestore.rollback(transaction);
      const status = (error as Error & { status?: string }).status;
      // ABORTED: another order took the same number at the same time; retry with a fresh read.
      if ((status === "ABORTED" || status === "ALREADY_EXISTS" || status === "FAILED_PRECONDITION") && attempt < 3) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Could not create the order. Please try again.");
}
