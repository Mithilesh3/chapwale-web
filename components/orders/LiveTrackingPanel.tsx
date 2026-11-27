"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { Clock3, MapPin, Navigation, X } from "lucide-react";

const LiveMap = dynamic(() => import("../maps/live-map"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-white/5" aria-label="Loading map" />,
});

type TrackingView = {
  status: string;
  live: boolean;
  message: string | null;
  riderName: string;
  rider: { latitude: number; longitude: number; accuracy: number; updatedAt: string; stale: boolean } | null;
  customer: { latitude: number; longitude: number; approximate: boolean } | null;
  restaurant: { latitude: number; longitude: number } | null;
  route: { distanceMeters: number; durationSeconds: number; path: Array<[number, number]>; source: "osrm" } | null;
  straightLineMeters: number | null;
};

const POLL_MS = 10_000;

function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${(meters / 1000).toFixed(meters < 10_000 ? 1 : 0)} km`;
}

function formatAgo(iso: string, now: number): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  return seconds < 60 ? `${seconds}s ago` : `${Math.round(seconds / 60)} min ago`;
}

type LiveTrackingPanelProps = {
  /** Firestore order id (CW######). */
  orderId: string;
  /** Returns a Firebase ID token for the signed-in customer/admin, or null if signed out. */
  getToken: (() => Promise<string>) | null;
  /** Shown when the viewer must sign in first. */
  onNeedLogin?: () => void;
  defaultOpen?: boolean;
  buttonLabel?: string;
  /** Customer view: offer "Use my current location" when the drop point is missing/approximate. */
  allowDropPoint?: boolean;
};

/** "Track My Order" button + live map. Polls the server; rider coordinates never touch Firestore on the client. */
export default function LiveTrackingPanel({
  orderId,
  getToken,
  onNeedLogin,
  defaultOpen = false,
  buttonLabel = "Track My Order",
  allowDropPoint = false,
}: LiveTrackingPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [view, setView] = useState<TrackingView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [sharingDropPoint, setSharingDropPoint] = useState(false);

  const load = useCallback(async () => {
    if (!getToken) {
      return;
    }
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/tracking`, {
        headers: { Authorization: `Bearer ${await getToken()}` },
        cache: "no-store",
      });
      const body = (await response.json().catch(() => ({}))) as TrackingView & { error?: string };
      if (!response.ok) {
        setError(body.error ?? "Live tracking is unavailable right now.");
        return;
      }
      setView(body);
      setError(null);
    } catch {
      setError("Network problem. Retrying…");
    } finally {
      setNow(Date.now());
    }
  }, [getToken, orderId]);

  const shareDropPoint = () => {
    if (!getToken || typeof navigator === "undefined" || !navigator.geolocation) {
      setError("This browser cannot share your location.");
      return;
    }
    setSharingDropPoint(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/tracking`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${await getToken()}` },
            body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy }),
          });
          const body = (await response.json().catch(() => ({}))) as { error?: string };
          if (!response.ok) {
            setError(body.error ?? "Could not save your location.");
          } else {
            setError(null);
            await load();
          }
        } catch {
          setError("Network problem. Please try again.");
        } finally {
          setSharingDropPoint(false);
        }
      },
      (geoError) => {
        setSharingDropPoint(false);
        setError(
          geoError.code === geoError.PERMISSION_DENIED
            ? "Location permission is blocked. Allow location for this site to share your delivery point."
            : "Could not get your location. Turn on Location/GPS and try again."
        );
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 30_000 }
    );
  };

  useEffect(() => {
    if (!open || !getToken) {
      return;
    }
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load();
      }
    }, POLL_MS);
    const tick = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.clearInterval(tick);
    };
  }, [getToken, load, open]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => (getToken ? setOpen(true) : onNeedLogin?.())}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition hover:brightness-110"
      >
        <Navigation className="h-4 w-4" aria-hidden="true" />
        {getToken ? buttonLabel : `Log in to ${buttonLabel.toLowerCase()}`}
      </button>
    );
  }

  const live = view?.live === true;
  const eta = view?.route ? new Date(now + view.route.durationSeconds * 1000) : null;

  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#121212]" aria-label="Live order tracking">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-white">
          <span className={`h-2.5 w-2.5 rounded-full ${live && view?.rider ? "animate-pulse bg-emerald-400" : "bg-white/30"}`} aria-hidden="true" />
          {live ? `${view?.riderName ?? "Rider"} is on the way` : "Live tracking"}
        </p>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close live map" className="rounded-lg p-1.5 text-white/60 hover:text-white">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="relative h-72 w-full border-y border-white/10 sm:h-96">
        <LiveMap rider={view?.rider ?? null} customer={view?.customer ?? null} restaurant={view?.restaurant ?? null} path={view?.route?.path ?? null} />
      </div>

      <div className="space-y-2 px-4 py-3 text-sm">
        {view?.route ? (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white/[0.04] p-3">
              <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
                <MapPin className="h-3 w-3" aria-hidden="true" /> Distance left
              </p>
              <p className="mt-0.5 text-lg font-bold text-white">{formatDistance(view.route.distanceMeters)}</p>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-3">
              <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
                <Clock3 className="h-3 w-3" aria-hidden="true" /> Arriving
              </p>
              <p className="mt-0.5 text-lg font-bold text-white">
                ~{Math.max(1, Math.round(view.route.durationSeconds / 60))} min
                {eta ? <span className="ml-1 text-xs font-medium text-white/55">({eta.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })})</span> : null}
              </p>
            </div>
          </div>
        ) : null}

        {!view?.route && view?.straightLineMeters != null ? (
          <p className="text-white/80">
            About <span className="font-semibold text-white">{formatDistance(view.straightLineMeters)}</span> away (straight line). Arrival time is not
            available right now.
          </p>
        ) : null}

        {view?.message ? (
          <p className={view.rider?.stale ? "rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-amber-100" : "text-white/70"} role="status">
            {view.message}
          </p>
        ) : null}

        {allowDropPoint && live && (!view?.customer || view.customer.approximate) ? (
          <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3">
            <p className="text-sky-50">
              {view?.customer ? "Your pin is approximate." : "We could not place your address on the map."} Are you at the delivery address?
            </p>
            <button
              type="button"
              onClick={shareDropPoint}
              disabled={sharingDropPoint}
              className="mt-2 inline-flex h-10 items-center gap-2 rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {sharingDropPoint ? "Getting location…" : "Use my current location"}
            </button>
          </div>
        ) : null}
        {!view && !error ? <p className="text-white/55">Loading live location…</p> : null}
        {error ? <p className="text-amber-100">{error}</p> : null}

        <p className="text-xs text-white/45">
          {view?.rider
            ? `Last location update ${new Date(view.rider.updatedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit" })} (${formatAgo(view.rider.updatedAt, now)})`
            : null}
          {view?.customer?.approximate ? " · Delivery pin is approximate (from the address), so no distance or arrival time is shown." : null}
        </p>
      </div>
    </section>
  );
}
