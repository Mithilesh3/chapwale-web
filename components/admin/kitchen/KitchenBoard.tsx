"use client";

import { useEffect, useMemo } from "react";
import { useAdminAuth } from "../../../hooks/use-admin-auth";
import { useKitchenOrders } from "../../../hooks/use-kitchen-orders";
import { type KitchenOrder } from "../../../lib/admin/kitchen";
import EmptyKitchen from "./EmptyKitchen";
import KitchenColumn from "./KitchenColumn";

function playKitchenOrderTone(): void {
  if (typeof window === "undefined") {
    return;
  }

  const AudioContextClass =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioContextClass) {
    return;
  }

  const audioContext = new AudioContextClass();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = 950;
  gain.gain.value = 0.08;

  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.14);

  oscillator.onended = () => {
    void audioContext.close();
  };
}

function groupByStatus(orders: KitchenOrder[]) {
  return {
    Accepted: orders.filter((order) => order.orderStatus === "Accepted"),
    Preparing: orders.filter((order) => order.orderStatus === "Preparing"),
    Ready: orders.filter((order) => order.orderStatus === "Ready"),
  };
}

export default function KitchenBoard() {
  const { user } = useAdminAuth();
  const {
    loading,
    error,
    isConfigured,
    filteredOrders,
    searchValue,
    statusFilter,
    setSearchValue,
    setStatusFilter,
    updatingOrderId,
    newAcceptedSignal,
    moveToNextKitchenStatus,
  } = useKitchenOrders();

  useEffect(() => {
    if (newAcceptedSignal <= 0) {
      return;
    }

    playKitchenOrderTone();
  }, [newAcceptedSignal]);

  const grouped = useMemo(() => groupByStatus(filteredOrders), [filteredOrders]);

  const handleMoveNext = async (order: KitchenOrder) => {
    await moveToNextKitchenStatus(order, user?.uid ?? "");
  };

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">Kitchen requires NEXT_PUBLIC_FIREBASE_* environment variables.</p>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <header className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">Kitchen Display System</p>
            <h2 className="mt-1 text-xl font-semibold text-white sm:text-2xl">Live Kitchen Board</h2>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
          <input
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder="Search by order number or customer"
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]"
          />

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { key: "all", label: "All" },
              { key: "Accepted", label: "Accepted" },
              { key: "Preparing", label: "Preparing" },
              { key: "Ready", label: "Ready" },
            ].map((filter) => {
              const active = statusFilter === filter.key;

              return (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() =>
                    setStatusFilter(
                      filter.key as "all" | "Accepted" | "Preparing" | "Ready"
                    )
                  }
                  className={`inline-flex h-10 items-center justify-center rounded-lg border px-3 text-xs font-semibold transition ${
                    active
                      ? "border-[#FF6B00]/70 bg-[#FF6B00]/20 text-white"
                      : "border-white/20 bg-white/5 text-white/80 hover:border-[#FF6B00]/45"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {error ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div className="h-44 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
          <div className="h-44 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
          <div className="h-44 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
        </div>
      ) : filteredOrders.length === 0 ? (
        <EmptyKitchen />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(statusFilter === "all" || statusFilter === "Accepted") && (
            <KitchenColumn
              title="Accepted"
              orders={grouped.Accepted}
              updatingOrderId={updatingOrderId}
              onMoveNext={handleMoveNext}
            />
          )}
          {(statusFilter === "all" || statusFilter === "Preparing") && (
            <KitchenColumn
              title="Preparing"
              orders={grouped.Preparing}
              updatingOrderId={updatingOrderId}
              onMoveNext={handleMoveNext}
            />
          )}
          {(statusFilter === "all" || statusFilter === "Ready") && (
            <KitchenColumn
              title="Ready"
              orders={grouped.Ready}
              updatingOrderId={updatingOrderId}
              onMoveNext={handleMoveNext}
            />
          )}
        </div>
      )}

      {newAcceptedSignal > 0 ? (
        <div className="pointer-events-none fixed bottom-5 right-5 z-50">
          <div
            key={`kitchen-order-toast-${newAcceptedSignal}`}
            className="rounded-xl border border-[#FF6B00]/50 bg-[#FF6B00]/15 px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(0,0,0,0.35)]"
            style={{ animation: "fadeOutKitchenOrderToast 3.5s ease forwards" }}
            role="status"
            aria-live="polite"
          >
            🔔 New Kitchen Order
          </div>
        </div>
      ) : null}

      <style jsx>{`
        @keyframes fadeOutKitchenOrderToast {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }

          12% {
            opacity: 1;
            transform: translateY(0);
          }

          82% {
            opacity: 1;
            transform: translateY(0);
          }

          100% {
            opacity: 0;
            transform: translateY(8px);
          }
        }
      `}</style>
    </section>
  );
}
