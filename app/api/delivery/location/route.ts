import { NextResponse } from "next/server";
import { errorResponse, getServerFirestore, readJson } from "../../../../lib/server/api-helpers";
import { DeliveryAuthError, DeliveryRuleError, requireDeliveryBoy } from "../../../../lib/server/delivery";
import { parseLocationInput, recordRiderLocation, riderStoppedSharing } from "../../../../lib/server/live-tracking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GPS fix from the signed-in rider's phone (only while they have an active, tracked delivery). */
export async function POST(request: Request) {
  try {
    const firestore = await getServerFirestore();
    const deliveryBoy = await requireDeliveryBoy(request, firestore);
    const result = await recordRiderLocation({ firestore, deliveryBoy, location: parseLocationInput(await readJson(request)) });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof DeliveryAuthError) {
      return NextResponse.json({ error: error.message, code: "auth" }, { status: 403 });
    }
    if (error instanceof DeliveryRuleError) {
      return NextResponse.json({ error: error.message, code: "location_rejected" }, { status: 422 });
    }
    return errorResponse(error, "delivery/location");
  }
}

/** Rider app stopped sharing (logout / nothing left to deliver): wipe the stored location. */
export async function DELETE(request: Request) {
  try {
    const firestore = await getServerFirestore();
    const deliveryBoy = await requireDeliveryBoy(request, firestore);
    await riderStoppedSharing(firestore, deliveryBoy.uid);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof DeliveryAuthError) {
      return NextResponse.json({ error: error.message, code: "auth" }, { status: 403 });
    }
    return errorResponse(error, "delivery/location/stop");
  }
}
