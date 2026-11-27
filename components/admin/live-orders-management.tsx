"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdminAuth } from "../../hooks/use-admin-auth";
import { ORDER_STATUSES, normalizeOrderStatus } from "../../lib/order-status";
import { readStoredPaymentMethod } from "../../lib/payment";
import EmptyState from "./EmptyState";
import LoadingSkeleton from "./LoadingSkeleton";
import OrdersFilter from "./OrdersFilter";
import OrdersSearch from "./OrdersSearch";
import OrdersTable, { getQuickAction } from "./OrdersTable";
import { getNextActions } from "../../lib/admin/order-details";
import { useLiveOrders } from "../../hooks/use-live-orders";
import {
  type LiveOrder,
  type OrderFilterStatus,
  type PaymentFilter,
  type SortDirection,
} from "../../lib/admin/orders";

function playNewOrderTone(): void {
  if (typeof window === "undefined") {
    return;
  }

  const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioContextClass) {
    return;
  }

  const audioContext = new AudioContextClass();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = 880;
  gain.gain.value = 0.07;

  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.16);

  oscillator.onended = () => {
    void audioContext.close();
  };
}

function matchesSearch(order: LiveOrder, searchValue: string): boolean {
  const query = searchValue.trim().toLowerCase();

  if (!query) {
    return true;
  }

  return (
    order.orderNumber.toLowerCase().includes(query) ||
    order.customerName.toLowerCase().includes(query) ||
    order.phone.toLowerCase().includes(query)
  );
}

function matchesStatus(order: LiveOrder, statusFilter: OrderFilterStatus): boolean {
  return statusFilter === "All" || order.orderStatus === statusFilter;
}

function matchesPayment(order: LiveOrder, paymentFilter: PaymentFilter): boolean {
  if (paymentFilter === "all") {
    return true;
  }

  const method = readStoredPaymentMethod(order.paymentMethod);

  if (paymentFilter === "online") {
    return method === "ONLINE";
  }

  if (paymentFilter === "cod-due") {
    return method === "COD" && order.paymentStatus !== "PAID" && order.orderStatus !== "Cancelled";
  }

  return method === "COD";
}

function applySort(orders: LiveOrder[], sortDirection: SortDirection): LiveOrder[] {
  const sorted = [...orders].sort((a, b) => {
    const left = a.createdAt?.getTime() ?? 0;
    const right = b.createdAt?.getTime() ?? 0;
    return right - left;
  });

  if (sortDirection === "oldest") {
    sorted.reverse();
  }

  return sorted;
}

export default function LiveOrdersManagement() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAdminAuth();
  const { orders, loading, error, isConfigured, newOrderSignal, updatingOrderId, updateOrderStatus, dispatchOrder } = useLiveOrders();
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderFilterStatus>(() => {
    const requested = normalizeOrderStatus(searchParams.get("status"));
    return requested === "Unknown" ? "All" : requested;
  });
  const [actionError, setActionError] = useState<string | null>(null);
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>("all");
  const [sortDirection, setSortDirection] = useState<SortDirection>("newest");

  const filteredOrders = useMemo(() => {
    const matches = orders.filter(
      (order) =>
        matchesSearch(order, searchValue) &&
        matchesStatus(order, statusFilter) &&
        matchesPayment(order, paymentFilter)
    );

    return applySort(matches, sortDirection);
  }, [orders, paymentFilter, searchValue, sortDirection, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Partial<Record<OrderFilterStatus, number>> = { All: orders.length };
    for (const status of ORDER_STATUSES) {
      counts[status] = orders.filter((order) => order.orderStatus === status).length;
    }
    return counts;
  }, [orders]);

  const advanceOrder = async (order: LiveOrder) => {
    const action = getQuickAction(order);
    const next = getNextActions(order.orderStatus, order.fulfilment)[0];
    if (!action || action.disabledReason || action.kind === "assign" || (action.kind === "advance" && !next)) {
      return;
    }

    try {
      setActionError(null);
      if (action.kind === "dispatch") {
        await dispatchOrder(order.id, user);
      } else if (next) {
        await updateOrderStatus(order.id, order.orderStatus, next, user?.uid ?? "");
      }
    } catch (nextError) {
      setActionError(
        `${order.orderNumber}: ${nextError instanceof Error && nextError.message ? nextError.message : "Unable to update this order."}`
      );
    }
  };

  useEffect(() => {
    if (newOrderSignal <= 0) {
      return;
    }

    playNewOrderTone();
  }, [newOrderSignal]);

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">Orders requires NEXT_PUBLIC_FIREBASE_* environment variables.</p>
      </section>
    );
  }

  if (loading) {
    return <LoadingSkeleton />;
  }

  return (
    <section className="space-y-4">
      {error ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
          {error}
        </div>
      ) : null}

      {actionError ? (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100" role="alert">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="text-xs font-semibold underline">
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
        <div className="flex flex-col gap-3">
          <OrdersSearch value={searchValue} onChange={setSearchValue} />
          <OrdersFilter
            statusFilter={statusFilter}
            paymentFilter={paymentFilter}
            sortDirection={sortDirection}
            statusCounts={statusCounts}
            onStatusFilterChange={setStatusFilter}
            onPaymentFilterChange={setPaymentFilter}
            onSortChange={setSortDirection}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141414]/92 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">Realtime Orders</p>
            <h2 className="mt-1 text-lg font-semibold text-white sm:text-xl">Live Orders Management</h2>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/70 sm:text-sm">
            Showing {filteredOrders.length} of {orders.length}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="p-4 sm:p-6">
            <EmptyState title={orders.length === 0 ? "No orders yet." : "No orders match these filters."} />
          </div>
        ) : (
          <OrdersTable
            orders={filteredOrders}
            onView={(order) => router.push(`/admin/orders/${encodeURIComponent(order.id)}`)}
            onAdvance={(order) => void advanceOrder(order)}
            updatingOrderId={updatingOrderId}
          />
        )}
      </div>

      {newOrderSignal > 0 ? (
        <div className="pointer-events-none fixed bottom-5 right-5 z-50">
          <div
            key={`new-order-toast-${newOrderSignal}`}
            className="rounded-xl border border-[#FF6B00]/50 bg-[#FF6B00]/15 px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(0,0,0,0.35)]"
            style={{ animation: "fadeOutLiveOrderToast 3.5s ease forwards" }}
            role="status"
            aria-live="polite"
          >
            🔔 New Order Received
          </div>
        </div>
      ) : null}

      <style jsx>{`
        @keyframes fadeOutLiveOrderToast {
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
