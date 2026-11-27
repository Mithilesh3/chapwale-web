"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Bike, MapPin, SmartphoneNfc, Store } from "lucide-react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { useCart } from "../../hooks/use-cart";
import { NAVBAR_TOTAL_OFFSET_PX } from "../layout/navbar-constants";
import { db } from "../../lib/firebase";
import { findBestAutoApplyCoupon, validateCouponForCheckout } from "../../lib/coupon-validator";
import { type Coupon } from "../../lib/coupon";
import { useCustomerAuth } from "../../hooks/use-customer-auth";
import { formatAddressForDisplay } from "../../lib/addresses";
import { type CustomerAddress } from "../../types/address";
import { normalizeCheckoutPaymentMethod } from "../../lib/payment";

type OrderType = "pickup" | "delivery";
type PaymentMethod = "COD" | "ONLINE";

type PaymentAttemptStatus = "idle" | "failed" | "cancelled";

type CheckoutFormValues = {
  customerName: string;
  phoneNumber: string;
  deliveryAddress: string;
  landmark: string;
  deliveryInstructions: string;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
};

type CheckoutFormErrors = Partial<Record<keyof CheckoutFormValues, string>>;

type AppliedCoupon = {
  coupon: Coupon;
  discountAmount: number;
  source: "manual" | "auto";
};

type CheckoutToast = {
  message: string;
  kind: "success" | "error";
};

function normalizePaymentMethod(value: string): PaymentMethod {
  return normalizeCheckoutPaymentMethod(value);
}

type RazorpayOrderPayload = {
  id: string;
  amount: number;
  currency: string;
};

type RazorpaySuccessPayload = {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
};

class RazorpayFlowError extends Error {
  readonly code: "cancelled" | "failed";

  constructor(code: "cancelled" | "failed", message: string) {
    super(message);
    this.code = code;
    this.name = "RazorpayFlowError";
  }
}

type RazorpayCheckoutOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
  };
  handler: (response: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => void;
};

type RazorpayCheckoutInstance = {
  open: () => void;
  on: (event: string, callback: () => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayCheckoutInstance;
  }
}

const initialValues: CheckoutFormValues = {
  customerName: "",
  phoneNumber: "",
  deliveryAddress: "",
  landmark: "",
  deliveryInstructions: "",
  orderType: "delivery",
  paymentMethod: "COD",
};

// ---- Server order API ------------------------------------------------------------------
// Prices, availability, coupons and payments are verified by /api/orders/*; the browser only
// sends dish ids, portions and quantities.

type ServerQuoteLine = {
  menuItemId: string;
  name: string;
  portionId: string;
  portionLabel: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

type ServerProblem = { menuItemId: string; name: string; reason: string };

type ServerQuote = {
  lines: ServerQuoteLine[];
  problems: ServerProblem[];
  itemsTotal: number;
  discount: number;
  subtotal: number;
  gst: number;
  deliveryCharge: number;
  total: number;
  coupon: { code: string; title: string; valid: boolean; message: string } | null;
};

class OrderApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly problems: ServerProblem[] = [],
    readonly quote: ServerQuote | null = null
  ) {
    super(message);
    this.name = "OrderApiError";
  }
}

async function callOrderApi<T>(path: string, idToken: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    problems?: ServerProblem[];
    quote?: ServerQuote | null;
  };

  if (!response.ok) {
    throw new OrderApiError(data.error ?? "Unable to place your order right now.", response.status, data.problems ?? [], data.quote ?? null);
  }

  return data as T;
}

function loadRazorpayScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay is unavailable outside browser."));
  }

  if (window.Razorpay) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');

    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Unable to load Razorpay checkout.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Unable to load Razorpay checkout."));
    document.body.appendChild(script);
  });
}

async function openRazorpayCheckout(
  order: Pick<RazorpayOrderPayload, "id" | "amount" | "currency">,
  keyId: string,
  customerName: string,
  customerPhone: string
): Promise<RazorpaySuccessPayload> {
  if (!keyId) {
    throw new Error("Razorpay public key is missing.");
  }

  if (typeof window === "undefined" || !window.Razorpay) {
    throw new Error("Razorpay is unavailable right now.");
  }

  const RazorpayCheckout = window.Razorpay;

  if (!RazorpayCheckout) {
    throw new Error("Razorpay is unavailable right now.");
  }

  return new Promise((resolve, reject) => {
    let settled = false;

    const safeResolve = (value: RazorpaySuccessPayload) => {
      if (settled) {
        return;
      }

      settled = true;
      resolve(value);
    };

    const safeReject = (error: Error) => {
      if (settled) {
        return;
      }

      settled = true;
      reject(error);
    };

    const checkout = new RazorpayCheckout({
      key: keyId,
      amount: order.amount,
      currency: order.currency,
      name: "ChaapWale",
      description: "Order Payment",
      order_id: order.id,
      prefill: {
        name: customerName,
        contact: customerPhone,
      },
      theme: {
        color: "#FF6B00",
      },
      modal: {
        ondismiss: () => {
          safeReject(new RazorpayFlowError("cancelled", "Payment was cancelled."));
        },
      },
      handler: (response) => {
        safeResolve({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
      },
    });

    checkout.on("payment.failed", () => {
      safeReject(new RazorpayFlowError("failed", "Payment failed. Please try again."));
    });

    checkout.open();
  });
}

function customerIdForQuote(phone: string): string {
  return phone.replace(/\D/g, "").slice(0, 10);
}

function formatCurrency(value: number): string {
  return `₹${value.toFixed(2)}`;
}

function validate(values: CheckoutFormValues): CheckoutFormErrors {
  const errors: CheckoutFormErrors = {};

  if (!values.customerName.trim() || values.customerName.trim().length < 2) {
    errors.customerName = "Please enter a valid customer name.";
  }

  const normalizedPhone = values.phoneNumber.replace(/\D/g, "");
  if (!/^\d{10}$/.test(normalizedPhone)) {
    errors.phoneNumber = "Please enter a valid 10-digit phone number.";
  }

  if (values.orderType === "delivery" && !values.deliveryAddress.trim()) {
    errors.deliveryAddress = "Delivery address is required for delivery orders.";
  }

  if (values.deliveryInstructions.length > 250) {
    errors.deliveryInstructions = "Delivery instructions cannot exceed 250 characters.";
  }

  return errors;
}

export default function CheckoutForm() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading, user, profile, openAuthDrawer } = useCustomerAuth();
  const { items, subtotal, totalItems, clearCart, removeItem } = useCart();
  const [isHydrated, setIsHydrated] = useState(false);
  const [values, setValues] = useState<CheckoutFormValues>(initialValues);
  const [errors, setErrors] = useState<CheckoutFormErrors>({});
  const [submitMessage, setSubmitMessage] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [couponMessage, setCouponMessage] = useState("");
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [paymentAttemptStatus, setPaymentAttemptStatus] = useState<PaymentAttemptStatus>("idle");
  const [checkoutToast, setCheckoutToast] = useState<CheckoutToast | null>(null);
  const autoFilledDefaultAddressRef = useRef(false);
  const checkoutFormRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!checkoutToast) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setCheckoutToast(null);
    }, 3200);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [checkoutToast]);

  const discountAmount = useMemo(() => appliedCoupon?.discountAmount ?? 0, [appliedCoupon]);
  const discountedSubtotal = useMemo(
    () => Number(Math.max(0, subtotal - discountAmount).toFixed(2)),
    [discountAmount, subtotal]
  );
  const gst = useMemo(() => Number((discountedSubtotal * 0.05).toFixed(2)), [discountedSubtotal]);
  const grandTotal = useMemo(() => Number((discountedSubtotal + gst).toFixed(2)), [discountedSubtotal, gst]);

  // Server quote: trusted prices, availability and totals for the current cart.
  const cartPayload = useMemo(
    () =>
      items.map((item) => ({
        menuItemId: item.menuItemId || item.id,
        portionId: item.variantId ?? "single",
        quantity: item.quantity,
      })),
    [items]
  );
  const cartKey = useMemo(() => JSON.stringify(cartPayload), [cartPayload]);
  const [quote, setQuote] = useState<ServerQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const appliedCouponCode = appliedCoupon?.coupon.code ?? "";

  useEffect(() => {
    if (!isAuthenticated || !user || cartPayload.length === 0) {
      return;
    }

    let cancelled = false;
    const timeout = window.setTimeout(async () => {
      try {
        const idToken = await user.getIdToken();
        const data = await callOrderApi<{ quote: ServerQuote }>("/api/orders/quote", idToken, {
          items: cartPayload,
          couponCode: appliedCouponCode,
          phone: customerIdForQuote(values.phoneNumber),
        });
        if (!cancelled) {
          setQuote(data.quote);
          setQuoteError(null);
        }
      } catch (quoteFailure) {
        if (!cancelled) {
          setQuote(null);
          setQuoteError(quoteFailure instanceof Error ? quoteFailure.message : "Unable to check prices right now.");
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
    // cartKey stands in for cartPayload (stable string identity).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedCouponCode, cartKey, isAuthenticated, user, values.phoneNumber]);

  const activeQuote = items.length > 0 ? quote : null;
  const problemIds = useMemo(() => new Set((activeQuote?.problems ?? []).map((problem) => problem.menuItemId)), [activeQuote]);
  const hasProblems = problemIds.size > 0;

  const removeUnavailableItems = () => {
    for (const item of items) {
      if (problemIds.has(item.menuItemId || item.id)) {
        removeItem(item.id);
      }
    }
  };

  const handleChange = <K extends keyof CheckoutFormValues>(field: K, value: CheckoutFormValues[K]) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setSubmitMessage("");

    if (field === "paymentMethod") {
      setPaymentAttemptStatus("idle");
    }
  };

  const customerId = useMemo(() => values.phoneNumber.replace(/\D/g, ""), [values.phoneNumber]);

  useEffect(() => {
    if (!db || !isAuthenticated || !user?.uid) {
      return;
    }

    const firestore = db;
    const addressesQuery = query(
      collection(firestore, "customers", user.uid, "addresses"),
      orderBy("updatedAt", "desc")
    );

    const unsubscribe = onSnapshot(addressesQuery, (snapshot) => {
      const mapped = snapshot.docs.map((addressDoc) => {
        const data = addressDoc.data() as Record<string, unknown>;
        const legacyAddressParts = [
          typeof data.house === "string" ? data.house : "",
          typeof data.building === "string" ? data.building : "",
          typeof data.street === "string" ? data.street : "",
        ]
          .map((part) => part.trim())
          .filter(Boolean);

        const latitude =
          typeof data.latitude === "number"
            ? data.latitude
            : typeof data.latitude === "string" && data.latitude.trim().length > 0
              ? Number(data.latitude)
              : null;
        const longitude =
          typeof data.longitude === "number"
            ? data.longitude
            : typeof data.longitude === "string" && data.longitude.trim().length > 0
              ? Number(data.longitude)
              : null;

        return {
          id: addressDoc.id,
          uid: typeof data.uid === "string" ? data.uid : user.uid,
          label: data.label === "Work" || data.label === "Other" ? data.label : data.type === "Work" || data.type === "Other" ? data.type : "Home",
          fullAddress:
            typeof data.fullAddress === "string" && data.fullAddress.trim().length > 0
              ? data.fullAddress
              : legacyAddressParts.join(", "),
          landmark: typeof data.landmark === "string" ? data.landmark : "",
          city: typeof data.city === "string" ? data.city : "",
          state: typeof data.state === "string" ? data.state : "",
          pincode: typeof data.pincode === "string" ? data.pincode : "",
          latitude: Number.isFinite(latitude) ? latitude : null,
          longitude: Number.isFinite(longitude) ? longitude : null,
          isDefault: Boolean(data.isDefault),
          createdAt: null,
          updatedAt: null,
        } satisfies CustomerAddress;
      });

      const sorted = [...mapped].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
      const defaultAddress = sorted.find((address) => address.isDefault) ?? null;

      setSavedAddresses(sorted);

      if (defaultAddress && !autoFilledDefaultAddressRef.current) {
        autoFilledDefaultAddressRef.current = true;
        setSelectedAddressId(defaultAddress.id);
        setValues((previous) => ({
          ...previous,
          customerName: previous.customerName.trim().length > 0 ? previous.customerName : profile?.fullName ?? previous.customerName,
          phoneNumber: previous.phoneNumber.trim().length > 0 ? previous.phoneNumber : profile?.phone ?? previous.phoneNumber,
          deliveryAddress:
            previous.deliveryAddress.trim().length > 0
              ? previous.deliveryAddress
              : formatAddressForDisplay(defaultAddress),
          landmark: previous.landmark.trim().length > 0 ? previous.landmark : defaultAddress.landmark,
        }));
        return;
      }

      if (selectedAddressId && !sorted.some((address) => address.id === selectedAddressId)) {
        setSelectedAddressId(defaultAddress?.id ?? "");
      }
    });

    return unsubscribe;
  }, [isAuthenticated, profile?.fullName, profile?.phone, selectedAddressId, user?.uid]);

  const applySelectedAddress = (addressId: string) => {
    setSelectedAddressId(addressId);

    const selected = savedAddresses.find((address) => address.id === addressId);

    if (!selected) {
      return;
    }

    setValues((previous) => ({
      ...previous,
      customerName: previous.customerName,
      phoneNumber: previous.phoneNumber,
      deliveryAddress: formatAddressForDisplay(selected),
      landmark: selected.landmark,
    }));
  };

  useEffect(() => {
    if (!db || totalItems === 0 || appliedCoupon?.source === "manual") {
      return;
    }

    const firestore = db;

    let cancelled = false;

    const autoApply = async () => {
      const bestCoupon = await findBestAutoApplyCoupon(firestore, subtotal, customerId, items, user?.uid);
      if (cancelled) {
        return;
      }

      if (bestCoupon && bestCoupon.isValid && bestCoupon.coupon) {
        setAppliedCoupon({
          coupon: bestCoupon.coupon,
          discountAmount: bestCoupon.discountAmount,
          source: "auto",
        });
        setCouponMessage(`Best offer auto-applied: ${bestCoupon.coupon.code}`);
        return;
      }

      if (appliedCoupon?.source === "auto") {
        setAppliedCoupon(null);
      }
    };

    void autoApply();

    return () => {
      cancelled = true;
    };
  }, [appliedCoupon?.source, customerId, items, subtotal, totalItems, user?.uid]);

  const applyCoupon = async () => {
    if (!db) {
      setCouponMessage("Coupons are unavailable right now.");
      return;
    }

    try {
      setIsApplyingCoupon(true);
      const result = await validateCouponForCheckout({
        firestore: db,
        couponCode: couponInput,
        subtotal,
        customerId,
        customerUid: user?.uid,
        items,
      });

      if (!result.isValid || !result.coupon) {
        setAppliedCoupon(null);
        setCouponMessage(result.message);
        return;
      }

      setAppliedCoupon({
        coupon: result.coupon,
        discountAmount: result.discountAmount,
        source: "manual",
      });
      setCouponInput(result.coupon.codeNormalized);
      setCouponMessage(result.message);
    } catch {
      setCouponMessage("Unable to validate coupon right now.");
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponMessage("Coupon removed.");
  };

  const isCartEmpty = totalItems === 0;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isAuthenticated) {
      openAuthDrawer({ postLoginRedirect: "/checkout", preferredMethod: "phone" });
      setSubmitMessage("Please login to continue checkout.");
      return;
    }

    const nextErrors = validate(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0 || isCartEmpty) {
      if (isCartEmpty) {
        setSubmitMessage("Your cart is empty. Add items before placing an order.");
      }
      return;
    }

    if (hasProblems) {
      setSubmitMessage("Remove the unavailable items from your cart to continue.");
      return;
    }

    if (!user) {
      openAuthDrawer({ postLoginRedirect: "/checkout", preferredMethod: "phone" });
      return;
    }

    try {
      setIsSubmitting(true);
      setPaymentAttemptStatus("idle");

      const selectedPaymentMethod = normalizePaymentMethod(values.paymentMethod);
      const orderRequest = {
        items: cartPayload,
        couponCode: appliedCoupon?.coupon.code ?? "",
        customer: {
          customerName: values.customerName.trim(),
          phone: customerId,
          orderType: values.orderType,
          deliveryAddress: values.deliveryAddress.trim(),
          landmark: values.landmark.trim(),
          deliveryInstructions: values.deliveryInstructions.trim(),
          selectedAddressId: selectedAddressId || null,
        },
      };

      let placed: { orderNumber: string };

      if (selectedPaymentMethod === "ONLINE") {
        // 1) Server prices the cart and creates the Razorpay order for that exact amount.
        const payment = await callOrderApi<{
          razorpayOrderId: string;
          amount: number;
          currency: string;
          keyId: string;
          quote: ServerQuote;
        }>("/api/orders/payment", await user.getIdToken(), {
          items: cartPayload,
          couponCode: orderRequest.couponCode,
          phone: customerId,
        });
        setQuote(payment.quote);

        await loadRazorpayScript();
        const paymentResult = await openRazorpayCheckout(
          { id: payment.razorpayOrderId, amount: payment.amount, currency: payment.currency },
          payment.keyId,
          values.customerName.trim(),
          customerId
        );

        // 2) Server verifies the payment with Razorpay before writing a PAID order.
        placed = await callOrderApi<{ orderNumber: string }>("/api/orders", await user.getIdToken(true), {
          ...orderRequest,
          paymentMethod: "ONLINE",
          razorpay: {
            orderId: paymentResult.razorpayOrderId,
            paymentId: paymentResult.razorpayPaymentId,
            signature: paymentResult.razorpaySignature,
          },
        });
      } else {
        placed = await callOrderApi<{ orderNumber: string }>("/api/orders", await user.getIdToken(), {
          ...orderRequest,
          paymentMethod: "COD",
        });
      }

      const { orderNumber } = placed;
      clearCart();
      setSubmitMessage(`Order placed successfully. Your order number is ${orderNumber}.`);
      setValues(initialValues);
      setSelectedAddressId("");
      setAppliedCoupon(null);
      setCouponInput("");
      setCouponMessage("");
      setPaymentAttemptStatus("idle");
      router.push(`/checkout/success?order=${encodeURIComponent(orderNumber)}`);
    } catch (error) {
      if (error instanceof OrderApiError) {
        if (error.status === 401) {
          openAuthDrawer({ postLoginRedirect: "/checkout", preferredMethod: "phone" });
        }

        if (error.quote) {
          setQuote(error.quote);
        }

        if (error.status === 409 && appliedCoupon && error.quote?.coupon && !error.quote.coupon.valid) {
          setAppliedCoupon(null);
          setCouponMessage(error.quote.coupon.message);
        }

        if (error.status === 402) {
          setPaymentAttemptStatus("failed");
          setCheckoutToast({ message: "Payment could not be verified.", kind: "error" });
        }

        setSubmitMessage(
          error.status === 402
            ? `${error.message} If money was deducted, please contact the restaurant.`
            : error.message
        );
        return;
      }

      if (error instanceof RazorpayFlowError) {
        if (error.code === "cancelled") {
          setPaymentAttemptStatus("cancelled");
          setSubmitMessage("Payment was cancelled. Your cart is safe. Retry when you are ready.");
          setCheckoutToast({ message: "Payment cancelled. No order was created.", kind: "error" });
          return;
        }

        setPaymentAttemptStatus("failed");
        setSubmitMessage("Payment failed. Your cart is safe. Please retry payment.");
        setCheckoutToast({ message: "Payment failed. Please retry.", kind: "error" });
        return;
      }

      const selectedPaymentMethod = normalizePaymentMethod(values.paymentMethod);
      setPaymentAttemptStatus(selectedPaymentMethod === "ONLINE" ? "failed" : "idle");
      if (selectedPaymentMethod === "ONLINE") {
        setCheckoutToast({ message: "Payment failed. Please retry.", kind: "error" });
      }
      setSubmitMessage("Unable to place your order right now. Please try again in a moment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      className="relative bg-[#090909] px-4 pb-20 sm:px-6 lg:px-8"
      style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX + 32}px` }}
      aria-labelledby="checkout-title"
    >
      <div className="mx-auto grid w-full max-w-7xl gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <article className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-8">
          <div className="mb-6">
            <h1 id="checkout-title" className="text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
              Checkout
            </h1>
            <p className="mt-2 text-sm text-white/70 sm:text-base">
              Fill your details to complete your ChaapWale order.
            </p>
          </div>

          {isHydrated && !authLoading && !isAuthenticated ? (
            <div className="mb-5 rounded-2xl border border-white/10 bg-[#121212] p-4">
              <p className="text-sm text-white/80">Login is required to place your order.</p>
              <button
                type="button"
                onClick={() => openAuthDrawer({ postLoginRedirect: "/checkout", preferredMethod: "phone" })}
                className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white sm:w-auto"
              >
                Login to Continue
              </button>
            </div>
          ) : null}

          <form ref={checkoutFormRef} onSubmit={handleSubmit} className="space-y-6" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-2 sm:col-span-2">
                <span className="text-sm font-medium text-white">Customer Name</span>
                <input
                  value={values.customerName}
                  onChange={(event) => handleChange("customerName", event.target.value)}
                  placeholder={profile?.fullName ? profile.fullName : "Your full name"}
                  className="w-full rounded-xl border border-white/15 bg-[#101010] px-4 py-2.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
                  aria-invalid={Boolean(errors.customerName)}
                />
                {errors.customerName ? <span className="text-xs text-[#FF8A80]">{errors.customerName}</span> : null}
              </label>

              <label className="space-y-2 sm:col-span-2">
                <span className="text-sm font-medium text-white">Phone Number</span>
                <input
                  value={values.phoneNumber}
                  onChange={(event) => handleChange("phoneNumber", event.target.value)}
                  placeholder={profile?.phone ? profile.phone : "10-digit phone number"}
                  inputMode="numeric"
                  className="w-full rounded-xl border border-white/15 bg-[#101010] px-4 py-2.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
                  aria-invalid={Boolean(errors.phoneNumber)}
                />
                {errors.phoneNumber ? <span className="text-xs text-[#FF8A80]">{errors.phoneNumber}</span> : null}
              </label>

              {savedAddresses.length > 0 ? (
                <div className="space-y-2 sm:col-span-2">
                  <p className="text-sm font-medium text-white">Saved Addresses</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {savedAddresses.map((address) => {
                      const active = selectedAddressId === address.id;

                      return (
                        <button
                          key={address.id}
                          type="button"
                          onClick={() => applySelectedAddress(address.id)}
                          className={`rounded-2xl border p-3 text-left transition duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] ${
                            active
                              ? "border-[#FF6B00]/70 bg-[#FF6B00]/12 shadow-[0_10px_22px_rgba(255,107,0,0.18)]"
                              : "border-white/12 bg-[#101010] hover:border-[#FF6B00]/50"
                          }`}
                        >
                          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                            <MapPin className="h-4 w-4" aria-hidden="true" />
                            {address.label}
                            {address.isDefault ? (
                              <span className="rounded-full border border-emerald-300/40 bg-emerald-400/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-100">
                                Default
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-1 line-clamp-2 text-xs text-white/70">{formatAddressForDisplay(address)}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <fieldset className="space-y-2 sm:col-span-2">
                <legend className="text-sm font-medium text-white">Order Type</legend>
                <div className="grid grid-cols-2 gap-3">
                  <label className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm text-white transition ${values.orderType === "pickup" ? "border-[#FF6B00]/70 bg-[#FF6B00]/10" : "border-white/15 bg-[#101010]"}`}>
                    <input
                      type="radio"
                      name="orderType"
                      checked={values.orderType === "pickup"}
                      onChange={() => handleChange("orderType", "pickup")}
                    />
                    <Store className="h-4 w-4" aria-hidden="true" />
                    Pickup
                  </label>
                  <label className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm text-white transition ${values.orderType === "delivery" ? "border-[#FF6B00]/70 bg-[#FF6B00]/10" : "border-white/15 bg-[#101010]"}`}>
                    <input
                      type="radio"
                      name="orderType"
                      checked={values.orderType === "delivery"}
                      onChange={() => handleChange("orderType", "delivery")}
                    />
                    <Bike className="h-4 w-4" aria-hidden="true" />
                    Delivery
                  </label>
                </div>
              </fieldset>

              <label className="space-y-2 sm:col-span-2">
                <span className="text-sm font-medium text-white">Delivery Address</span>
                <textarea
                  value={values.deliveryAddress}
                  onChange={(event) => handleChange("deliveryAddress", event.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-white/15 bg-[#101010] px-4 py-2.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
                  aria-invalid={Boolean(errors.deliveryAddress)}
                />
                {errors.deliveryAddress ? <span className="text-xs text-[#FF8A80]">{errors.deliveryAddress}</span> : null}
              </label>

              <label className="space-y-2 sm:col-span-1">
                <span className="text-sm font-medium text-white">Landmark</span>
                <input
                  value={values.landmark}
                  onChange={(event) => handleChange("landmark", event.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#101010] px-4 py-2.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
                />
              </label>

              <label className="space-y-2 sm:col-span-1">
                <span className="text-sm font-medium text-white">Delivery Instructions</span>
                <textarea
                  value={values.deliveryInstructions}
                  onChange={(event) => handleChange("deliveryInstructions", event.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-white/15 bg-[#101010] px-4 py-2.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
                  aria-invalid={Boolean(errors.deliveryInstructions)}
                />
                {errors.deliveryInstructions ? (
                  <span className="text-xs text-[#FF8A80]">{errors.deliveryInstructions}</span>
                ) : null}
              </label>

              <fieldset className="space-y-2 sm:col-span-2">
                <legend className="text-sm font-medium text-white">Payment Method</legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm text-white transition ${values.paymentMethod === "COD" ? "border-[#FF6B00]/70 bg-[#FF6B00]/10" : "border-white/15 bg-[#101010]"}`}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={values.paymentMethod === "COD"}
                      onChange={() => handleChange("paymentMethod", "COD")}
                    />
                    <Banknote className="h-4 w-4" aria-hidden="true" />
                    Cash On Delivery
                  </label>
                  <label className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm text-white transition ${values.paymentMethod === "ONLINE" ? "border-[#FF6B00]/70 bg-[#FF6B00]/10" : "border-white/15 bg-[#101010]"}`}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={values.paymentMethod === "ONLINE"}
                      onChange={() => handleChange("paymentMethod", "ONLINE")}
                    />
                    <SmartphoneNfc className="h-4 w-4" aria-hidden="true" />
                    Online Payment (Razorpay)
                  </label>
                </div>
              </fieldset>
            </div>

            {submitMessage ? (
              <p className="rounded-xl border border-[#FF6B00]/40 bg-[#FF6B00]/10 px-4 py-3 text-sm text-white/90">
                {submitMessage}
              </p>
            ) : null}

            {values.paymentMethod === "ONLINE" && paymentAttemptStatus !== "idle" ? (
              <button
                type="button"
                onClick={() => {
                  setSubmitMessage("");
                  setPaymentAttemptStatus("idle");
                  checkoutFormRef.current?.requestSubmit();
                }}
                disabled={isSubmitting || isCartEmpty || !isAuthenticated}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Retry Payment
              </button>
            ) : null}

            <button
              type="submit"
              disabled={isCartEmpty || isSubmitting || !isAuthenticated || hasProblems}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />
                  Processing...
                </span>
              ) : "Place Order"}
            </button>
          </form>
        </article>

        <aside className="h-fit rounded-3xl border border-white/10 bg-white/5 p-5 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-8">
          <h2 className="text-2xl font-semibold text-white">Order Summary</h2>

          <div className="mt-4 rounded-xl border border-white/10 bg-[#101010] p-3">
            <p className="text-sm font-medium text-white">Coupon Code</p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
              <input
                value={couponInput}
                onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
                placeholder="Enter coupon"
                className="min-h-12 w-full rounded-lg border border-white/15 bg-[#0d0d0d] px-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#FF6B00]"
              />
              <button
                type="button"
                onClick={applyCoupon}
                disabled={isApplyingCoupon || isSubmitting || isCartEmpty}
                className="min-h-12 rounded-lg border border-white/20 px-3 text-sm font-semibold text-white transition hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isApplyingCoupon ? "Applying..." : "Apply"}
              </button>
              <button
                type="button"
                onClick={removeCoupon}
                disabled={!appliedCoupon}
                className="min-h-12 rounded-lg border border-white/20 px-3 text-sm font-semibold text-white transition hover:border-red-300 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Remove
              </button>
            </div>
            {couponMessage ? <p className="mt-2 text-xs text-white/70">{couponMessage}</p> : null}
          </div>

          {hasProblems ? (
            <div className="mt-4 rounded-xl border border-red-500/45 bg-red-500/10 p-3 text-sm text-red-100" role="alert">
              <p className="font-semibold">Some items are no longer available</p>
              <ul className="mt-1 list-disc pl-5 text-red-100/90">
                {(activeQuote?.problems ?? []).map((problem) => (
                  <li key={problem.menuItemId}>{problem.name} — out of stock</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={removeUnavailableItems}
                className="mt-2 inline-flex min-h-10 items-center rounded-lg border border-red-300/50 px-3 text-xs font-semibold text-red-50 hover:bg-red-500/20"
              >
                Remove unavailable items
              </button>
            </div>
          ) : null}

          <div className="mt-5 space-y-3">
            {items.length > 0 ? (
              items.map((item) => {
                const serverLine = activeQuote?.lines.find(
                  (line) => line.menuItemId === (item.menuItemId || item.id) && line.portionId === (item.variantId ?? "single")
                );
                const unavailable = problemIds.has(item.menuItemId || item.id);
                const lineTotal = serverLine ? serverLine.lineTotal : item.unitPrice * item.quantity;

                return (
                  <div key={item.id} className={`flex items-center justify-between gap-3 text-sm ${unavailable ? "text-red-200" : "text-white/80"}`}>
                    <p className="truncate">
                      {item.name}
                      {item.variantLabel && item.variantLabel !== "Single" ? ` (${item.variantLabel})` : ""} x{item.quantity}
                      {unavailable ? <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">Out of stock</span> : null}
                    </p>
                    <p className="shrink-0">{unavailable ? "—" : formatCurrency(lineTotal)}</p>
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-white/65">Your cart is empty.</p>
            )}
          </div>

          <div className="mt-6 space-y-2 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between text-sm text-white/80">
              <span>Subtotal</span>
              <span>{formatCurrency(activeQuote ? activeQuote.itemsTotal : subtotal)}</span>
            </div>
            {(activeQuote ? activeQuote.discount : discountAmount) > 0 ? (
              <div className="flex items-center justify-between text-sm text-emerald-200">
                <span>Savings{appliedCoupon ? ` (${appliedCoupon.coupon.code})` : ""}</span>
                <span>-{formatCurrency(activeQuote ? activeQuote.discount : discountAmount)}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between text-sm text-white/80">
              <span>GST (5%)</span>
              <span>{formatCurrency(activeQuote ? activeQuote.gst : gst)}</span>
            </div>
            <div className="flex items-center justify-between text-base font-semibold text-white">
              <span>Grand Total</span>
              <span>{formatCurrency(activeQuote ? activeQuote.total : grandTotal)}</span>
            </div>
            {!activeQuote && items.length > 0 ? (
              <p className="text-xs text-white/45">
                {quoteError && isAuthenticated ? quoteError : "Final prices are confirmed when you sign in and place the order."}
              </p>
            ) : null}
          </div>
        </aside>
      </div>
      {checkoutToast ? (
        <div className="pointer-events-none fixed bottom-5 left-4 right-4 z-50 sm:left-auto sm:right-5">
          <div
            className={`ml-auto max-w-md rounded-xl border px-4 py-3 text-sm font-medium text-white shadow-[0_12px_30px_rgba(0,0,0,0.35)] ${
              checkoutToast.kind === "error"
                ? "border-red-400/40 bg-red-500/15"
                : "border-emerald-400/40 bg-emerald-500/15"
            }`}
            role="status"
            aria-live="polite"
          >
            {checkoutToast.message}
          </div>
        </div>
      ) : null}
    </section>
  );
}
