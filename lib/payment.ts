export type CheckoutPaymentMethod = "COD" | "ONLINE";

export function normalizeCheckoutPaymentMethod(value: string): CheckoutPaymentMethod {
  const normalized = value.trim().toUpperCase();

  if (normalized === "ONLINE") {
    return "ONLINE";
  }

  return "COD";
}

export function readStoredPaymentMethod(value: unknown): string {
  if (typeof value !== "string") {
    return "UNKNOWN";
  }

  const normalized = value.trim().toUpperCase();
  return normalized.length > 0 ? normalized : "UNKNOWN";
}
