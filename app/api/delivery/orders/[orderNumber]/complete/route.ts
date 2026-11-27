import { NextResponse } from "next/server";
import { errorResponse, getServerFirestore, readJson } from "../../../../../../lib/server/api-helpers";
import {
  DeliveryAuthError,
  DeliveryRuleError,
  completeDelivery,
  requireDeliveryBoy,
} from "../../../../../../lib/server/delivery";
import { stopRiderTrackingIfIdle } from "../../../../../../lib/server/live-tracking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Completes an assigned delivery. COD: `{ confirmCashCollected: true }` records the cash and
 * marks the order delivered in one transaction. Online orders must already be paid.
 */
export async function POST(request: Request, context: { params: Promise<{ orderNumber: string }> }) {
  try {
    const { orderNumber } = await context.params;
    const firestore = await getServerFirestore();
    const deliveryBoy = await requireDeliveryBoy(request, firestore);
    const body = await readJson(request);

    const result = await completeDelivery({
      firestore,
      deliveryBoy,
      orderNumber: decodeURIComponent(orderNumber),
      confirmCashCollected: body.confirmCashCollected === true,
    });

    // Delivered: stop live location sharing unless the rider still has another order on the way.
    await stopRiderTrackingIfIdle(firestore, deliveryBoy.uid).catch((stopError) =>
      console.error("[delivery/complete] could not clear rider location:", stopError)
    );

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof DeliveryAuthError) {
      return NextResponse.json({ error: error.message, code: "auth" }, { status: 403 });
    }
    if (error instanceof DeliveryRuleError) {
      return NextResponse.json({ error: error.message, code: "rule" }, { status: 409 });
    }
    return errorResponse(error, "delivery/complete");
  }
}
