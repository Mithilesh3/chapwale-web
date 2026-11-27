import "server-only";
import crypto from "node:crypto";
import { normalizeFulfilmentType, normalizeOrderStatus } from "../order-status";
import { planDispatch } from "../order-workflow";
import { readStoredPaymentStatus } from "../payment";
import { SERVER_TIMESTAMP, verifyCustomerIdToken, type ServerFirestore } from "./firestore-admin";

// "Mark Ready & Dispatch" / "Send Out for Delivery" for admins. Runs on the server so the
// rider-assignment and payment checks cannot be skipped from the browser.

export class AdminAuthError extends Error {}
export class DispatchRuleError extends Error {}

export type AdminUser = { uid: string };

/** Same check as the admin panel and Firestore rules: admins/{uid} with role admin and active. */
export async function requireAdmin(request: Request, firestore: ServerFirestore): Promise<AdminUser> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const account = token ? await verifyCustomerIdToken(token) : null;

  if (!account) {
    throw new AdminAuthError("Admin session expired. Please sign in again.");
  }

  const profile = await firestore.getDoc(`admins/${account.uid}`);
  const role = typeof profile?.data.role === "string" ? profile.data.role.trim().toLowerCase() : "";

  if (!profile || role !== "admin" || profile.data.active !== true) {
    throw new AdminAuthError("This account does not have admin access.");
  }

  return { uid: account.uid };
}

export type DispatchResult = {
  alreadyDispatched: boolean;
  recordedSteps: string[];
  riderName: string;
};

/**
 * Moves an accepted/preparing/ready delivery order to "Out for Delivery" in one transaction.
 * Requires an assigned, active delivery partner. History gets one entry per step that really
 * happened ("Ready" when skipped straight from Accepted/Preparing, then "Out for Delivery");
 * no "Preparing" entry is invented. Repeating the call on a dispatched order changes nothing.
 */
export async function dispatchOrder(params: {
  firestore: ServerFirestore;
  admin: AdminUser;
  orderId: string;
}): Promise<DispatchResult> {
  const { firestore, admin, orderId } = params;

  if (!/^[A-Za-z0-9_-]{1,60}$/.test(orderId)) {
    throw new DispatchRuleError("Invalid order id.");
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const transaction = await firestore.beginTransaction();

    try {
      const order = await firestore.getDoc(`orders/${orderId}`, transaction);

      if (!order) {
        throw new DispatchRuleError("Order not found.");
      }

      const data = order.data;
      const riderUid = typeof data.assignedDeliveryBoyUid === "string" ? data.assignedDeliveryBoyUid.trim() : "";
      const plan = planDispatch({
        orderStatus: normalizeOrderStatus(data.orderStatus),
        fulfilment: normalizeFulfilmentType(data.orderType),
        assignedRiderUid: riderUid,
        paymentMethod: data.paymentMethod,
        paymentStatus: readStoredPaymentStatus(data.paymentStatus),
      });

      if (!plan.ok) {
        throw new DispatchRuleError(plan.reason);
      }

      const riderName = typeof data.assignedDeliveryBoyName === "string" ? data.assignedDeliveryBoyName : "";

      if (plan.alreadyDispatched) {
        await firestore.rollback(transaction);
        return { alreadyDispatched: true, recordedSteps: [], riderName };
      }

      const rider = await firestore.getDoc(`deliveryBoys/${riderUid}`, transaction);
      if (!rider || rider.data.role !== "delivery_boy" || rider.data.active !== true) {
        throw new DispatchRuleError("The assigned delivery partner is not active. Assign another delivery partner.");
      }

      const now = new Date();
      const customerUid = typeof data.customerUid === "string" ? data.customerUid : "";
      const displayNumber = typeof data.orderNumber === "string" && data.orderNumber ? data.orderNumber : order.id;

      await firestore.commit(
        [
          {
            kind: "set",
            path: `orders/${order.id}`,
            merge: true,
            mustExist: true,
            data: {
              orderStatus: "Out for Delivery",
              deliveryStatus: "OUT_FOR_DELIVERY",
              deliveryOutForDeliveryAt: SERVER_TIMESTAMP,
              deliveryUpdatedAt: SERVER_TIMESTAMP,
              deliveryUpdatedBy: admin.uid,
              updatedAt: SERVER_TIMESTAMP,
            },
            arrayUnions: {
              statusHistory: plan.steps.map((status) => ({ status, time: now, updatedBy: admin.uid })),
            },
          },
          // One notification for the whole action, so the customer is not sent two at once.
          ...(customerUid
            ? [
                {
                  kind: "set" as const,
                  path: `notifications/${crypto.randomUUID().replace(/-/g, "")}`,
                  data: {
                    customerUid,
                    orderNumber: displayNumber,
                    orderId: order.id,
                    type: "order_status",
                    title: "Rider is on the way",
                    message: `Rider is on the way with order ${displayNumber}.`,
                    status: "Out for Delivery",
                    read: false,
                    deleted: false,
                    createdAt: SERVER_TIMESTAMP,
                  },
                },
              ]
            : []),
        ],
        transaction
      );

      return { alreadyDispatched: false, recordedSteps: plan.steps, riderName };
    } catch (error) {
      await firestore.rollback(transaction);
      const status = (error as Error & { status?: string }).status;
      if ((status === "ABORTED" || status === "FAILED_PRECONDITION") && attempt < 3) {
        continue; // the order changed at the same moment; re-read and re-check
      }
      throw error;
    }
  }

  throw new Error("Could not dispatch the order. Please try again.");
}
