"use client";

import { useMemo, useState } from "react";
import { useOrders, type AdminOrderRecord } from "../../../hooks/use-orders";
import { type OrderStatus, type OrderStatusFilter } from "../../../lib/order-status";
import OrderDrawer from "./order-drawer";
import OrderFilters from "./order-filters";
import OrderSearch from "./order-search";
import OrderTable from "./order-table";

function OrdersSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#141414]/90 p-4">
        <div className="h-11 w-full animate-pulse rounded-xl bg-white/10 md:max-w-sm" />
        <div className="flex gap-2 overflow-x-auto">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={`filter-skeleton-${index}`} className="h-9 w-24 animate-pulse rounded-xl bg-white/10" />
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#141414]/90 p-4">
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={`row-skeleton-${index}`} className="h-12 animate-pulse rounded-lg bg-white/10" />
          ))}
        </div>
      </div>
    </div>
  );
}

function isOrderMatch(order: AdminOrderRecord, search: string, filter: OrderStatusFilter): boolean {
  const statusMatch = filter === "All" || order.orderStatus === filter;
  if (!statusMatch) {
    return false;
  }

  const trimmedSearch = search.trim().toLowerCase();
  if (!trimmedSearch) {
    return true;
  }

  return (
    order.orderNumber.toLowerCase().includes(trimmedSearch) ||
    order.customerName.toLowerCase().includes(trimmedSearch) ||
    order.phone.toLowerCase().includes(trimmedSearch)
  );
}

export default function OrdersManagement() {
  const { orders, loading, error, isConfigured, updatingOrderId, updateOrderStatus } = useOrders();
  const [activeFilter, setActiveFilter] = useState<OrderStatusFilter>("All");
  const [searchValue, setSearchValue] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRecord | null>(null);

  const filteredOrders = useMemo(
    () => orders.filter((order) => isOrderMatch(order, searchValue, activeFilter)),
    [activeFilter, orders, searchValue]
  );

  const selectedOrderWithFreshState = useMemo(() => {
    if (!selectedOrder) {
      return null;
    }

    return orders.find((order) => order.id === selectedOrder.id) ?? selectedOrder;
  }, [orders, selectedOrder]);

  const handleSelectOrder = (order: AdminOrderRecord) => {
    setSelectedOrder(order);
  };

  const handleUpdateStatus = async (nextStatus: OrderStatus) => {
    if (!selectedOrderWithFreshState) {
      return;
    }

    await updateOrderStatus(
      selectedOrderWithFreshState.id,
      selectedOrderWithFreshState.orderStatus,
      nextStatus
    );
  };

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">
          Orders management requires NEXT_PUBLIC_FIREBASE_* environment variables.
        </p>
      </section>
    );
  }

  if (loading) {
    return <OrdersSkeleton />;
  }

  return (
    <section className="space-y-4">
      {error ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
        <div className="flex flex-col gap-3">
          <OrderSearch value={searchValue} onChange={setSearchValue} />
          <OrderFilters activeFilter={activeFilter} onChange={setActiveFilter} />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141414]/92 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">Realtime Orders</p>
            <h2 className="mt-1 text-lg font-semibold text-white sm:text-xl">Orders Management</h2>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/70 sm:text-sm">
            Showing {filteredOrders.length} of {orders.length}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-lg font-medium text-white/85">No matching orders</p>
            <p className="mt-2 text-sm text-white/60">
              Try changing the status filter or search term.
            </p>
          </div>
        ) : (
          <OrderTable orders={filteredOrders} onSelectOrder={handleSelectOrder} />
        )}
      </div>

      <OrderDrawer
        key={selectedOrderWithFreshState?.id ?? "order-drawer"}
        order={selectedOrderWithFreshState}
        isUpdating={updatingOrderId === selectedOrderWithFreshState?.id}
        onClose={() => setSelectedOrder(null)}
        onUpdateStatus={handleUpdateStatus}
      />
    </section>
  );
}
