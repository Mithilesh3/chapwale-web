"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "../../../components/layout/navbar";
import Footer from "../../../components/layout/footer";
import { NAVBAR_TOTAL_OFFSET_PX } from "../../../components/layout/navbar-constants";
import { useCustomerAuth } from "../../../hooks/use-customer-auth";
import { useMyOrders } from "../../../hooks/use-my-orders";
import {
  formatCurrency,
  formatOrderDate,
  isPendingOrder,
} from "../../../lib/my-orders";
import OrdersSkeleton from "../../../components/my-orders/orders-skeleton";
import OrderStatusBadge from "../../../components/my-orders/order-status-badge";
import OrderTimeline from "../../../components/my-orders/order-timeline";

export default function MyOrderDetailsPage() {
  const params = useParams<{ orderNumber: string }>();
  const router = useRouter();
  const { loading: authLoading, isAuthenticated, user, openAuthDrawer } = useCustomerAuth();
  const redirectOpenedRef = useRef(false);
  const {
    orders,
    loading,
    error,
    actionError,
    actionMessage,
    cancellingOrderId,
    reorderingOrderId,
    cancelOrder,
    reorder,
  } = useMyOrders(user?.uid ?? null);

  useEffect(() => {
    if (authLoading || isAuthenticated || redirectOpenedRef.current) {
      return;
    }

    redirectOpenedRef.current = true;
    openAuthDrawer({ preferredMethod: "phone", postLoginRedirect: `/my-orders/${params.orderNumber}` });
    router.replace("/");
  }, [authLoading, isAuthenticated, openAuthDrawer, params.orderNumber, router]);

  const orderNumber = decodeURIComponent(params.orderNumber ?? "");

  const order = useMemo(
    () => orders.find((entry) => entry.orderNumber.toUpperCase() === orderNumber.toUpperCase()) ?? null,
    [orderNumber, orders]
  );

  if (loading || authLoading || !isAuthenticated) {
    return (
      <>
        <Navbar />
        <section className="relative min-h-[70vh] bg-[#090909] px-4 pb-16 sm:px-6 lg:px-8" style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX}px` }}>
          <div className="mx-auto w-full max-w-5xl py-10">
            <OrdersSkeleton />
          </div>
        </section>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <section className="relative min-h-[70vh] bg-[#090909] px-4 pb-16 sm:px-6 lg:px-8" style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX}px` }}>
        <div className="mx-auto w-full max-w-5xl py-10">
          <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-3xl font-bold text-white">Order Details</h1>
                <p className="mt-2 text-sm text-white/70">Detailed view for your order timeline and billing.</p>
              </div>
              <Link href="/my-orders" className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:border-[#FF6B00]">
                Back to My Orders
              </Link>
            </div>

            {error ? <p className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-100">{error}</p> : null}
            {actionError ? <p className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-100">{actionError}</p> : null}
            {actionMessage ? <p className="mt-4 rounded-xl border border-emerald-300/40 bg-emerald-500/12 px-4 py-3 text-sm text-emerald-100">{actionMessage}</p> : null}

            {!order ? (
              <div className="mt-6 rounded-2xl border border-dashed border-white/20 bg-[#121212] px-5 py-8 text-center">
                <p className="text-lg font-semibold text-white">Order not found</p>
                <p className="mt-2 text-sm text-white/65">This order might not belong to your account, or it may not exist.</p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="rounded-2xl border border-white/10 bg-[#121212] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-white/50">Order Number</p>
                      <p className="mt-1 text-lg font-semibold text-white">{order.orderNumber}</p>
                      <p className="mt-1 text-xs text-white/60">{formatOrderDate(order.createdAt)}</p>
                    </div>
                    <OrderStatusBadge status={order.orderStatus} />
                  </div>
                </div>

                <OrderTimeline currentStatus={order.orderStatus} />

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <section className="rounded-2xl border border-white/10 bg-[#121212] p-4">
                    <h2 className="text-base font-semibold text-white">Customer Details</h2>
                    <p className="mt-3 text-sm text-white/80">Name: {order.customerName}</p>
                    <p className="mt-1 text-sm text-white/80">Phone: {order.phone || "-"}</p>
                    <p className="mt-1 text-sm text-white/80">Delivery Address: {order.deliveryAddress || "-"}</p>
                  </section>

                  <section className="rounded-2xl border border-white/10 bg-[#121212] p-4">
                    <h2 className="text-base font-semibold text-white">Payment</h2>
                    <p className="mt-3 text-sm text-white/80">Method: {order.paymentMethod.toUpperCase() || "-"}</p>
                    <p className="mt-1 text-sm text-white/80">Status: {order.paymentStatus}</p>
                    <p className="mt-1 text-sm text-white/80">Subtotal: {formatCurrency(order.subtotal)}</p>
                    <p className="mt-1 text-sm text-white/80">GST: {formatCurrency(order.gst)}</p>
                    <p className="mt-1 text-sm text-white/80">Delivery Charges: {formatCurrency(order.deliveryCharge)}</p>
                    <p className="mt-2 text-base font-semibold text-white">Grand Total: {formatCurrency(order.grandTotal)}</p>
                  </section>
                </div>

                <section className="rounded-2xl border border-white/10 bg-[#121212] p-4">
                  <h2 className="text-base font-semibold text-white">Items</h2>
                  {order.items.length === 0 ? (
                    <p className="mt-3 text-sm text-white/70">No items available for this order.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {order.items.map((item) => (
                        <li key={`${order.id}-${item.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80">
                          <span className="truncate">{item.name}</span>
                          <span className="shrink-0">x{item.quantity} • {formatCurrency(item.price * item.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <div className="flex flex-wrap gap-2">
                  {isPendingOrder(order.orderStatus) ? (
                    <button
                      type="button"
                      onClick={() => {
                        void cancelOrder(order);
                      }}
                      disabled={cancellingOrderId === order.id || reorderingOrderId === order.id}
                      className="inline-flex h-10 items-center justify-center rounded-xl border border-rose-300/45 px-4 text-sm font-semibold text-rose-100 transition hover:border-rose-200 disabled:opacity-60"
                    >
                      {cancellingOrderId === order.id ? "Cancelling..." : "Cancel Order"}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={async () => {
                      const result = await reorder(order);
                      if (result.addedItems > 0) {
                        router.push("/checkout");
                      }
                    }}
                    disabled={reorderingOrderId === order.id || cancellingOrderId === order.id}
                    className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
                  >
                    {reorderingOrderId === order.id ? "Adding..." : "Order Again"}
                  </button>

                  <Link
                    href="/checkout"
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 text-sm font-semibold text-white"
                  >
                    Go to Checkout
                  </Link>
                </div>
              </div>
            )}
          </article>
        </div>
      </section>
      <Footer />
    </>
  );
}
