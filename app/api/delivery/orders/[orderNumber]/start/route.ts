import { NextResponse } from "next/server";
import { errorResponse, getServerFirestore } from "../../../../../../lib/server/api-helpers";
import { DeliveryAuthError, DeliveryRuleError, requireDeliveryBoy } from "../../../../../../lib/server/delivery";
import { startDelivery } from "../../../../../../lib/server/live-tracking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Rider "Start Delivery": Ready -> Out for Delivery and live location sharing switched on. */
export async function POST(request: Request, context: { params: Promise<{ orderNumber: string }> }) {
  try {
    const { orderNumber } = await context.params;
    const firestore = await getServerFirestore();
    const deliveryBoy = await requireDeliveryBoy(request, firestore);
    const result = await startDelivery({ firestore, deliveryBoy, orderNumber: decodeURIComponent(orderNumber) });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof DeliveryAuthError) {
      return NextResponse.json({ error: error.message, code: "auth" }, { status: 403 });
    }
    if (error instanceof DeliveryRuleError) {
      return NextResponse.json({ error: error.message, code: "rule" }, { status: 409 });
    }
    return errorResponse(error, "delivery/start");
  }
}
