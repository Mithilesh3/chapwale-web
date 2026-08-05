"use client";

import Link from "next/link";
import { useMemo } from "react";
import EstimatedDelivery from "../orders/EstimatedDelivery";
import OrderSummary from "../orders/OrderSummary";
import OrderTimeline from "../orders/OrderTimeline";
import PaymentSummary from "../orders/PaymentSummary";
import { normalizePhone } from "../../lib/order-tracking";
import { useOrderTracking } from "../../hooks/use-order-tracking";

type OrderStatusTrackerProps = {
  orderNumber: string;
  customerPhoneFilter?: string;
};

function normalizeContactNumber(value: string): string {
  return value.replace(/\D/g, "");
}

export default function OrderStatusTracker({ orderNumber, customerPhoneFilter }: OrderStatusTrackerProps) {
  const { order, loading, error, notFound, phoneMismatch, isConfigured, settings } = useOrderTracking(
    orderNumber,
    customerPhoneFilter
  );

  const supportPhoneDigits = useMemo(
    () => normalizeContactNumber(settings.supportPhone),
    [settings.supportPhone]
  );
  const whatsappDigits = useMemo(
    () => normalizeContactNumber(settings.whatsappNumber),
    [settings.whatsappNumber]
  );

  if (!isConfigured) {
    return (
      <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-100">
        Order tracking is unavailable right now.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-white/70">
        Tracking order in real time...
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
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-center">
        <p className="text-lg font-semibold text-white">No Active Orders</p>
        <p className="mt-2 text-sm text-white/65">Start a fresh order to see live tracking updates.</p>
        <Link
          href="/menu"
          className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 text-sm font-semibold text-white"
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
    <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-4">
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
          className="inline-flex h-9 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
        >
          Restaurant Contact
        </Link>
        <a
          href={supportPhoneDigits ? `tel:${supportPhoneDigits}` : "/#contact"}
          className="inline-flex h-9 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
        >
          Call
        </a>
        <a
          href={whatsappDigits ? `https://wa.me/${whatsappDigits}` : "https://wa.me/919999999999"}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
        >
          WhatsApp
        </a>
      </div>
    </div>
  );
}
