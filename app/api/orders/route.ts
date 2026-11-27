import { NextResponse } from "next/server";
import { errorResponse, getServerFirestore, readJson, requireCustomer } from "../../../lib/server/api-helpers";
import { parseCartLines } from "../../../lib/server/order-pricing";
import { parseCustomerDetails, parseRazorpayProof, placeOrder } from "../../../lib/server/place-order";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Places an order. Prices, availability, coupon and (for online orders) the Razorpay payment
 * are all verified here before anything is written; the browser never writes orders.
 */
export async function POST(request: Request) {
  try {
    const customer = await requireCustomer(request);
    const body = await readJson(request);
    const paymentMethod = body.paymentMethod === "ONLINE" ? "ONLINE" : "COD";

    const result = await placeOrder({
      firestore: await getServerFirestore(),
      customerUid: customer.uid,
      details: parseCustomerDetails(body.customer),
      lines: parseCartLines(body.items),
      couponCode: typeof body.couponCode === "string" ? body.couponCode.slice(0, 40) : "",
      paymentMethod,
      razorpay: paymentMethod === "ONLINE" ? parseRazorpayProof(body.razorpay) : null,
    });

    return NextResponse.json(result, { status: result.alreadyPlaced ? 200 : 201 });
  } catch (error) {
    return errorResponse(error, "orders/place");
  }
}
