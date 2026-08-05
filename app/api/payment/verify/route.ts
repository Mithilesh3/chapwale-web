import { NextResponse } from "next/server";
import { verifyRazorpaySignature } from "../../../../lib/server/razorpay";

export const runtime = "nodejs";

type VerifyPaymentRequest = {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
};

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as VerifyPaymentRequest;

    if (!payload.razorpayOrderId || !payload.razorpayPaymentId || !payload.razorpaySignature) {
      return NextResponse.json({ verified: false, error: "Missing payment verification fields." }, { status: 400 });
    }

    if (
      typeof payload.razorpayOrderId !== "string" ||
      typeof payload.razorpayPaymentId !== "string" ||
      typeof payload.razorpaySignature !== "string" ||
      payload.razorpayOrderId.length > 128 ||
      payload.razorpayPaymentId.length > 128 ||
      !/^[a-fA-F0-9]{64}$/.test(payload.razorpaySignature)
    ) {
      return NextResponse.json({ verified: false, error: "Invalid payment verification payload." }, { status: 400 });
    }

    const verified = verifyRazorpaySignature(payload);

    if (!verified) {
      return NextResponse.json({ verified: false, error: "Invalid payment signature." }, { status: 400 });
    }

    return NextResponse.json({ verified: true });
  } catch (error) {
    console.error("Razorpay verify failed", error);
    return NextResponse.json({ verified: false, error: "Unable to verify payment signature." }, { status: 500 });
  }
}
