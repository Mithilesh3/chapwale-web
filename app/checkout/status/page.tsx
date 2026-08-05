"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Navbar from "../../../components/layout/navbar";
import Footer from "../../../components/layout/footer";
import OrderStatusTracker from "../../../components/cart/order-status-tracker";
import { NAVBAR_TOTAL_OFFSET_PX } from "../../../components/layout/navbar-constants";

function PageSkeleton() {
  return (
    <>
      <Navbar />
      <section
        className="relative min-h-[75vh] bg-[#090909] px-4 pb-16 sm:px-6 lg:px-8"
        style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX}px` }}
      >
        <div className="mx-auto w-full max-w-4xl py-10">
          <article className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-8">
            <div className="h-7 w-52 animate-pulse rounded-lg bg-white/10" />
            <div className="mt-6 h-11 animate-pulse rounded-xl bg-white/10" />
            <div className="mt-3 h-11 animate-pulse rounded-xl bg-white/10" />
            <div className="mt-6 h-48 animate-pulse rounded-2xl bg-white/10" />
          </article>
        </div>
      </section>
      <Footer />
    </>
  );
}

function OrderStatusPageContent() {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get("order") ?? "");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [trackingOrderNumber, setTrackingOrderNumber] = useState(searchParams.get("order") ?? "");
  const [trackingPhoneNumber, setTrackingPhoneNumber] = useState("");

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTrackingOrderNumber(orderNumber.trim().toUpperCase());
    setTrackingPhoneNumber(phoneNumber);
  };

  return (
    <>
      <Navbar />
      <section
        className="relative min-h-[75vh] bg-[#090909] px-4 pb-16 sm:px-6 lg:px-8"
        style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX}px` }}
      >
        <div className="mx-auto w-full max-w-4xl py-10">
          <article className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-white/55">ChaapWale</p>
                <h1 className="mt-2 text-3xl font-bold text-white">Track Your Order</h1>
                <p className="mt-2 text-sm text-white/75">Get real-time status updates from kitchen to doorstep.</p>
              </div>
              <Link href="/menu" className="text-sm font-semibold text-[#FFB07A] transition hover:text-[#FF6B00]">
                Back to Menu
              </Link>
            </div>

            <form onSubmit={submit} className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <label htmlFor="track-order-number" className="sr-only">Order number</label>
              <input
                id="track-order-number"
                value={orderNumber}
                onChange={(event) => setOrderNumber(event.target.value.toUpperCase())}
                placeholder="Order number (e.g. CW100001)"
                autoCapitalize="characters"
                className="h-11 rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
              />
              <label htmlFor="track-phone-number" className="sr-only">Phone number used in order</label>
              <input
                id="track-phone-number"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                placeholder="Phone number used in order"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                className="h-11 rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
              />
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110"
              >
                Track
              </button>
            </form>

            <div className="mt-6">
              <OrderStatusTracker orderNumber={trackingOrderNumber} customerPhoneFilter={trackingPhoneNumber} />
            </div>
          </article>
        </div>
      </section>
      <Footer />
    </>
  );
}

export default function OrderStatusPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrderStatusPageContent />
    </Suspense>
  );
}
