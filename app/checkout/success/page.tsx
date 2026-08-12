"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Timestamp, doc, onSnapshot } from "firebase/firestore";
import Navbar from "../../../components/layout/navbar";
import Footer from "../../../components/layout/footer";
import { NAVBAR_TOTAL_OFFSET_PX } from "../../../components/layout/navbar-constants";
import OrderStatusTracker from "../../../components/cart/order-status-tracker";
import { db } from "../../../lib/firebase";
import { readStoredPaymentMethod } from "../../../lib/payment";

type SuccessOrder = {
  orderNumber: string;
  paymentStatus: string;
  paymentMethod: string;
  paymentGateway: string | null;
  transactionId: string | null;
  amountPaid: number;
  total: number;
  orderStatus: string;
};

function parseNumber(value: unknown): number {
  const next = Number(value);
  return Number.isFinite(next) ? next : 0;
}

function parseDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  return null;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function PageSkeleton() {
  return (
    <>
      <Navbar />
      <section
        className="relative min-h-[70vh] bg-[#090909] px-4 pb-16 sm:px-6 lg:px-8"
        style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX}px` }}
      >
        <div className="mx-auto flex w-full max-w-3xl items-center justify-center py-12">
          <article className="w-full rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-10">
            <div className="h-7 w-56 animate-pulse rounded-lg bg-white/10" />
            <div className="mt-4 h-4 w-full animate-pulse rounded bg-white/10" />
            <div className="mt-6 h-32 animate-pulse rounded-2xl bg-white/10" />
          </article>
        </div>
      </section>
      <Footer />
    </>
  );
}

function CheckoutSuccessContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order") ?? "";
  const [resolvedOrderNumber, setResolvedOrderNumber] = useState("");
  const [orderData, setOrderData] = useState<SuccessOrder | null>(null);

  useEffect(() => {
    if (!db || !orderNumber) {
      return;
    }

    const unsubscribe = onSnapshot(
      doc(db, "orders", orderNumber),
      (snapshot) => {
        setResolvedOrderNumber(orderNumber);

        if (!snapshot.exists()) {
          setOrderData(null);
          return;
        }

        const data = snapshot.data() as Record<string, unknown>;
        const paymentStatus = typeof data.paymentStatus === "string" ? data.paymentStatus : "PENDING";
        const total = parseNumber(data.total ?? data.grandTotal);
        const paidAt = parseDate(data.paidAt);
        const transactionId =
          typeof data.razorpayPaymentId === "string"
            ? data.razorpayPaymentId
            : typeof data.paymentId === "string"
              ? data.paymentId
              : null;

        setOrderData({
          orderNumber:
            typeof data.orderNumber === "string" && data.orderNumber.trim().length > 0
              ? data.orderNumber
              : orderNumber,
          paymentStatus,
          paymentMethod: readStoredPaymentMethod(data.paymentMethod),
          paymentGateway: typeof data.paymentGateway === "string" ? data.paymentGateway : null,
          transactionId,
          amountPaid: paymentStatus.toUpperCase() === "PAID" && paidAt ? total : 0,
          total,
          orderStatus: typeof data.orderStatus === "string" ? data.orderStatus : "PENDING",
        });
      },
      () => {
        setResolvedOrderNumber(orderNumber);
        setOrderData(null);
      }
    );

    return unsubscribe;
  }, [orderNumber]);

  const loading = Boolean(db && orderNumber) && resolvedOrderNumber !== orderNumber;
  const activeOrderData = resolvedOrderNumber === orderNumber ? orderData : null;
  const isOnlinePayment = activeOrderData?.paymentMethod.toUpperCase() === "ONLINE";

  return (
    <>
      <Navbar />
      <section
        className="relative min-h-[70vh] bg-[#090909] px-4 pb-16 sm:px-6 lg:px-8"
        style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX}px` }}
      >
        <div className="mx-auto flex w-full max-w-3xl items-center justify-center py-12">
          <article className="w-full rounded-3xl border border-white/10 bg-white/5 p-6 text-center shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-10">
            <p className="text-xs uppercase tracking-[0.18em] text-white/55">
              {isOnlinePayment ? "Payment Success" : "Order Received"}
            </p>
            <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">Order Confirmed</h1>
            <p className="mt-3 text-sm text-white/75 sm:text-base">
              {isOnlinePayment
                ? "Thank you for ordering with ChaapWale. Your payment was successful."
                : "Thank you for ordering with ChaapWale. Your order is placed and payment is pending."}
            </p>
            {orderNumber ? (
              <p className="mt-5 rounded-xl border border-[#FF6B00]/40 bg-[#FF6B00]/10 px-4 py-3 text-sm font-semibold text-white">
                Order Number: {orderNumber}
              </p>
            ) : null}

            {loading ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-[#111111] p-4 text-left text-sm text-white/70">
                Loading payment details...
              </div>
            ) : activeOrderData ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-[#111111] p-4 text-left">
                <div className="grid grid-cols-1 gap-2 text-sm text-white/85 sm:grid-cols-2">
                  <p>
                    <span className="text-white/55">Payment Status:</span> {activeOrderData.paymentStatus}
                  </p>
                  <p>
                    <span className="text-white/55">Payment Method:</span> {activeOrderData.paymentMethod}
                  </p>
                  <p>
                    <span className="text-white/55">Transaction ID:</span> {activeOrderData.transactionId ?? "-"}
                  </p>
                  <p>
                    <span className="text-white/55">Amount Paid:</span> {formatCurrency(activeOrderData.amountPaid)}
                  </p>
                  <p>
                    <span className="text-white/55">Order Status:</span> {activeOrderData.orderStatus}
                  </p>
                  <p>
                    <span className="text-white/55">Amount Total:</span> {formatCurrency(activeOrderData.total)}
                  </p>
                </div>

                <p className="mt-3 text-sm font-semibold text-white/90">
                  {isOnlinePayment ? "Payment Successful" : "Payment Pending"}
                </p>
              </div>
            ) : null}

            {orderNumber ? (
              <div className="mt-6 text-left">
                <OrderStatusTracker orderNumber={orderNumber} />
              </div>
            ) : null}

            <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-center">
              {orderNumber ? (
                <Link
                  href={`/checkout/status?order=${encodeURIComponent(orderNumber)}`}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
                >
                  Open Full Tracking
                </Link>
              ) : null}
              <Link
                href="/menu"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110"
              >
                Continue Ordering
              </Link>
              <Link
                href="/"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
              >
                Back to Home
              </Link>
            </div>
          </article>
        </div>
      </section>
      <Footer />
    </>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CheckoutSuccessContent />
    </Suspense>
  );
}
