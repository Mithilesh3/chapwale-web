import { NextResponse } from "next/server";
import { errorResponse, getServerFirestore } from "../../../../../../lib/server/api-helpers";
import { AdminAuthError, DispatchRuleError, dispatchOrder, requireAdmin } from "../../../../../../lib/server/admin-dispatch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** "Mark Ready & Dispatch" / "Send Out for Delivery". Requires an assigned, active rider. */
export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;
    const firestore = await getServerFirestore();
    const admin = await requireAdmin(request, firestore);
    const result = await dispatchOrder({ firestore, admin, orderId: decodeURIComponent(orderId) });

    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message, code: "auth" }, { status: 403 });
    }
    if (error instanceof DispatchRuleError) {
      return NextResponse.json({ error: error.message, code: "rule" }, { status: 409 });
    }
    return errorResponse(error, "admin/dispatch");
  }
}
