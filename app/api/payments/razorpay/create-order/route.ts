import { NextResponse } from "next/server";

export const runtime = "nodejs";

type CreateOrderRequest = {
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

function getRazorpayServerConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID ?? process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Razorpay environment variables are missing.");
  }

  return { keyId, keySecret };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CreateOrderRequest;
    const { amount, currency = "INR", receipt, notes } = body;

    if (!Number.isInteger(amount) || amount <= 0 || amount > 10_00_000_00) {
      return NextResponse.json(
        { error: "Amount must be a positive integer in paise and within allowed limits." },
        { status: 400 }
      );
    }

    if (currency !== "INR") {
      return NextResponse.json({ error: "Unsupported currency." }, { status: 400 });
    }

    if (receipt && (typeof receipt !== "string" || receipt.length > 64)) {
      return NextResponse.json({ error: "Invalid receipt value." }, { status: 400 });
    }

    const safeNotes: Record<string, string> = {};
    if (notes && typeof notes === "object") {
      const entries = Object.entries(notes).slice(0, 12);
      for (const [key, value] of entries) {
        if (typeof key === "string" && typeof value === "string") {
          safeNotes[key.slice(0, 64)] = value.slice(0, 256);
        }
      }
    }

    const { keyId, keySecret } = getRazorpayServerConfig();

    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount,
        currency,
        receipt: receipt ?? `cw-${Date.now()}`,
        notes: safeNotes,
      }),
      cache: "no-store",
    });

    const data = (await response.json()) as RazorpayOrderResponse & { error?: { description?: string } };

    if (!response.ok || !data.id) {
      return NextResponse.json(
        { error: data.error?.description ?? "Unable to create Razorpay order." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      id: data.id,
      amount: data.amount,
      currency: data.currency,
      receipt: data.receipt,
      status: data.status,
    });
  } catch (error) {
    console.error("Razorpay create-order failed", error);
    return NextResponse.json({ error: "Unable to create Razorpay order." }, { status: 500 });
  }
}
