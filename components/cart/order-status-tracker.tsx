"use client";

import Link from "next/link";
import { useMemo } from "react";
import { normalizePhone } from "../../lib/order-tracking";
import { useOrderTracking } from "../../hooks/use-order-tracking";
import { useIsClient } from "../../hooks/use-is-client";
import OrderStatusCard from "../orders/OrderStatusCard";
import OrderDetailsDisclosure from "../orders/OrderDetailsDisclosure";
import OrderSummary from "../orders/OrderSummary";
import ContactActions from "../orders/ContactActions";
import LiveTrackingPanel from "../orders/LiveTrackingPanel";
import { useCustomerAuth } from "../../hooks/use-customer-auth";

type OrderStatusTrackerProps = {
  orderNumber: string;
  customerPhoneFilter?: string;
  searchNonce?: number;
};

export function OrderTrackerSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading order status">
      <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
      <div className="h-11 animate-pulse rounded-xl bg-white/5" />
      <div className="h-12 animate-pulse rounded-2xl bg-white/5" />
    </div>
  );
}

export default function OrderStatusTracker({
  orderNumber,
  customerPhoneFilter,
  searchNonce = 0,
}: OrderStatusTrackerProps) {
  const { order, loading, error, notFound, phoneMismatch, isConfigured, settings } = useOrderTracking(
    orderNumber,
    customerPhoneFilter,
    searchNonce
  );
  const isClient = useIsClient();
  const { user, openAuthDrawer } = useCustomerAuth();
  const getToken = useMemo(() => (user ? () => user.getIdToken() : null), [user]);

  if (isClient && !isConfigured) {
    return (
      <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-100">
        Order tracking is unavailable right now.
      </div>
    );
  }

  if (!isClient || loading) {
    return <OrderTrackerSkeleton />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-100">
        {error}
      </div>
    );
  }

  const normalizedFilter = normalizePhone(customerPhoneFilter ?? "");
  if (phoneMismatch || (order && normalizedFilter && normalizePhone(order.phone) !== normalizedFilter)) {
    return (
      <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-100">
        Phone number does not match this order.
      </div>
    );
  }

  if (!order || notFound) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
        <p className="text-lg font-semibold text-white">Order Not Found</p>
        <p className="mt-2 text-sm text-white/65">Check the order number, or start a fresh order.</p>
        <Link
          href="/menu"
          className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)]"
        >
          Browse Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-white/60">
          Order <span className="font-semibold text-white">#{order.orderNumber}</span>
        </p>
        <p className="text-xs text-white/45">{order.fulfilment === "pickup" ? "Pickup" : "Delivery"}</p>
      </div>

      <OrderStatusCard
        order={order}
        estimatedDeliveryMinutes={settings.estimatedDeliveryMinutes}
        estimatedPreparationMinutes={settings.estimatedPreparationMinutes}
      />

      {order.orderStatus === "Out for Delivery" && order.fulfilment === "delivery" ? (
        <LiveTrackingPanel orderId={order.id} getToken={getToken} onNeedLogin={() => openAuthDrawer()} allowDropPoint defaultOpen={Boolean(getToken)} />
      ) : null}

      <OrderSummary order={order} />

      <ContactActions
        supportPhone={settings.supportPhone}
        whatsappNumber={settings.whatsappNumber}
        orderNumber={order.orderNumber}
      />

      <OrderDetailsDisclosure order={order} includeSummary={false} />
    </div>
  );
}
