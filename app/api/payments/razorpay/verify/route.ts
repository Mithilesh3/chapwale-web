import crypto from "node:crypto";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type VerifyPaymentRequest = {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
};

function getRazorpaySecret(): string {
  const secret = process.env.RAZORPAY_KEY_SECRET;

  if (!secret) {
    throw new Error("RAZORPAY_KEY_SECRET is missing.");
  }

  return secret;
}

function secureEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export async function POST(request: Request) {
  try {
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } =
      (await request.json()) as VerifyPaymentRequest;

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json({ verified: false, error: "Missing payment verification fields." }, { status: 400 });
    }

    if (
      typeof razorpayOrderId !== "string" ||
      typeof razorpayPaymentId !== "string" ||
      typeof razorpaySignature !== "string" ||
      razorpayOrderId.length > 128 ||
      razorpayPaymentId.length > 128 ||
      !/^[a-fA-F0-9]{64}$/.test(razorpaySignature)
    ) {
      return NextResponse.json({ verified: false, error: "Invalid payment verification payload." }, { status: 400 });
    }

    const secret = getRazorpaySecret();
    const payload = `${razorpayOrderId}|${razorpayPaymentId}`;
    const expectedSignature = crypto.createHmac("sha256", secret).update(payload).digest("hex");

    const verified = secureEqual(expectedSignature, razorpaySignature);

    if (!verified) {
      return NextResponse.json({ verified: false, error: "Invalid payment signature." }, { status: 400 });
    }

    return NextResponse.json({ verified: true });
  } catch (error) {
    console.error("Razorpay verify failed", error);
    return NextResponse.json({ verified: false, error: "Unable to verify payment signature." }, { status: 500 });
  }
}
