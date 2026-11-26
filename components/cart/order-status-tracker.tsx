"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { MessageCircleMore, Phone, Store } from "lucide-react";
import EstimatedDelivery from "../orders/EstimatedDelivery";
import OrderSummary from "../orders/OrderSummary";
import OrderTimeline from "../orders/OrderTimeline";
import PaymentSummary from "../orders/PaymentSummary";
import { normalizePhone } from "../../lib/order-tracking";
import { useOrderTracking } from "../../hooks/use-order-tracking";

type OrderStatusTrackerProps = {
  orderNumber: string;
  customerPhoneFilter?: string;
  searchNonce?: number;
};

function normalizeContactNumber(value: string): string {
  return value.replace(/\D/g, "");
}

const subscribeNoop = () => () => {};

// false during server render and hydration, true afterwards. Firebase only exists in the
// browser, so tracking state must not be rendered until then (avoids a hydration mismatch).
function useIsClient(): boolean {
  return useSyncExternalStore(subscribeNoop, () => true, () => false);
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

  const supportPhoneDigits = useMemo(
    () => normalizeContactNumber(settings.supportPhone),
    [settings.supportPhone]
  );
  const whatsappDigits = useMemo(
    () => normalizeContactNumber(settings.whatsappNumber),
    [settings.whatsappNumber]
  );
  const isClient = useIsClient();

  if (isClient && !isConfigured) {
    return (
      <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-100">
        Order tracking is unavailable right now.
      </div>
    );
  }

  if (!isClient || loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-white/70">
        <div className="h-5 w-44 animate-pulse rounded bg-white/10" />
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="h-16 animate-pulse rounded-xl bg-white/10" />
          <div className="h-16 animate-pulse rounded-xl bg-white/10" />
          <div className="h-16 animate-pulse rounded-xl bg-white/10" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-100">
        {error}
      </div>
    );
  }

  if (phoneMismatch) {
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
        <p className="mt-2 text-sm text-white/65">Start a fresh order to see live tracking updates.</p>
        <Link
          href="/menu"
          className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)]"
        >
          Browse Menu
        </Link>
      </div>
    );
  }

  const normalizedFilter = normalizePhone(customerPhoneFilter ?? "");
  if (normalizedFilter && normalizePhone(order.phone) !== normalizedFilter) {
    return (
      <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-100">
        Phone number does not match this order.
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-5">
      <EstimatedDelivery order={order} estimatedDeliveryMinutes={settings.estimatedDeliveryMinutes} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <OrderTimeline order={order} />
        <div className="space-y-4">
          <PaymentSummary order={order} />
          <OrderSummary order={order} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/#contact"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
        >
          <Store className="h-3.5 w-3.5" aria-hidden="true" />
          Restaurant Contact
        </Link>
        <a
          href={supportPhoneDigits ? `tel:${supportPhoneDigits}` : "/#contact"}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
        >
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          Call
        </a>
        <a
          href={whatsappDigits ? `https://wa.me/${whatsappDigits}` : "https://wa.me/919278309911"}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
        >
          <MessageCircleMore className="h-3.5 w-3.5" aria-hidden="true" />
          WhatsApp
        </a>
      </div>
    </div>
  );
}
