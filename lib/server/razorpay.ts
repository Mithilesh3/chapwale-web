import "server-only";
import crypto from "node:crypto";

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

  const response = await fetch("https://api.razorpay.com/v1/orders", {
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
  });

  const data = (await response.json()) as
    | RazorpayOrderResponse
    | {
        error?: {
          description?: string;
        };
      };

  if (!response.ok || !("id" in data)) {
    const message = "error" in data ? data.error?.description : undefined;
    throw new Error(message ?? "Unable to create Razorpay order.");
  }

  return data;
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
