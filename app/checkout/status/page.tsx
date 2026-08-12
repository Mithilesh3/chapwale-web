"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Navbar from "../../../components/layout/navbar";
import Footer from "../../../components/layout/footer";
import OrderStatusTracker from "../../../components/cart/order-status-tracker";
import { NAVBAR_TOTAL_OFFSET_PX } from "../../../components/layout/navbar-constants";

type TrackFormErrors = {
  orderNumber?: string;
  phoneNumber?: string;
};

function normalizeOrderInput(value: string): string {
  return value.trim().toUpperCase();
}

function normalizePhoneInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 10);
}

function validateTrackingInputs(orderNumber: string, phoneNumber: string): TrackFormErrors {
  const errors: TrackFormErrors = {};
  const normalizedOrder = normalizeOrderInput(orderNumber);
  const normalizedPhone = normalizePhoneInput(phoneNumber);

  if (!normalizedOrder) {
    errors.orderNumber = "Order ID is required.";
  } else if (!/^[A-Z0-9-]{4,32}$/.test(normalizedOrder)) {
    errors.orderNumber = "Enter a valid Order ID (letters, numbers, hyphen).";
  }

  if (phoneNumber.trim().length > 0 && normalizedPhone.length !== 10) {
    errors.phoneNumber = "Enter a valid 10-digit phone number.";
  }

  return errors;
}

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
  const initialOrderNumber = normalizeOrderInput(searchParams.get("order") ?? "");

  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [trackingOrderNumber, setTrackingOrderNumber] = useState(initialOrderNumber);
  const [trackingPhoneNumber, setTrackingPhoneNumber] = useState("");
  const [searchNonce, setSearchNonce] = useState(initialOrderNumber ? 1 : 0);
  const [errors, setErrors] = useState<TrackFormErrors>({});

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors = validateTrackingInputs(orderNumber, phoneNumber);
    setErrors(nextErrors);
    if (nextErrors.orderNumber || nextErrors.phoneNumber) {
      return;
    }

    setTrackingOrderNumber(normalizeOrderInput(orderNumber));
    setTrackingPhoneNumber(normalizePhoneInput(phoneNumber));
    setSearchNonce((current) => current + 1);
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
                onChange={(event) => {
                  setOrderNumber(event.target.value.toUpperCase());
                  if (errors.orderNumber) {
                    setErrors((current) => ({ ...current, orderNumber: undefined }));
                  }
                }}
                placeholder="Order number (e.g. CW100001)"
                autoCapitalize="characters"
                className="h-11 rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
              />
              <label htmlFor="track-phone-number" className="sr-only">Phone number used in order</label>
              <input
                id="track-phone-number"
                value={phoneNumber}
                onChange={(event) => {
                  setPhoneNumber(event.target.value);
                  if (errors.phoneNumber) {
                    setErrors((current) => ({ ...current, phoneNumber: undefined }));
                  }
                }}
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

            {errors.orderNumber || errors.phoneNumber ? (
              <div className="mt-3 space-y-2">
                {errors.orderNumber ? (
                  <p className="rounded-xl border border-rose-400/40 bg-rose-500/12 px-3.5 py-2 text-sm text-rose-100">{errors.orderNumber}</p>
                ) : null}
                {errors.phoneNumber ? (
                  <p className="rounded-xl border border-rose-400/40 bg-rose-500/12 px-3.5 py-2 text-sm text-rose-100">{errors.phoneNumber}</p>
                ) : null}
              </div>
            ) : null}

            <div className="mt-6">
              <OrderStatusTracker
                orderNumber={trackingOrderNumber}
                customerPhoneFilter={trackingPhoneNumber}
                searchNonce={searchNonce}
              />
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
