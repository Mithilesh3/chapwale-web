import "server-only";
import { NextResponse } from "next/server";
import { ServerConfigError, ServerNetworkError, getServerFirestore, verifyCustomerIdToken } from "./firestore-admin";
import { OrderInputError } from "./order-pricing";
import { OrderConflictError, PaymentVerificationError } from "./place-order";
import { RazorpayApiError } from "./razorpay";

export class AuthError extends Error {}

/** Verifies the signed-in customer from the `Authorization: Bearer <Firebase ID token>` header. */
export async function requireCustomer(request: Request): Promise<{ uid: string; phoneNumber: string | null }> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const customer = token ? await verifyCustomerIdToken(token) : null;

  if (!customer) {
    throw new AuthError("Please sign in again to place your order.");
  }

  return customer;
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  } catch {
    throw new OrderInputError("Invalid request.");
  }
}

export { getServerFirestore };

/** Maps known errors to safe client responses; everything else is logged and hidden. */
export function errorResponse(error: unknown, context: string): NextResponse {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message, code: "auth" }, { status: 401 });
  }

  if (error instanceof OrderInputError) {
    return NextResponse.json({ error: error.message, code: "invalid" }, { status: 400 });
  }

  if (error instanceof OrderConflictError) {
    return NextResponse.json(
      { error: error.message, code: "conflict", problems: error.quote?.problems ?? [], quote: error.quote },
      { status: 409 }
    );
  }

  if (error instanceof PaymentVerificationError) {
    console.error(`[${context}] payment verification failed:`, error.message);
    return NextResponse.json({ error: error.message, code: "payment" }, { status: 402 });
  }

  if (error instanceof RazorpayApiError) {
    console.error(`[${context}] Razorpay API error ${error.httpStatus}:`, error.message);
    // 401/403: the server's Razorpay keys were rejected (configuration problem, not the customer's).
    return error.httpStatus === 401 || error.httpStatus === 403
      ? NextResponse.json({ error: "Online payment is temporarily unavailable. Please choose Cash on Delivery.", code: "payment_config" }, { status: 503 })
      : NextResponse.json({ error: "Could not reach the payment gateway. Please try again.", code: "payment_gateway" }, { status: 502 });
  }

  if (error instanceof ServerNetworkError) {
    console.error(`[${context}] network error:`, error.message);
    return NextResponse.json(
      {
        error: error.mayHaveApplied
          ? "The connection dropped while saving. Please check My Orders before trying again."
          : "We could not reach our database. Please try again in a moment.",
        code: "network",
      },
      { status: 503 }
    );
  }

  if (error instanceof ServerConfigError) {
    console.error(`[${context}] server configuration error:`, error.message);
    return NextResponse.json({ error: "Ordering is temporarily unavailable. Please try again shortly.", code: "config" }, { status: 503 });
  }

  console.error(`[${context}] unexpected error:`, error);
  return NextResponse.json({ error: "Something went wrong. Please try again.", code: "server" }, { status: 500 });
}
