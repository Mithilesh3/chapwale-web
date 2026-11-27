"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, Banknote, Bike, CheckCircle2, Clock3, Phone, ShoppingBag, UserX } from "lucide-react";
import { useAdminAuth } from "../../hooks/use-admin-auth";
import { useAdminOrderDetails } from "../../hooks/use-admin-order-details";
import { useDeliveryBoys } from "../../hooks/use-delivery-boys";
import { getNextActions } from "../../lib/admin/order-details";
import { formatOrderCurrency, formatOrderDateTime } from "../../lib/admin/orders";
import { adminActionLabel, adminStatusLabel, isActiveOrderStatus, type OrderStatus } from "../../lib/order-status";
import { planDispatch, riderAssignmentState, type RiderAssignmentState } from "../../lib/order-workflow";
import { readStoredPaymentMethod } from "../../lib/payment";
import StatusBadge, { PaymentBadge } from "./StatusBadge";
import ConfirmDialog from "./ConfirmDialog";
import LiveTrackingPanel from "../orders/LiveTrackingPanel";

type OrderDetailsManagementProps = {
  orderId: string;
};

type PendingConfirmation = "reject" | "cancel" | "cash" | null;

function Card({ title, children, className = "", id, action }: { title?: string; children: React.ReactNode; className?: string; id?: string; action?: React.ReactNode }) {
  return (
    <section id={id} className={`min-w-0 rounded-2xl border border-white/10 bg-[#141414] p-4 sm:p-5 ${className}`}>
      {title ? (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white/50">{title}</h3>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-white/85">{children}</dd>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-[#141414]" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="h-72 animate-pulse rounded-2xl border border-white/10 bg-[#141414]" />
        <div className="h-72 animate-pulse rounded-2xl border border-white/10 bg-[#141414]" />
      </div>
    </div>
  );
}

const RIDER_STATE: Record<RiderAssignmentState, { label: string; tone: string }> = {
  unassigned: { label: "No delivery partner", tone: "border-amber-400/40 bg-amber-500/10 text-amber-100" },
  awaiting: { label: "Waiting for rider to accept", tone: "border-sky-400/40 bg-sky-500/10 text-sky-100" },
  accepted: { label: "Accepted by rider", tone: "border-emerald-400/40 bg-emerald-500/10 text-emerald-100" },
  rejected: { label: "Rejected by rider", tone: "border-red-400/40 bg-red-500/10 text-red-100" },
  out: { label: "Out for delivery", tone: "border-[#FF6B00]/50 bg-[#FF6B00]/10 text-orange-100" },
  delivered: { label: "Delivered", tone: "border-emerald-400/40 bg-emerald-500/10 text-emerald-100" },
};

function stepHint(status: OrderStatus, isPickup: boolean, rider: RiderAssignmentState, riderName: string): string {
  if (status === "Pending") {
    return "New order. Accept it to send it to the kitchen, or reject it if you cannot fulfil it.";
  }
  if (status === "Delivered") {
    return isPickup ? "Picked up by the customer. This order is complete." : "Delivered. This order is complete.";
  }
  if (status === "Cancelled") {
    return "This order is closed and no further action is needed.";
  }
  if (status === "Unknown") {
    return "This order has an unrecognised status. Check it in Firestore before changing it.";
  }
  if (isPickup) {
    return status === "Ready" ? "Packed. Mark it picked up when the customer collects it." : "Mark it ready when it is packed. \"Start Preparing\" is optional.";
  }
  if (status === "Out for Delivery") {
    return `${riderName || "The rider"} is on the way. The rider marks it delivered (and confirms cash for COD).`;
  }
  switch (rider) {
    case "unassigned":
      return "Assign a delivery partner. Kitchen updates below are optional.";
    case "rejected":
      return "The rider rejected this order. Assign another delivery partner.";
    case "awaiting":
      return `Waiting for ${riderName || "the rider"} to accept. You will see it here as soon as they do.`;
    default:
      return `${riderName || "The rider"} accepted. They tap "Picked Up" when they collect the order, which starts live tracking.`;
  }
}

export default function OrderDetailsManagement({ orderId }: OrderDetailsManagementProps) {
  const { user } = useAdminAuth();
  const { order, loading, error, isConfigured, updating, updateStatus, collectCash, assignDelivery, dispatch } = useAdminOrderDetails(orderId);
  const { deliveryBoys } = useDeliveryBoys();
  const [selectedRider, setSelectedRider] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<PendingConfirmation>(null);
  const getAdminToken = useMemo(() => (user ? () => user.getIdToken() : null), [user]);

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">Orders requires NEXT_PUBLIC_FIREBASE_* environment variables.</p>
      </section>
    );
  }

  if (loading) {
    return <Skeleton />;
  }

  if (error || !order) {
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Unable to load order</h2>
        <p className="mt-2 text-sm text-red-100/80">{error ?? "Order not found."}</p>
        <Link href="/admin/orders" className="mt-4 inline-flex rounded-lg border border-red-300/50 px-3 py-2 text-sm font-semibold text-red-100">
          Back To Orders
        </Link>
      </section>
    );
  }

  const isPickup = order.fulfilment === "pickup";
  const isActive = isActiveOrderStatus(order.orderStatus);
  const riderState = riderAssignmentState({ orderStatus: order.orderStatus, assignedRiderUid: order.assignedDeliveryBoy?.uid, deliveryStatus: order.deliveryStatus });
  const riderName = order.assignedDeliveryBoy?.name ?? "";
  const [nextStatus = null, ...optionalSteps] = getNextActions(order.orderStatus, order.fulfilment);

  // Delivery orders before pick-up: the rider drives the hand-off (Accept -> Picked Up ->
  // Delivered). The admin only has optional kitchen updates here.
  const riderStage = !isPickup && ["Accepted", "Preparing", "Ready"].includes(order.orderStatus);
  const primaryStatus = riderStage ? null : nextStatus;
  const kitchenSteps = riderStage
    ? [nextStatus, ...optionalSteps].filter((step): step is OrderStatus => step === "Preparing" || step === "Ready").sort((a, b) => Number(a !== "Preparing") - Number(b !== "Preparing"))
    : optionalSteps;
  const dispatchPlan = planDispatch({
    orderStatus: order.orderStatus,
    fulfilment: order.fulfilment,
    assignedRiderUid: order.assignedDeliveryBoy?.uid,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
  });

  const canCancel = isActive;
  const isRejectable = order.orderStatus === "Pending";
  const paymentMethod = readStoredPaymentMethod(order.paymentMethod);
  const isCod = paymentMethod === "COD";
  const isOnline = paymentMethod === "ONLINE";
  const cashDue = isCod && order.paymentStatus !== "PAID" && order.orderStatus !== "Cancelled";
  const onlineUnverified = isOnline && order.paymentStatus !== "PAID";
  const blockDelivered = primaryStatus === "Delivered" && onlineUnverified;
  const itemCount = order.items.reduce((total, item) => total + item.quantity, 0);
  const itemsTotal = order.items.reduce((total, item) => total + item.price * item.quantity, 0);
  const canAssign = !isPickup && isActive && order.orderStatus !== "Pending";

  const run = async (action: () => Promise<void>) => {
    try {
      setActionError(null);
      await action();
      setConfirmation(null);
    } catch (nextError) {
      setActionError(nextError instanceof Error && nextError.message ? nextError.message : "Unable to update this order.");
      setConfirmation(null);
    }
  };

  const nextStepCard = (
    <Card title="Next step">
      <p className="text-sm leading-relaxed text-white/75">{stepHint(order.orderStatus, isPickup, riderState, riderName)}</p>
      {order.orderStatus === "Cancelled" && order.cancellationReason ? <p className="mt-2 text-sm text-red-100/90">Reason: {order.cancellationReason}</p> : null}

      {primaryStatus || canCancel ? (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          {primaryStatus ? (
            <button
              type="button"
              disabled={updating || blockDelivered}
              onClick={() => void run(() => updateStatus(primaryStatus, user?.uid ?? ""))}
              className="inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-6 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.25)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-[200px]"
            >
              {updating ? "Updating…" : adminActionLabel(primaryStatus, order.fulfilment)}
            </button>
          ) : null}
          {canCancel ? (
            <button
              type="button"
              disabled={updating}
              onClick={() => setConfirmation(isRejectable ? "reject" : "cancel")}
              className="inline-flex h-12 items-center justify-center rounded-xl border border-red-400/45 px-5 text-sm font-semibold text-red-100 transition hover:bg-red-500/15 disabled:opacity-50 sm:ml-auto"
            >
              {isRejectable ? "Reject Order" : "Cancel Order"}
            </button>
          ) : null}
        </div>
      ) : null}

      {kitchenSteps.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
          <span className="text-xs text-white/50">Optional kitchen update:</span>
          {kitchenSteps.map((step) => (
            <button
              key={step}
              type="button"
              disabled={updating}
              onClick={() => void run(() => updateStatus(step, user?.uid ?? ""))}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white/85 transition hover:border-[#FF6B00] disabled:opacity-50"
            >
              {adminActionLabel(step, order.fulfilment)}
            </button>
          ))}
        </div>
      ) : null}

      {riderStage && riderState === "accepted" && dispatchPlan.ok ? (
        <button
          type="button"
          disabled={updating}
          onClick={() => void run(() => dispatch(user))}
          className="mt-3 text-xs font-semibold text-white/55 underline underline-offset-2 hover:text-white disabled:opacity-50"
        >
          Rider has no phone? Send out for delivery from here
        </button>
      ) : null}

      {blockDelivered ? (
        <p className="mt-3 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
          This online order has no verified payment, so it cannot be marked as {isPickup ? "picked up" : "delivered"}.
        </p>
      ) : null}

      {actionError ? (
        <p className="mt-3 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-100" role="alert">
          {actionError}
        </p>
      ) : null}
    </Card>
  );

  const deliveryCard = !isPickup ? (
    <Card
      title="Delivery partner"
      id="delivery-card"
      className="scroll-mt-24"
      action={<span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${RIDER_STATE[riderState].tone}`}>{RIDER_STATE[riderState].label}</span>}
    >
      {order.assignedDeliveryBoy ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FF6B00]/15 text-[#FFB07A]">
              <Bike className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{order.assignedDeliveryBoy.name}</p>
              <p className="text-xs text-white/55">{order.assignedDeliveryBoy.phone || "No phone on file"}</p>
            </div>
          </div>
          {order.assignedDeliveryBoy.phone ? (
            <a
              href={`tel:${order.assignedDeliveryBoy.phone}`}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold text-white hover:border-[#FF6B00]"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              Call
            </a>
          ) : null}
        </div>
      ) : riderState === "rejected" && order.deliveryRejection ? (
        <p className="flex gap-2 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">
          <UserX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {order.deliveryRejection.riderName} rejected this order{order.deliveryRejection.at ? ` at ${formatOrderDateTime(order.deliveryRejection.at)}` : ""}
            {order.deliveryRejection.reason ? `: “${order.deliveryRejection.reason}”` : "."} Assign another partner.
          </span>
        </p>
      ) : (
        <p className="text-sm text-white/60">{order.orderStatus === "Pending" ? "Accept the order first, then assign a delivery partner." : "No delivery partner assigned yet."}</p>
      )}

      {order.deliveryAcceptedAt || order.deliveredAt || order.deliveredByName ? (
        <dl className="mt-3 grid grid-cols-2 gap-3">
          {order.deliveryAcceptedAt ? (
            <Field label="Accepted at">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                {formatOrderDateTime(order.deliveryAcceptedAt)}
              </span>
            </Field>
          ) : null}
          {order.deliveredByName ? <Field label="Delivered by">{order.deliveredByName}</Field> : null}
          {order.deliveredAt ? (
            <Field label="Delivered at">
              <span className="inline-flex items-center gap-1">
                <Clock3 className="h-3.5 w-3.5 text-white/50" aria-hidden="true" />
                {formatOrderDateTime(order.deliveredAt)}
              </span>
            </Field>
          ) : null}
        </dl>
      ) : null}

      {canAssign ? (
        <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={selectedRider}
              onChange={(event) => setSelectedRider(event.target.value)}
              aria-label="Delivery partner"
              className="h-11 w-full min-w-0 rounded-xl border border-white/15 bg-[#0f0f0f] px-3 text-sm text-white outline-none focus:border-[#FF6B00] sm:w-auto sm:flex-1"
            >
              <option value="">{deliveryBoys.length === 0 ? "No active delivery partners" : order.assignedDeliveryBoy ? "Choose another partner" : "Choose delivery partner"}</option>
              {deliveryBoys
                .filter((rider) => rider.uid !== order.assignedDeliveryBoy?.uid)
                .map((rider) => (
                  <option key={rider.uid} value={rider.uid}>
                    {rider.name}
                    {rider.phone ? ` · ${rider.phone}` : ""}
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={updating || !selectedRider}
              onClick={() => {
                const rider = deliveryBoys.find((entry) => entry.uid === selectedRider) ?? null;
                void run(async () => {
                  await assignDelivery(rider, user?.uid ?? "");
                  setSelectedRider("");
                });
              }}
              className="h-11 shrink-0 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {order.assignedDeliveryBoy ? "Reassign" : "Assign"}
            </button>
          </div>
          {order.assignedDeliveryBoy && order.orderStatus !== "Out for Delivery" ? (
            <button
              type="button"
              disabled={updating}
              onClick={() => void run(() => assignDelivery(null, user?.uid ?? ""))}
              className="text-xs font-semibold text-red-200 hover:text-red-100 disabled:opacity-50"
            >
              Remove delivery partner
            </button>
          ) : null}
        </div>
      ) : null}

      {order.orderStatus === "Out for Delivery" ? (
        <div className="mt-4">
          <LiveTrackingPanel orderId={order.id} getToken={getAdminToken} buttonLabel="Show rider on map" />
        </div>
      ) : null}
    </Card>
  ) : null;

  const customerCard = (
    <Card title="Customer">
      <dl className="space-y-3">
        <Field label="Name">{order.customerName || "-"}</Field>
        <Field label="Phone">
          {order.phone ? (
            <a href={`tel:${order.phone}`} className="inline-flex items-center gap-1.5 font-semibold text-[#FFB07A] hover:text-[#FF6B00]">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              {order.phone}
            </a>
          ) : (
            "-"
          )}
        </Field>
        <Field label={isPickup ? "Order type" : "Delivery address"}>{isPickup ? "Customer will collect from the restaurant" : order.deliveryAddress || "-"}</Field>
        {!isPickup && order.landmark ? <Field label="Landmark">{order.landmark}</Field> : null}
        {order.deliveryInstructions ? <Field label="Instructions">{order.deliveryInstructions}</Field> : null}
      </dl>
    </Card>
  );

  const paymentCard = (
    <Card title="Payment">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PaymentBadge method={order.paymentMethod} status={order.paymentStatus} orderCancelled={order.orderStatus === "Cancelled"} />
        <span className="text-lg font-bold text-white">{formatOrderCurrency(order.grandTotal)}</span>
      </div>
      <dl className="mt-3 space-y-3">
        <Field label="Method">{isCod ? `Cash on ${isPickup ? "pickup" : "delivery"}` : isOnline ? "Online (Razorpay)" : order.paymentMethod}</Field>
        {!isPickup && isActive ? (
          <Field label="Rider collects">{cashDue ? <span className="font-semibold text-amber-100">{formatOrderCurrency(order.grandTotal)} in cash</span> : "Nothing (already paid)"}</Field>
        ) : null}
        {order.transactionId ? <Field label="Transaction ID">{order.transactionId}</Field> : null}
        {order.paidAt ? <Field label={isCod ? "Cash collected at" : "Paid at"}>{formatOrderDateTime(order.paymentCollectedAt ?? order.paidAt)}</Field> : null}
        {isCod && order.paymentCollectedByName ? <Field label="Cash collected by">{order.paymentCollectedByName}</Field> : null}
      </dl>

      {cashDue ? (
        <button
          type="button"
          disabled={updating}
          onClick={() => setConfirmation("cash")}
          className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 text-sm font-semibold text-emerald-50 transition hover:bg-emerald-500/25 disabled:opacity-50"
        >
          <Banknote className="h-4 w-4" aria-hidden="true" />
          Mark cash collected ({formatOrderCurrency(order.grandTotal)})
        </button>
      ) : null}

      {onlineUnverified && order.orderStatus !== "Cancelled" ? (
        <p className="mt-3 text-xs text-amber-100/90">Online payment is not verified. Payment status for online orders is never changed from the admin panel.</p>
      ) : null}
    </Card>
  );

  const itemsCard = (
    <Card title={`Items (${itemCount})`}>
      {order.items.length === 0 ? (
        <p className="text-sm text-white/70">No items found for this order.</p>
      ) : (
        <ul className="divide-y divide-white/10">
          {order.items.map((item) => (
            <li key={`${order.id}-${item.id}`} className="flex items-start justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0 text-white">
                <span className="mr-2 inline-flex min-w-7 justify-center rounded-md bg-white/10 px-1.5 text-xs font-bold">{item.quantity}×</span>
                {item.name}
                {item.variantLabel && item.variantLabel !== "Single" ? <span className="text-white/55"> ({item.variantLabel})</span> : null}
              </span>
              <span className="shrink-0 tabular-nums text-white/85">{formatOrderCurrency(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-3 space-y-1 border-t border-white/10 pt-3 text-sm text-white/70">
        <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatOrderCurrency(order.subtotal || itemsTotal)}</dd></div>
        {order.discount > 0 ? <div className="flex justify-between"><dt>Discount</dt><dd className="tabular-nums">− {formatOrderCurrency(order.discount)}</dd></div> : null}
        <div className="flex justify-between"><dt>GST</dt><dd className="tabular-nums">{formatOrderCurrency(order.gst)}</dd></div>
        <div className="flex justify-between"><dt>Delivery</dt><dd className="tabular-nums">{order.deliveryCharge > 0 ? formatOrderCurrency(order.deliveryCharge) : "Free"}</dd></div>
        <div className="flex justify-between pt-1 text-base font-semibold text-white"><dt>Total</dt><dd className="tabular-nums">{formatOrderCurrency(order.grandTotal)}</dd></div>
      </dl>
    </Card>
  );

  const historyCard =
    order.statusHistory.length > 0 ? (
      <Card title="Status history">
        <ol className="space-y-2 text-sm">
          {order.statusHistory.map((entry, index) => (
            <li key={`${entry.status}-${entry.time?.getTime() ?? index}`} className="flex items-center justify-between gap-3">
              <span className="text-white/85">{adminStatusLabel(entry.status, order.fulfilment)}</span>
              <span className="text-xs tabular-nums text-white/50">{formatOrderDateTime(entry.time)}</span>
            </li>
          ))}
        </ol>
      </Card>
    ) : null;

  return (
    <section className="mx-auto w-full max-w-6xl space-y-4">
      <header className="rounded-2xl border border-white/10 bg-[#141414] p-4 sm:p-5">
        <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/60 transition hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All orders
        </Link>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{order.orderNumber}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge type="order" status={order.orderStatus} fulfilment={order.fulfilment} rejected={order.cancellationType === "rejected"} />
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white/80">
                {isPickup ? <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" /> : <Bike className="h-3.5 w-3.5" aria-hidden="true" />}
                {isPickup ? "Pickup" : "Delivery"}
              </span>
              <PaymentBadge method={order.paymentMethod} status={order.paymentStatus} orderCancelled={order.orderStatus === "Cancelled"} />
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-2xl font-bold tabular-nums text-white sm:text-3xl">{formatOrderCurrency(order.grandTotal)}</p>
            <p className="text-xs text-white/55">
              {itemCount} item{itemCount === 1 ? "" : "s"} · Placed {formatOrderDateTime(order.createdAt)}
            </p>
          </div>
        </div>
      </header>

      {/* Phone: one column in priority order. Desktop: actions + delivery and items + history on
          the left, customer + payment pinned on the right. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] lg:grid-rows-[auto_1fr] lg:[grid-template-areas:'actions_side'_'main_side']">
        <div className="min-w-0 space-y-4 lg:[grid-area:actions]">
          {nextStepCard}
          {deliveryCard}
        </div>
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start lg:[grid-area:side]">
          {customerCard}
          {paymentCard}
        </aside>
        <div className="min-w-0 space-y-4 lg:[grid-area:main]">
          {itemsCard}
          {historyCard}
        </div>
      </div>

      <ConfirmDialog
        key={confirmation ?? "closed"}
        open={confirmation !== null}
        busy={updating}
        tone={confirmation === "cash" ? "primary" : "danger"}
        title={
          confirmation === "reject"
            ? `Reject order ${order.orderNumber}?`
            : confirmation === "cancel"
              ? `Cancel order ${order.orderNumber}?`
              : `Record cash for ${order.orderNumber}?`
        }
        message={
          confirmation === "cash"
            ? `Confirm that ${formatOrderCurrency(order.grandTotal)} in cash has been received. This marks the payment as collected.`
            : `The customer will be notified${isOnline && order.paymentStatus === "PAID" ? " and has paid online, so arrange a refund" : ""}. This cannot be undone.`
        }
        confirmLabel={confirmation === "reject" ? "Reject Order" : confirmation === "cancel" ? "Cancel Order" : "Cash Collected"}
        reasonLabel={confirmation === "reject" || confirmation === "cancel" ? "Reason for the customer" : undefined}
        onCancel={() => setConfirmation(null)}
        onConfirm={(reason) => {
          if (confirmation === "cash") {
            void run(() => collectCash(user?.uid ?? ""));
            return;
          }

          void run(() => updateStatus("Cancelled", user?.uid ?? "", { cancellationReason: reason }));
        }}
      />
    </section>
  );
}
