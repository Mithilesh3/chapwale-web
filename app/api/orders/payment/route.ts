import { NextResponse } from "next/server";
import { errorResponse, getServerFirestore, readJson, requireCustomer } from "../../../../lib/server/api-helpers";
import { OrderInputError, parseCartLines, quoteOrder } from "../../../../lib/server/order-pricing";
import { OrderConflictError } from "../../../../lib/server/place-order";
import { createRazorpayOrder, getRazorpayServerConfig } from "../../../../lib/server/razorpay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Starts an online payment. The amount is the server-priced total, never a value from the
 * browser, and the Razorpay order is tagged with the customer so it cannot be reused by
 * another account.
 */
export async function POST(request: Request) {
  try {
    const customer = await requireCustomer(request);
    const body = await readJson(request);
    const lines = parseCartLines(body.items);
    const phone = typeof body.phone === "string" ? body.phone.replace(/\D/g, "").slice(0, 10) : "";
    const couponCode = typeof body.couponCode === "string" ? body.couponCode.slice(0, 40) : "";

    const quote = await quoteOrder({
      firestore: await getServerFirestore(),
      lines,
      couponCode,
      customerId: phone,
      customerUid: customer.uid,
    });

    if (quote.problems.length > 0 || quote.lines.length === 0) {
      throw new OrderConflictError("Some items in your cart are no longer available.", quote);
    }

    if (couponCode && quote.coupon && !quote.coupon.valid) {
      throw new OrderConflictError(quote.coupon.message, quote);
    }

    if (quote.total <= 0) {
      throw new OrderInputError("Online payment is not available for zero-value orders.");
    }

    const razorpayOrder = await createRazorpayOrder({
      amount: Math.round(quote.total * 100),
      currency: "INR",
      receipt: `cw-${Date.now()}`,
      notes: { customerUid: customer.uid, source: "chaapwale-web" },
    });

    return NextResponse.json({
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId: getRazorpayServerConfig().keyId,
      quote,
    });
  } catch (error) {
    return errorResponse(error, "orders/payment");
  }
}
