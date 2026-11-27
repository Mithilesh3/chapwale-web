"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { type User } from "firebase/auth";
import { Check, CheckCircle2, LocateFixed, LogOut, MapPin, Navigation, Phone, RefreshCw, X } from "lucide-react";
import { observeDeliveryBoy, signInDeliveryBoy, signOutDeliveryBoy, watchAssignedOrders } from "../../lib/delivery-auth";
import { useIsClient } from "../../hooks/use-is-client";
import { requestLocationPermission, useRiderLocationSharing } from "../../hooks/use-rider-location";
import ConfirmDialog from "../admin/ConfirmDialog";

type DeliveryOrder = {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  landmark: string;
  deliveryInstructions: string;
  destination: { latitude: number; longitude: number } | null;
  items: Array<{ name: string; variantLabel: string; quantity: number }>;
  grandTotal: number;
  paymentMethod: "COD" | "ONLINE" | "UNKNOWN";
  paymentStatus: "PAID" | "PENDING" | "FAILED" | "UNKNOWN";
  orderStatus: string;
  deliveryStatus: string;
  assignment: "unassigned" | "awaiting" | "accepted" | "rejected" | "out" | "delivered";
  isCompleted: boolean;
  canStart: boolean;
  canComplete: boolean;
  trackingActive: boolean;
  createdAt: string | null;
  deliveredAt: string | null;
};

const LiveMap = dynamic(() => import("../maps/live-map"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-white/5" />,
});

/** A server-confirmed update older than this means the customer is not seeing live movement. */
const HEALTHY_WITHIN_MS = 45_000;

type OrdersResponse = { deliveryBoy: { name: string; phone: string }; active: DeliveryOrder[]; completed: DeliveryOrder[] };
type Pending = { kind: "deliver" | "reject"; order: DeliveryOrder } | null;

const POLL_MS = 15_000;

const rupees = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);

const time = (value: string | null) =>
  value ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "";

async function callApi<T>(user: User, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}`, ...(init.headers ?? {}) },
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string; code?: string };

  if (!response.ok) {
    const error = new Error(data.error ?? "Something went wrong. Please try again.") as Error & { code?: string };
    error.code = data.code;
    throw error;
  }

  return data;
}

/** Google Maps directions to the drop point (exact pin when known, else the address text). */
function navigationUrl(order: DeliveryOrder): string {
  const destination = order.destination
    ? `${order.destination.latitude},${order.destination.longitude}`
    : [order.deliveryAddress, order.landmark].filter(Boolean).join(", ");
  return `https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&destination=${encodeURIComponent(destination)}`;
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="mx-auto mt-10 w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-[#141414] p-6"
      onSubmit={async (event) => {
        event.preventDefault();
        try {
          setBusy(true);
          setError(null);
          await signInDeliveryBoy(email, password);
        } catch (signInError) {
          setError(signInError instanceof Error ? signInError.message : "Could not sign in.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <h1 className="text-2xl font-bold text-white">Delivery Login</h1>
        <p className="mt-1 text-sm text-white/60">Sign in to see your assigned orders.</p>
      </div>
      <label className="block space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-white/55">Email</span>
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-12 w-full rounded-xl border border-white/15 bg-[#0f0f0f] px-3.5 text-base text-white outline-none focus:border-[#FF6B00]"
        />
      </label>
      <label className="block space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-white/55">Password</span>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="h-12 w-full rounded-xl border border-white/15 bg-[#0f0f0f] px-3.5 text-base text-white outline-none focus:border-[#FF6B00]"
        />
      </label>
      {error ? (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-100" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="h-12 w-full rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-base font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

function PaymentChip({ order }: { order: DeliveryOrder }) {
  if (order.paymentMethod === "COD") {
    return order.paymentStatus === "PAID" ? (
      <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-100">COD · Cash collected</span>
    ) : (
      <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-100">
        Collect {rupees(order.grandTotal)} cash
      </span>
    );
  }

  return order.paymentStatus === "PAID" ? (
    <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-100">Paid online · No cash</span>
  ) : (
    <span className="rounded-full border border-red-400/50 bg-red-500/15 px-2.5 py-1 text-xs font-semibold text-red-100">Online · Payment pending</span>
  );
}

const STATUS_CHIP: Record<string, string> = {
  awaiting: "New assignment",
  accepted: "Accepted",
  out: "On the way",
};

function ActiveOrderCard({
  order,
  busy,
  onAccept,
  onReject,
  onStart,
  onComplete,
}: {
  order: DeliveryOrder;
  busy: boolean;
  onAccept: (order: DeliveryOrder) => void;
  onReject: (order: DeliveryOrder) => void;
  onStart: (order: DeliveryOrder) => void;
  onComplete: (order: DeliveryOrder) => void;
}) {
  const codDue = order.paymentMethod === "COD" && order.paymentStatus !== "PAID";
  const onlineUnpaid = order.paymentMethod === "ONLINE" && order.paymentStatus !== "PAID";
  const awaiting = order.assignment === "awaiting";
  const out = order.orderStatus === "Out for Delivery";

  return (
    <article className={`space-y-3 rounded-2xl border p-4 ${awaiting ? "border-sky-400/50 bg-sky-500/[0.06]" : "border-white/10 bg-[#141414]"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold text-white">#{order.orderNumber}</p>
          <p className="text-xs text-white/50">{time(order.createdAt)}</p>
        </div>
        <span className="rounded-full border border-[#FF6B00]/50 bg-[#FF6B00]/15 px-2.5 py-1 text-xs font-semibold text-orange-50">
          {STATUS_CHIP[order.assignment] ?? order.orderStatus}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-white">{order.customerName}</p>
          {order.customerPhone ? <p className="text-sm text-white/60">{order.customerPhone}</p> : <p className="text-xs text-white/45">Phone shown after you accept</p>}
        </div>
        {order.customerPhone ? (
          <a
            href={`tel:${order.customerPhone}`}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-4 text-sm font-semibold text-emerald-50"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            Call Customer
          </a>
        ) : null}
      </div>

      <div className="flex gap-2 rounded-xl bg-white/[0.04] p-3 text-sm text-white/85">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FFB07A]" aria-hidden="true" />
        <span>
          {order.deliveryAddress || "No address"}
          {order.landmark ? <span className="text-white/55"> · {order.landmark}</span> : null}
        </span>
      </div>
      {order.deliveryInstructions ? <p className="text-sm text-amber-100/90">Note: {order.deliveryInstructions}</p> : null}

      <ul className="space-y-1 text-sm text-white/85">
        {order.items.map((item, index) => (
          <li key={`${item.name}-${index}`}>
            <span className="font-semibold text-white">{item.quantity}×</span> {item.name}
            {item.variantLabel ? <span className="text-white/55"> ({item.variantLabel})</span> : null}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
        <span className="text-lg font-bold text-white">{rupees(order.grandTotal)}</span>
        <PaymentChip order={order} />
      </div>

      {onlineUnpaid ? (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
          Online payment is not confirmed. Do not hand over — call the restaurant.
        </p>
      ) : null}

      {awaiting ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onReject(order)}
            className="flex h-14 items-center justify-center gap-2 rounded-xl border border-red-400/50 text-base font-semibold text-red-100 disabled:opacity-40"
          >
            <X className="h-5 w-5" aria-hidden="true" />
            Reject
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onAccept(order)}
            className="flex h-14 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 text-base font-bold text-white disabled:opacity-40"
          >
            <Check className="h-5 w-5" aria-hidden="true" />
            {busy ? "Saving…" : "Accept Order"}
          </button>
        </div>
      ) : (
        <>
          <a
            href={navigationUrl(order)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/20 text-sm font-semibold text-white"
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
            Navigate in Google Maps
          </a>

          {order.canStart ? (
            <button
              type="button"
              disabled={busy || onlineUnpaid}
              onClick={() => onStart(order)}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-base font-bold text-white shadow-[0_10px_24px_rgba(37,99,235,0.3)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <LocateFixed className="h-5 w-5" aria-hidden="true" />
              {busy ? "Starting…" : out ? "Start Live Location" : "Picked Up · Start Delivery"}
            </button>
          ) : null}

          {out ? (
            <button
              type="button"
              disabled={busy || onlineUnpaid || order.paymentMethod === "UNKNOWN"}
              onClick={() => onComplete(order)}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-base font-bold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              {busy ? "Updating…" : codDue ? `Cash ${rupees(order.grandTotal)} Received & Delivered` : "Mark Delivered"}
            </button>
          ) : (
            <p className="text-center text-xs text-white/50">Tap “Picked Up” when you collect the order. The customer will then see you on the map.</p>
          )}
        </>
      )}
    </article>
  );
}

type SharingInfo = ReturnType<typeof useRiderLocationSharing>;

/**
 * The rider's own tracking status. "Live" is shown only when the server has actually accepted a
 * recent GPS update, not merely because permission was granted.
 */
function TrackingPanel({ sharing, destination }: { sharing: SharingInfo; destination: { latitude: number; longitude: number } | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  const confirmedAgo = sharing.lastSentAt ? now - sharing.lastSentAt : null;
  const fixAgo = sharing.position ? Math.max(0, now - sharing.position.at) : null;
  // Live = the server accepted an update recently AND that update came from a fresh GPS fix.
  const healthy =
    sharing.state === "sharing" && confirmedAgo !== null && confirmedAgo < HEALTHY_WITHIN_MS && fixAgo !== null && fixAgo < HEALTHY_WITHIN_MS;
  const blocked = sharing.state === "denied" || sharing.state === "unsupported";
  const ago = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)}s ago` : `${Math.round(ms / 60_000)} min ago`);

  return (
    <section
      role="status"
      className={`space-y-2 rounded-xl border p-3 text-sm ${
        healthy ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-50" : blocked ? "border-red-500/40 bg-red-500/10 text-red-100" : "border-amber-400/40 bg-amber-500/10 text-amber-50"
      }`}
    >
      <p className="flex items-center gap-2 font-semibold">
        <LocateFixed className={`h-4 w-4 ${healthy ? "animate-pulse" : ""}`} aria-hidden="true" />
        {healthy
          ? "Live: the customer can see you moving"
          : blocked
            ? "Live location is OFF"
            : sharing.state === "starting" || sharing.sentCount === 0
              ? "Starting live location…"
              : "Location is not reaching the customer"}
      </p>
      {sharing.message ? <p>{sharing.message}</p> : null}
      {!healthy && !blocked && confirmedAgo !== null ? (
        <p>
          Last confirmed {ago(confirmedAgo)}
          {fixAgo !== null ? `, last GPS fix ${ago(fixAgo)}` : ""}. Check GPS signal and internet.
        </p>
      ) : null}

      {sharing.position ? (
        <div className="h-40 overflow-hidden rounded-lg border border-white/10">
          <LiveMap rider={sharing.position} customer={destination} path={null} riderLabel="You" />
        </div>
      ) : null}

      <p className="text-xs opacity-80">
        GPS fixes: {sharing.fixCount} · Sent: {sharing.sentCount}
        {sharing.accuracy ? ` · Accuracy ±${sharing.accuracy} m` : ""}
        {sharing.position ? ` · Last GPS ${ago(Math.max(0, now - sharing.position.at))}` : ""}
      </p>
      <p className="text-xs opacity-70">Keep this page open and the screen on while delivering.</p>

      {sharing.state === "denied" || sharing.state === "unavailable" ? (
        <button type="button" onClick={sharing.retry} className="h-10 rounded-lg border border-current px-4 text-sm font-semibold">
          Retry
        </button>
      ) : null}
    </section>
  );
}

export default function DeliveryPortal() {
  const isClient = useIsClient();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [data, setData] = useState<OrdersResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<"active" | "completed">("active");
  const [pending, setPending] = useState<Pending>(null);
  const [busyOrder, setBusyOrder] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  useEffect(
    () =>
      observeDeliveryBoy((nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
        if (!nextUser) {
          setData(null);
        }
      }),
    []
  );

  const load = useCallback(async () => {
    // One request at a time: realtime signals, polling and focus can all ask at once.
    if (!user || inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    try {
      setLoading(true);
      const next = await callApi<OrdersResponse>(user, "/api/delivery/orders");
      setData(next);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load orders.");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      return;
    }

    const first = window.setTimeout(() => void load(), 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load();
      }
    }, POLL_MS);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);

    // Instant refresh when the admin assigns/changes an order (Firestore listener); polling
    // above keeps working if the listener is not allowed.
    let debounce: number | undefined;
    const stopWatching = watchAssignedOrders(
      user.uid,
      () => {
        window.clearTimeout(debounce);
        debounce = window.setTimeout(() => void load(), 400);
      },
      () => undefined
    );

    return () => {
      window.clearTimeout(first);
      window.clearTimeout(debounce);
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      stopWatching();
    };
  }, [load, user]);

  const trackedOrder = data?.active.find((order) => order.orderStatus === "Out for Delivery" && order.trackingActive) ?? null;
  const sharingActive = Boolean(trackedOrder);
  const sharing = useRiderLocationSharing({ user, active: sharingActive, onStopped: () => void load() });

  const act = async (order: DeliveryOrder, path: string, body: unknown, success: (result: Record<string, unknown>) => string) => {
    if (!user || busyOrder) {
      return;
    }
    try {
      setBusyOrder(order.orderNumber);
      setError(null);
      const result = await callApi<Record<string, unknown>>(user, `/api/delivery/orders/${encodeURIComponent(order.orderNumber)}/${path}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setNotice(success(result));
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Could not update this order.");
    } finally {
      setBusyOrder(null);
      await load();
    }
  };

  const accept = (order: DeliveryOrder) =>
    act(order, "respond", { accept: true }, (result) => (result.alreadyDone ? `#${order.orderNumber} is already accepted.` : `Accepted #${order.orderNumber}. Tap “Picked Up” when you collect it.`));

  const reject = (order: DeliveryOrder, reason: string) =>
    act(order, "respond", { accept: false, reason }, () => `Rejected #${order.orderNumber}. The restaurant has been told.`);

  const start = (order: DeliveryOrder) => {
    // Ask for location permission inside the tap, so the browser prompt appears immediately.
    requestLocationPermission();
    return act(order, "start", {}, (result) => (result.statusChanged ? `#${order.orderNumber} is out for delivery. Live location is on.` : `Live location is on for #${order.orderNumber}.`));
  };

  const complete = (order: DeliveryOrder) =>
    act(
      order,
      "complete",
      { confirmCashCollected: order.paymentMethod === "COD" && order.paymentStatus !== "PAID" },
      (result) =>
        result.alreadyCompleted
          ? `#${order.orderNumber} was already delivered.`
          : result.cashCollected
            ? `#${order.orderNumber} delivered and ${rupees(order.grandTotal)} cash recorded.`
            : `#${order.orderNumber} marked delivered.`
    );

  if (!isClient || !authReady) {
    return <div className="mx-auto mt-10 h-48 w-full max-w-sm animate-pulse rounded-2xl bg-white/5" aria-busy="true" />;
  }

  if (!user) {
    return <LoginForm />;
  }

  const list = tab === "active" ? data?.active ?? [] : data?.completed ?? [];
  const target = pending?.order ?? null;
  const codDue = target?.paymentMethod === "COD" && target.paymentStatus !== "PAID";
  const newCount = data?.active.filter((order) => order.assignment === "awaiting").length ?? 0;

  return (
    <div className="mx-auto w-full max-w-xl space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.18em] text-white/45">ChaapWale Delivery</p>
          <h1 className="truncate text-xl font-bold text-white">{data?.deliveryBoy.name || "My deliveries"}</h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh orders"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-white/80"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={async () => {
              // Stop sharing first so the server wipes the stored location.
              await user
                .getIdToken()
                .then((token) => fetch("/api/delivery/location", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }))
                .catch(() => undefined);
              await signOutDeliveryBoy();
            }}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-white/15 px-3 text-sm font-semibold text-white/80"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Logout
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2" role="tablist">
        {(["active", "completed"] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`h-12 rounded-xl border text-sm font-semibold ${
              tab === key ? "border-transparent bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-white" : "border-white/15 bg-white/5 text-white/70"
            }`}
          >
            {key === "active" ? "Active" : "Completed"} ({key === "active" ? data?.active.length ?? 0 : data?.completed.length ?? 0})
            {key === "active" && newCount > 0 ? <span className="ml-1.5 rounded-full bg-sky-500 px-1.5 text-xs text-white">{newCount} new</span> : null}
          </button>
        ))}
      </div>

      {sharingActive ? <TrackingPanel sharing={sharing} destination={trackedOrder?.destination ?? null} /> : null}

      {error ? (
        <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100" role="status">
          {notice}
        </p>
      ) : null}

      {!data && loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-white/5" />
      ) : list.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-[#141414] p-8 text-center text-sm text-white/60">
          {tab === "active" ? "No orders assigned to you right now. New assignments appear here automatically." : "No completed deliveries yet."}
        </p>
      ) : tab === "active" ? (
        <div className="space-y-3">
          {list.map((order) => (
            <ActiveOrderCard
              key={order.orderNumber}
              order={order}
              busy={busyOrder === order.orderNumber}
              onAccept={(target) => void accept(target)}
              onReject={(target) => setPending({ kind: "reject", order: target })}
              onStart={(target) => void start(target)}
              onComplete={(target) => setPending({ kind: "deliver", order: target })}
            />
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#141414]">
          {list.map((order) => (
            <li key={order.orderNumber} className="flex items-center justify-between gap-3 p-4 text-sm">
              <div className="min-w-0">
                <p className="font-semibold text-white">#{order.orderNumber} · {order.customerName}</p>
                <p className="text-xs text-white/50">Delivered {time(order.deliveredAt) || "—"}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-white">{rupees(order.grandTotal)}</p>
                <p className="text-xs text-white/55">{order.paymentMethod === "COD" ? "Cash" : "Online"}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        key={pending ? `${pending.kind}-${pending.order.orderNumber}` : "none"}
        open={pending !== null}
        tone={pending?.kind === "reject" ? "danger" : "primary"}
        title={
          pending?.kind === "reject"
            ? `Reject order #${target?.orderNumber}?`
            : codDue
              ? `Cash received for #${target?.orderNumber}?`
              : `Mark #${target?.orderNumber} delivered?`
        }
        message={
          pending?.kind === "reject"
            ? "The restaurant will be told to assign someone else."
            : codDue
              ? `Confirm you collected ${rupees(target?.grandTotal ?? 0)} in cash from ${target?.customerName} and handed over the order. This cannot be undone.`
              : `Confirm the order was handed over to ${target?.customerName}. This cannot be undone.`
        }
        confirmLabel={pending?.kind === "reject" ? "Reject Order" : codDue ? "Yes, Received & Delivered" : "Yes, Delivered"}
        reasonLabel={pending?.kind === "reject" ? "Reason (optional)" : undefined}
        reasonPlaceholder="Optional — shown to the restaurant"
        busy={busyOrder !== null}
        onCancel={() => setPending(null)}
        onConfirm={(reason) => {
          const current = pending;
          setPending(null);
          if (current?.kind === "reject") {
            void reject(current.order, reason ?? "");
          } else if (current) {
            void complete(current.order);
          }
        }}
      />
    </div>
  );
}
