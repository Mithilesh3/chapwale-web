export type CheckoutPaymentMethod = "COD" | "ONLINE";
export type StoredPaymentStatus = "PENDING" | "PAID" | "FAILED" | "UNKNOWN";

export function normalizeCheckoutPaymentMethod(value: string): CheckoutPaymentMethod {
  const normalized = value.trim().toUpperCase();

  if (normalized === "ONLINE") {
    return "ONLINE";
  }

  return "COD";
}

const ONLINE_METHOD_ALIASES = new Set(["ONLINE", "UPI", "CARD", "RAZORPAY", "NETBANKING", "WALLET"]);
const COD_METHOD_ALIASES = new Set(["COD", "CASH", "CASH ON DELIVERY"]);

/**
 * Normalizes the stored payment method. Older orders saved values such as "upi"; every
 * gateway payment is reported as ONLINE and every cash payment as COD.
 */
export function readStoredPaymentMethod(value: unknown): string {
  if (typeof value !== "string") {
    return "UNKNOWN";
  }

  const normalized = value.trim().toUpperCase();

  if (ONLINE_METHOD_ALIASES.has(normalized)) {
    return "ONLINE";
  }

  if (COD_METHOD_ALIASES.has(normalized)) {
    return "COD";
  }

  return normalized.length > 0 ? normalized : "UNKNOWN";
}

export function readStoredPaymentStatus(value: unknown): StoredPaymentStatus {
  if (typeof value !== "string") {
    return "UNKNOWN";
  }

  const normalized = value.trim().toUpperCase();

  if (normalized === "PAID" || normalized === "SUCCESS" || normalized === "CAPTURED") {
    return "PAID";
  }

  if (normalized === "PENDING") {
    return "PENDING";
  }

  if (normalized === "FAILED") {
    return "FAILED";
  }

  return "UNKNOWN";
}

export type PaymentDisplay = {
  methodLabel: string;
  statusLabel: string;
  tone: "success" | "warning" | "danger" | "neutral";
};

/**
 * Human-readable payment state. Payment status is independent of order status: a COD order
 * stays "Cash due" until an admin records the cash as collected.
 */
export function describePayment(
  method: string,
  status: StoredPaymentStatus,
  options: { orderCancelled?: boolean } = {}
): PaymentDisplay {
  if (method === "COD") {
    if (status === "PAID") {
      return { methodLabel: "Cash", statusLabel: "Cash collected", tone: "success" };
    }

    // A cancelled COD order owes nothing; never show it as "cash due".
    return options.orderCancelled
      ? { methodLabel: "Cash", statusLabel: "Not charged", tone: "neutral" }
      : { methodLabel: "Cash", statusLabel: "Cash due", tone: "warning" };
  }

  if (method === "ONLINE") {
    if (status === "PAID") {
      return { methodLabel: "Online", statusLabel: "Paid online", tone: "success" };
    }

    if (status === "FAILED") {
      return { methodLabel: "Online", statusLabel: "Payment failed", tone: "danger" };
    }

    return { methodLabel: "Online", statusLabel: "Payment pending", tone: "warning" };
  }

  return { methodLabel: "Unknown", statusLabel: status === "PAID" ? "Paid" : "Not recorded", tone: "neutral" };
}
