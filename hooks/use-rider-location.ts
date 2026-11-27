"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { haversineMeters } from "../lib/geo";

// Shares the rider's GPS with the server while they have an active (started) delivery.
// Coordinates come only from the phone's Geolocation API; there is no manual entry anywhere.

export type SharingState = "off" | "starting" | "sharing" | "denied" | "unavailable" | "unsupported";

const SEND_EVERY_MS = 10_000;
const SEND_IF_MOVED_METERS = 30;
const MIN_GAP_MS = 4_500;
const HEARTBEAT_MS = 10_000;
const GEO_OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 5_000, timeout: 30_000 };

type Fix = { latitude: number; longitude: number; accuracy: number; heading: number | null; speed: number | null; capturedAt: number };

/** Call inside the "Start Delivery" tap so the browser shows the permission prompt right away. */
export function requestLocationPermission(): void {
  if (typeof navigator !== "undefined" && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(() => undefined, () => undefined, GEO_OPTIONS);
  }
}

export function useRiderLocationSharing({ user, active, onStopped }: { user: User | null; active: boolean; onStopped: () => void }) {
  const [state, setState] = useState<SharingState>("off");
  const [message, setMessage] = useState<string | null>(null);
  const [lastSentAt, setLastSentAt] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Proof that tracking really works (not just that permission was granted):
  const [position, setPosition] = useState<{ latitude: number; longitude: number; accuracy: number; at: number } | null>(null);
  const [fixCount, setFixCount] = useState(0);
  const [sentCount, setSentCount] = useState(0);

  const lastSentRef = useRef<{ fix: Fix; at: number } | null>(null);
  const latestRef = useRef<Fix | null>(null);
  const sendingRef = useRef(false);
  const wasSharingRef = useRef(false);
  const onStoppedRef = useRef(onStopped);

  useEffect(() => {
    onStoppedRef.current = onStopped;
  }, [onStopped]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (!active || !user) {
      if (wasSharingRef.current && user) {
        wasSharingRef.current = false;
        // Tell the server we stopped so it wipes the stored location right away.
        void user
          .getIdToken()
          .then((token) => fetch("/api/delivery/location", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }))
          .catch(() => undefined);
      }
      const reset = window.setTimeout(() => {
        setState("off");
        setMessage(null);
      }, 0);
      return () => window.clearTimeout(reset);
    }

    if (typeof navigator === "undefined" || !navigator.geolocation || !window.isSecureContext) {
      const unsupported = window.setTimeout(() => {
        setState("unsupported");
        setMessage(window.isSecureContext ? "This browser cannot share location." : "Location sharing needs the secure (https) site.");
      }, 0);
      return () => window.clearTimeout(unsupported);
    }

    let cancelled = false;
    let stopped = false;
    let wakeLock: { release: () => Promise<void> } | null = null;
    wasSharingRef.current = true;
    const boot = window.setTimeout(() => {
      setState("starting");
      setMessage("Getting your GPS location…");
    }, 0);

    let deferred: number | undefined;

    const stopAll = () => {
      stopped = true;
      navigator.geolocation.clearWatch(watchId);
      window.clearInterval(heartbeat);
      window.clearTimeout(deferred);
    };

    const send = async (fix: Fix) => {
      if (sendingRef.current || cancelled || stopped) {
        return;
      }
      sendingRef.current = true;
      try {
        const response = await fetch("/api/delivery/location", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
          body: JSON.stringify(fix),
          cache: "no-store",
        });
        const body = (await response.json().catch(() => ({}))) as { status?: string; error?: string };
        if (cancelled) {
          return;
        }
        if (response.ok && body.status === "stored") {
          lastSentRef.current = { fix, at: Date.now() };
          setSentCount((count) => count + 1);
          setLastSentAt(Date.now());
          setState("sharing");
          setMessage(null);
        } else if (response.ok && body.status === "stopped") {
          stopAll();
          wasSharingRef.current = false;
          setState("off");
          setMessage(null);
          onStoppedRef.current();
        } else if (!response.ok) {
          setMessage(body.error ?? "Location update failed. Will retry.");
        }
      } catch {
        if (!cancelled) {
          setMessage("No internet connection. Your location will be sent when you are back online.");
        }
      } finally {
        sendingRef.current = false;
      }
    };

    const onFix = (position: GeolocationPosition) => {
      const fix: Fix = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        heading: Number.isFinite(position.coords.heading) ? position.coords.heading : null,
        speed: Number.isFinite(position.coords.speed) ? position.coords.speed : null,
        capturedAt: position.timestamp,
      };
      latestRef.current = fix;
      setAccuracy(Math.round(fix.accuracy));
      setPosition({ latitude: fix.latitude, longitude: fix.longitude, accuracy: Math.round(fix.accuracy), at: fix.capturedAt });
      setFixCount((count) => count + 1);

      const last = lastSentRef.current;
      const now = Date.now();
      const moved = last ? haversineMeters(last.fix, fix) >= SEND_IF_MOVED_METERS : true;
      const due = !last || now - last.at >= SEND_EVERY_MS || (now - last.at >= MIN_GAP_MS && moved);
      if (due) {
        window.clearTimeout(deferred);
        deferred = undefined;
        void send(fix);
      } else if (moved && deferred === undefined) {
        // Moved, but too soon after the last update: send the newest fix as soon as allowed,
        // instead of dropping it (the phone may not report again for a while).
        deferred = window.setTimeout(() => {
          deferred = undefined;
          if (latestRef.current) {
            void send(latestRef.current);
          }
        }, Math.max(0, MIN_GAP_MS - (now - last.at)));
      }
    };

    const onError = (error: GeolocationPositionError) => {
      if (cancelled) {
        return;
      }
      if (error.code === error.PERMISSION_DENIED) {
        stopAll();
        setState("denied");
        setMessage("Location permission is blocked. Allow location for this site in your browser settings, then tap Retry.");
      } else if (error.code === error.POSITION_UNAVAILABLE) {
        setState("unavailable");
        setMessage("GPS is unavailable. Turn on Location/GPS on your phone.");
      } else {
        setMessage("Waiting for a GPS signal…");
      }
    };

    const watchId = navigator.geolocation.watchPosition(onFix, onError, GEO_OPTIONS);

    // watchPosition often goes quiet (standing still, weak signal); re-read the fix every 10 s.
    const heartbeat = window.setInterval(() => {
      const latest = latestRef.current;
      if (!latest || Date.now() - latest.capturedAt > HEARTBEAT_MS - 1_000) {
        navigator.geolocation.getCurrentPosition(onFix, onError, GEO_OPTIONS);
      }
    }, HEARTBEAT_MS);

    // Keep the screen on while delivering: browsers pause GPS when the phone sleeps.
    const wakeLockApi = (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    const requestWakeLock = () => {
      if (wakeLockApi && document.visibilityState === "visible") {
        wakeLockApi
          .request("screen")
          .then((lock) => {
            wakeLock = lock;
          })
          .catch(() => undefined);
      }
    };
    requestWakeLock();
    document.addEventListener("visibilitychange", requestWakeLock);

    // Back online: send the newest position right away instead of waiting for the next fix.
    const onOnline = () => {
      if (latestRef.current) {
        void send(latestRef.current);
      }
    };
    window.addEventListener("online", onOnline);

    return () => {
      cancelled = true;
      window.clearTimeout(boot);
      stopAll();
      document.removeEventListener("visibilitychange", requestWakeLock);
      window.removeEventListener("online", onOnline);
      void wakeLock?.release().catch(() => undefined);
    };
  }, [active, user, attempt]);

  return { state, message, lastSentAt, accuracy, retry, position, fixCount, sentCount };
}
