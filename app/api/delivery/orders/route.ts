import { NextResponse } from "next/server";
import { errorResponse, getServerFirestore } from "../../../../lib/server/api-helpers";
import { DeliveryAuthError, listAssignedOrders, requireDeliveryBoy } from "../../../../lib/server/delivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The signed-in delivery boy's assigned orders (active + recently completed). */
export async function GET(request: Request) {
  try {
    const firestore = await getServerFirestore();
    const deliveryBoy = await requireDeliveryBoy(request, firestore);
    const orders = await listAssignedOrders(firestore, deliveryBoy.uid);

    return NextResponse.json(
      { deliveryBoy: { name: deliveryBoy.name, phone: deliveryBoy.phone }, ...orders },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof DeliveryAuthError) {
      return NextResponse.json({ error: error.message, code: "auth" }, { status: 403 });
    }
    return errorResponse(error, "delivery/orders");
  }
}
