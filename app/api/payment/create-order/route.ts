import { NextResponse } from "next/server";
import { createRazorpayOrder } from "../../../../lib/server/razorpay";

export const runtime = "nodejs";

type CreateOrderRequest = {
  amount: number;
  currency?: string;
  receipt?: string;
  notes?: Record<string, string>;
};

function sanitizeNotes(notes: unknown): Record<string, string> {
  if (!notes || typeof notes !== "object") {
    return {};
  }

  const safe: Record<string, string> = {};
  const entries = Object.entries(notes).slice(0, 12);

  for (const [key, value] of entries) {
    if (typeof key !== "string" || typeof value !== "string") {
      continue;
    }

    safe[key.slice(0, 64)] = value.slice(0, 256);
  }

  return safe;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CreateOrderRequest;

    if (!Number.isInteger(body.amount) || body.amount <= 0 || body.amount > 10_00_000_00) {
      return NextResponse.json(
        { error: "Amount must be a positive integer in paise and within allowed limits." },
        { status: 400 }
      );
    }

    if (body.currency && body.currency !== "INR") {
      return NextResponse.json({ error: "Unsupported currency." }, { status: 400 });
    }

    if (body.receipt && (typeof body.receipt !== "string" || body.receipt.length > 64)) {
      return NextResponse.json({ error: "Invalid receipt value." }, { status: 400 });
    }

    const order = await createRazorpayOrder({
      amount: body.amount,
      currency: body.currency ?? "INR",
      receipt: body.receipt,
      notes: sanitizeNotes(body.notes),
    });

    return NextResponse.json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
      status: order.status,
    });
  } catch (error) {
    console.error("Razorpay create-order failed", error);
    return NextResponse.json({ error: "Unable to create Razorpay order." }, { status: 500 });
  }
}
