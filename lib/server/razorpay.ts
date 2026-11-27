import "server-only";
import crypto from "node:crypto";
import { fetchWithRetry } from "./firestore-admin";

type CreateRazorpayOrderInput = {
  amount: number;
  currency?: string;
  receipt?: string;
  notes?: Record<string, string>;
};

type RazorpayOrderResponse = {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
};

export function getRazorpayServerConfig() {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Razorpay environment variables are missing.");
  }

  return { keyId, keySecret };
}

export async function createRazorpayOrder(input: CreateRazorpayOrderInput): Promise<RazorpayOrderResponse> {
  const { keyId, keySecret } = getRazorpayServerConfig();

  const response = await fetchWithRetry("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amount,
      currency: input.currency ?? "INR",
      receipt: input.receipt ?? `cw-${Date.now()}`,
      notes: input.notes ?? {},
    }),
    cache: "no-store",
  }, { retry: false });

  const data = (await response.json()) as
    | RazorpayOrderResponse
    | {
        error?: {
          description?: string;
        };
      };

  if (!response.ok || !("id" in data)) {
    const message = "error" in data ? data.error?.description : undefined;
    throw new RazorpayApiError(message ?? "Unable to create Razorpay order.", response.status);
  }

  return data;
}

/** A Razorpay API error with its HTTP status (4xx: Razorpay rejected the id/request). */
export class RazorpayApiError extends Error {
  constructor(
    message: string,
    readonly httpStatus: number
  ) {
    super(message);
  }
}

async function razorpayGet<T>(path: string): Promise<T> {
  const { keyId, keySecret } = getRazorpayServerConfig();
  const response = await fetchWithRetry(`https://api.razorpay.com/v1/${path}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` },
    cache: "no-store",
  }, { retry: true });
  const data = (await response.json()) as T & { error?: { description?: string } };

  if (!response.ok) {
    throw new RazorpayApiError(data.error?.description ?? "Unable to reach Razorpay.", response.status);
  }

  return data;
}

export type RazorpayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
};

export type RazorpayOrderDetails = {
  id: string;
  amount: number;
  amount_paid: number;
  currency: string;
  status: "created" | "attempted" | "paid";
  notes: Record<string, string> | unknown[];
};

/** Payment details straight from Razorpay (never trust amounts sent by the browser). */
export function fetchRazorpayPayment(paymentId: string): Promise<RazorpayPayment> {
  return razorpayGet<RazorpayPayment>(`payments/${encodeURIComponent(paymentId)}`);
}

export function fetchRazorpayOrder(orderId: string): Promise<RazorpayOrderDetails> {
  return razorpayGet<RazorpayOrderDetails>(`orders/${encodeURIComponent(orderId)}`);
}

export function verifyRazorpaySignature(payload: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const { keySecret } = getRazorpayServerConfig();

  const signedPayload = `${payload.razorpayOrderId}|${payload.razorpayPaymentId}`;
  const expectedSignature = crypto.createHmac("sha256", keySecret).update(signedPayload).digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature);
  const receivedBuffer = Buffer.from(payload.razorpaySignature);

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}
