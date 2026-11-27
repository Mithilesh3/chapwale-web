import { NextResponse } from "next/server";
import { errorResponse, getServerFirestore, readJson, requireCustomer } from "../../../../lib/server/api-helpers";
import { parseCartLines, quoteOrder } from "../../../../lib/server/order-pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Trusted prices, availability, coupon and totals for the current cart. */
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

    return NextResponse.json({ quote });
  } catch (error) {
    return errorResponse(error, "orders/quote");
  }
}
