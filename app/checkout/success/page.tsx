"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CheckCircle2, MapPin } from "lucide-react";
import Navbar from "../../../components/layout/navbar";
import Footer from "../../../components/layout/footer";
import { NAVBAR_TOTAL_OFFSET_PX } from "../../../components/layout/navbar-constants";
import { OrderTrackerSkeleton } from "../../../components/cart/order-status-tracker";
import OrderStatusCard from "../../../components/orders/OrderStatusCard";
import OrderSummary from "../../../components/orders/OrderSummary";
import OrderDetailsDisclosure from "../../../components/orders/OrderDetailsDisclosure";
import ContactActions, { contactButtonClass } from "../../../components/orders/ContactActions";
import { useOrderTracking } from "../../../hooks/use-order-tracking";
import { useIsClient } from "../../../hooks/use-is-client";
import { formatCurrency, type CustomerTrackedOrder } from "../../../lib/order-tracking";

const primaryButtonClass =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]";

function confirmationMessage(order: CustomerTrackedOrder): string {
  const firstName = order.customerName.split(" ")[0];
  const greeting = firstName && firstName !== "Customer" ? `Thanks, ${firstName}! ` : "Thank you! ";

  if (order.paymentMethod === "ONLINE" && order.paymentStatus === "PAID") {
    return `${greeting}Your payment of ${formatCurrency(order.grandTotal)} was successful.`;
  }

  if (order.paymentMethod === "COD") {
    return `${greeting}Please pay ${formatCurrency(order.grandTotal)} in cash on ${order.fulfilment === "pickup" ? "pickup" : "delivery"}.`;
  }

  return `${greeting}We have received your order.`;
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <section
        className="relative min-h-[70vh] bg-[#090909] px-4 pb-16 sm:px-6 lg:px-8"
        style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX + 24}px` }}
      >
        <div className="mx-auto w-full max-w-2xl space-y-3">{children}</div>
      </section>
      <Footer />
    </>
  );
}

function CheckoutSuccessContent() {
  const searchParams = useSearchParams();
  const orderNumber = (searchParams.get("order") ?? "").trim().toUpperCase();
  const isClient = useIsClient();
  const { order, loading, error, notFound, settings } = useOrderTracking(orderNumber);

  if (!orderNumber) {
    return (
      <PageShell>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
          <p className="text-lg font-semibold text-white">No order to show</p>
          <p className="mt-2 text-sm text-white/65">Track an existing order or start a new one.</p>
          <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
            <Link href="/checkout/status" className={contactButtonClass}>Track an Order</Link>
            <Link href="/menu" className={primaryButtonClass}>Browse Menu</Link>
          </div>
        </div>
      </PageShell>
    );
  }

  const isCancelled = order?.orderStatus === "Cancelled";

  return (
    <PageShell>
      <header className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-center sm:p-6">
        <span
          className={`mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full ${
            isCancelled ? "bg-red-500/15 text-red-300" : "bg-emerald-500/15 text-emerald-300"
          }`}
        >
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">{isCancelled ? "Order Update" : "Order Confirmed"}</h1>
        <p className="mt-2 text-sm text-white/60">Order number</p>
        <p className="text-2xl font-bold tracking-wide text-[#FFB07A] sm:text-3xl">#{orderNumber}</p>
        {order && !isCancelled ? <p className="mx-auto mt-3 max-w-md text-sm text-white/75">{confirmationMessage(order)}</p> : null}
      </header>

      {!isClient || loading ? (
        <OrderTrackerSkeleton />
      ) : error || notFound || !order ? (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-white/75">
          {error ?? "We could not load the live status for this order yet. Use Track Order below to check it."}
        </div>
      ) : (
        <>
          <OrderStatusCard
            order={order}
            estimatedDeliveryMinutes={settings.estimatedDeliveryMinutes}
            estimatedPreparationMinutes={settings.estimatedPreparationMinutes}
          />
          <OrderSummary order={order} />
        </>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Link href={`/checkout/status?order=${encodeURIComponent(orderNumber)}`} className={`${primaryButtonClass} col-span-2 sm:col-span-1`}>
          <MapPin className="h-4 w-4" aria-hidden="true" />
          Track Order
        </Link>
        <Link href="/menu" className={`${contactButtonClass} col-span-2 sm:col-span-1`}>
          Continue Ordering
        </Link>
      </div>
      <ContactActions supportPhone={settings.supportPhone} whatsappNumber={settings.whatsappNumber} orderNumber={orderNumber} />

      {order && isClient && !loading ? <OrderDetailsDisclosure order={order} includeSummary={false} /> : null}
    </PageShell>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <PageShell>
          <OrderTrackerSkeleton />
        </PageShell>
      }
    >
      <CheckoutSuccessContent />
    </Suspense>
  );
}
