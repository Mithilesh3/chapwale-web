import type { User } from "firebase/auth";

/** Calls the server dispatch action (rider + payment checks happen there). */
export async function requestDispatch(user: User | null, orderId: string): Promise<{ alreadyDispatched: boolean }> {
  if (!user) {
    throw new Error("Admin session is invalid. Please sign in again.");
  }

  const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/dispatch`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    cache: "no-store",
  });

  const body = (await response.json().catch(() => ({}))) as { error?: string; alreadyDispatched?: boolean };

  if (!response.ok) {
    throw new Error(body.error || "Unable to dispatch this order. Please try again.");
  }

  return { alreadyDispatched: body.alreadyDispatched === true };
}
