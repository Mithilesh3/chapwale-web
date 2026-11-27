import { NextResponse } from "next/server";
import { errorResponse, getServerFirestore, readJson } from "../../../../../lib/server/api-helpers";
import { DeliveryRuleError } from "../../../../../lib/server/delivery";
import { TrackingAccessError, getOrderTracking, setCustomerDropPoint } from "../../../../../lib/server/live-tracking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Live rider location + route for one order. Only the order's customer or an admin may read it. */
export async function GET(request: Request, context: { params: Promise<{ orderNumber: string }> }) {
  try {
    const { orderNumber } = await context.params;
    const firestore = await getServerFirestore();
    const view = await getOrderTracking({ firestore, request, orderNumber: decodeURIComponent(orderNumber) });
    return NextResponse.json(view, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) {
    if (error instanceof TrackingAccessError) {
      return error.message === "not_found"
        ? NextResponse.json({ error: "Order not found.", code: "not_found" }, { status: 404 })
        : NextResponse.json({ error: error.message, code: "auth" }, { status: 401 });
    }
    return errorResponse(error, "orders/tracking");
  }
}

/** The order's customer shares their phone location as the exact drop point. */
export async function POST(request: Request, context: { params: Promise<{ orderNumber: string }> }) {
  try {
    const { orderNumber } = await context.params;
    const firestore = await getServerFirestore();
    const point = await setCustomerDropPoint({ firestore, request, orderNumber: decodeURIComponent(orderNumber), input: await readJson(request) });
    return NextResponse.json({ ok: true, point });
  } catch (error) {
    if (error instanceof TrackingAccessError) {
      return error.message === "not_found"
        ? NextResponse.json({ error: "Order not found.", code: "not_found" }, { status: 404 })
        : NextResponse.json({ error: error.message, code: "auth" }, { status: 401 });
    }
    if (error instanceof DeliveryRuleError) {
      return NextResponse.json({ error: error.message, code: "rule" }, { status: 422 });
    }
    return errorResponse(error, "orders/tracking/drop-point");
  }
}
