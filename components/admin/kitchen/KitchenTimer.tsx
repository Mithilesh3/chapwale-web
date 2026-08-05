"use client";

import { useEffect, useMemo, useState } from "react";

type KitchenTimerProps = {
  acceptedAt: Date | null;
};

function toMmSs(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function KitchenTimer({ acceptedAt }: KitchenTimerProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  const elapsedSeconds = useMemo(() => {
    if (!acceptedAt) {
      return 0;
    }

    return Math.max(0, Math.floor((now - acceptedAt.getTime()) / 1000));
  }, [acceptedAt, now]);

  const elapsedMinutes = Math.floor(elapsedSeconds / 60);

  const toneClass =
    elapsedMinutes < 10
      ? "border-emerald-300/45 bg-emerald-500/15 text-emerald-100"
      : elapsedMinutes < 20
        ? "border-orange-300/45 bg-orange-500/15 text-orange-100"
        : "border-red-300/45 bg-red-500/15 text-red-100";

  return (
    <div className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${toneClass}`}>
      {acceptedAt ? toMmSs(elapsedSeconds) : "--:--"}
    </div>
  );
}
