import { NextResponse } from "next/server";
import { errorResponse, getServerFirestore, readJson } from "../../../../../../lib/server/api-helpers";
import { DeliveryAuthError, DeliveryRuleError, requireDeliveryBoy, respondToAssignment } from "../../../../../../lib/server/delivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Rider accepts (`{ accept: true }`) or rejects (`{ accept: false, reason }`) an assigned order. */
export async function POST(request: Request, context: { params: Promise<{ orderNumber: string }> }) {
  try {
    const { orderNumber } = await context.params;
    const firestore = await getServerFirestore();
    const deliveryBoy = await requireDeliveryBoy(request, firestore);
    const body = await readJson(request);

    if (typeof body.accept !== "boolean") {
      return NextResponse.json({ error: "Choose accept or reject.", code: "invalid" }, { status: 400 });
    }

    const result = await respondToAssignment({
      firestore,
      deliveryBoy,
      orderNumber: decodeURIComponent(orderNumber),
      accept: body.accept,
      reason: typeof body.reason === "string" ? body.reason : "",
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof DeliveryAuthError) {
      return NextResponse.json({ error: error.message, code: "auth" }, { status: 403 });
    }
    if (error instanceof DeliveryRuleError) {
      return NextResponse.json({ error: error.message, code: "rule" }, { status: 409 });
    }
    return errorResponse(error, "delivery/respond");
  }
}
