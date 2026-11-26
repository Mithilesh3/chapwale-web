"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Bike, MapPin, SmartphoneNfc, Store } from "lucide-react";
import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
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
type PaymentStatus = "PENDING" | "PAID" | "FAILED";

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

type OrderWriteResult = {
  orderNumber: string;
};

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
  receipt: string;
  status: string;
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

function getRazorpayKeyId(): string {
  return process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "";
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

async function createRazorpayOrder(amountInPaise: number): Promise<RazorpayOrderPayload> {
  const response = await fetch("/api/payment/create-order", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountInPaise,
      currency: "INR",
      receipt: `cw-${Date.now()}`,
    }),
  });

  const data = (await response.json()) as RazorpayOrderPayload & { error?: string };

  if (!response.ok || !data.id) {
    throw new Error(data.error ?? "Unable to create payment order.");
  }

  return data;
}

async function verifyRazorpayPayment(payload: RazorpaySuccessPayload): Promise<void> {
  const response = await fetch("/api/payment/verify", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as { verified: boolean; error?: string };

  if (!response.ok || !data.verified) {
    throw new Error(data.error ?? "Payment verification failed.");
  }
}

async function openRazorpayCheckout(
  order: RazorpayOrderPayload,
  customerName: string,
  customerPhone: string
): Promise<RazorpaySuccessPayload> {
  const keyId = getRazorpayKeyId();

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

async function createOrderWithCoupon(
  values: CheckoutFormValues,
  items: ReturnType<typeof useCart>["items"],
  subtotal: number,
  gst: number,
  grandTotal: number,
  appliedCoupon: AppliedCoupon | null,
  customerUid: string | null,
  paymentData: {
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    paymentGateway: string | null;
    paymentId: string | null;
    orderId: string | null;
    signature: string | null;
    razorpayOrderId: string | null;
    razorpayPaymentId: string | null;
    paidAt: Date | null;
  },
  selectedAddress: CustomerAddress | null
): Promise<OrderWriteResult> {
  if (!db) {
    throw new Error("Firestore is not configured.");
  }

  const firestore = db;

  const persistedPaymentMethod: PaymentMethod =
    paymentData.paymentMethod === "ONLINE" ? "ONLINE" : "COD";
  const persistedPaymentStatus: PaymentStatus =
    persistedPaymentMethod === "ONLINE" ? "PAID" : "PENDING";

  if (persistedPaymentMethod === "ONLINE") {
    if (
      paymentData.paymentStatus !== "PAID" ||
      !paymentData.razorpayOrderId ||
      !paymentData.razorpayPaymentId ||
      !paymentData.signature
    ) {
      throw new Error("Online payment must be verified before creating an order.");
    }
  }

  if (persistedPaymentMethod === "ONLINE" && paymentData.razorpayPaymentId) {
    const existingOrderQuery = query(
      collection(firestore, "orders"),
      where("razorpayPaymentId", "==", paymentData.razorpayPaymentId),
      limit(1)
    );
    const existingOrderSnapshot = await getDocs(existingOrderQuery);

    if (!existingOrderSnapshot.empty) {
      const existingOrder = existingOrderSnapshot.docs[0];
      const existingOrderNumber =
        typeof existingOrder.data().orderNumber === "string"
          ? String(existingOrder.data().orderNumber)
          : existingOrder.id;

      return { orderNumber: existingOrderNumber };
    }
  }

  const counterRef = doc(firestore, "meta", "ordersCounter");

  const result = await runTransaction(firestore, async (transaction) => {
    const counterSnap = await transaction.get(counterRef);
    const current = counterSnap.exists() ? Number(counterSnap.data().current ?? 100000) : 100000;
    const next = current + 1;
    const orderNumber = `CW${String(next).padStart(6, "0")}`;
    const orderRef = doc(firestore, "orders", orderNumber);
    const notificationRef = doc(collection(firestore, "adminNotifications"));
    const customerId = values.phoneNumber.replace(/\D/g, "");

    transaction.set(
      counterRef,
      {
        current: next,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    transaction.set(orderRef, {
      orderNumber,
      customerUid,
      selectedAddressId: selectedAddress?.id ?? null,
      customerName: values.customerName.trim(),
      customerId,
      customerPhone: customerId,
      phone: customerId,
      orderType: values.orderType,
      deliveryAddress: values.deliveryAddress.trim(),
      landmark: values.landmark.trim(),
      savedAddressSnapshot: selectedAddress
        ? {
            id: selectedAddress.id,
            uid: selectedAddress.uid,
            label: selectedAddress.label,
            fullAddress: selectedAddress.fullAddress,
            landmark: selectedAddress.landmark,
            city: selectedAddress.city,
            state: selectedAddress.state,
            pincode: selectedAddress.pincode,
            latitude: selectedAddress.latitude,
            longitude: selectedAddress.longitude,
            isDefault: selectedAddress.isDefault,
          }
        : null,
      deliveryInstructions: values.deliveryInstructions.trim(),
      items: items.map((item) => ({
        id: item.id,
        menuItemId: item.menuItemId,
        name: item.name,
        image: item.image,
        categoryId: item.categoryId,
        category: item.category,
        pricingModel: item.pricingModel,
        variantId: item.variantId,
        variantLabel: item.variantLabel,
        gstRate: item.gstRate,
        unitPrice: item.unitPrice,
        price: item.unitPrice,
        quantity: item.quantity,
        lineTotal: Number((item.unitPrice * item.quantity).toFixed(2)),
      })),
      subtotal,
      tax: gst,
      deliveryCharge: 0,
      discount: appliedCoupon?.discountAmount ?? 0,
      total: grandTotal,
      gst,
      grandTotal,
      paymentMethod: persistedPaymentMethod,
      paymentGateway: paymentData.paymentGateway,
      paymentStatus: persistedPaymentStatus,
      paymentId: paymentData.paymentId,
      orderId: paymentData.orderId,
      signature: paymentData.signature,
      razorpayOrderId: paymentData.razorpayOrderId,
      razorpayPaymentId: paymentData.razorpayPaymentId,
      razorpaySignature: paymentData.signature,
      orderStatus: "PENDING",
      couponCode: appliedCoupon?.coupon.codeNormalized ?? null,
      couponTitle: appliedCoupon?.coupon.title ?? null,
      discountAmount: appliedCoupon?.discountAmount ?? 0,
      createdAt: serverTimestamp(),
      paidAt: persistedPaymentMethod === "ONLINE" && paymentData.paidAt ? serverTimestamp() : null,
    });

    transaction.set(notificationRef, {
      type: "new_order",
      title: `New order ${orderNumber}`,
      message: `${values.customerName.trim()} placed an order for Rs ${grandTotal.toFixed(0)}.`,
      orderId: orderNumber,
      orderNumber,
      orderStatus: "PENDING",
      customerName: values.customerName.trim(),
      grandTotal,
      isRead: false,
      createdAt: serverTimestamp(),
      readAt: null,
    });

    if (appliedCoupon) {
      const couponRef = doc(firestore, "coupons", appliedCoupon.coupon.id);
      const usageRef = doc(
        firestore,
        "couponUsages",
        `${appliedCoupon.coupon.codeNormalized}-${customerId || "guest"}-${orderNumber}`
      );

      transaction.set(
        couponRef,
        {
          usedCount: increment(1),
          totalUsed: increment(1),
          lastUsedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      transaction.set(usageRef, {
        couponCode: appliedCoupon.coupon.codeNormalized,
        customerId,
        customerUid: customerUid ?? "",
        orderId: orderNumber,
        usedAt: serverTimestamp(),
        discountAmount: appliedCoupon.discountAmount,
        orderAmount: grandTotal,
      });
    }

    return { orderNumber };
  });

  return result;
}

export default function CheckoutForm() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading, user, profile, openAuthDrawer } = useCustomerAuth();
  const { items, subtotal, totalItems, clearCart } = useCart();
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

    try {
      setIsSubmitting(true);
      setPaymentAttemptStatus("idle");
      let finalCoupon = appliedCoupon;

      if (finalCoupon && db) {
        const recheck = await validateCouponForCheckout({
          firestore: db,
          couponCode: finalCoupon.coupon.code,
          subtotal,
          customerId,
          customerUid: user?.uid,
          items,
        });

        if (!recheck.isValid || !recheck.coupon) {
          setAppliedCoupon(null);
          setCouponMessage(recheck.message);
          setSubmitMessage("Coupon is no longer valid. Please review and place order again.");
          return;
        }

        finalCoupon = {
          coupon: recheck.coupon,
          discountAmount: recheck.discountAmount,
          source: finalCoupon.source,
        };
      }

      const orderSubtotal = Number(Math.max(0, subtotal - (finalCoupon?.discountAmount ?? 0)).toFixed(2));
      const orderGst = Number((orderSubtotal * 0.05).toFixed(2));
      const orderGrandTotal = Number((orderSubtotal + orderGst).toFixed(2));

      let paymentStatus: PaymentStatus = "PENDING";
      let paymentGateway: string | null = null;
      let paymentId: string | null = null;
      let orderId: string | null = null;
      let signature: string | null = null;
      let razorpayOrderId: string | null = null;
      let razorpayPaymentId: string | null = null;
      let paidAt: Date | null = null;

      const selectedPaymentMethod = normalizePaymentMethod(values.paymentMethod);

      if (selectedPaymentMethod === "ONLINE") {
        if (orderGrandTotal <= 0) {
          setSubmitMessage("Online payment is unavailable for zero-value orders. Please use Cash on Delivery.");
          return;
        }

        await loadRazorpayScript();

        const razorpayOrder = await createRazorpayOrder(Math.round(orderGrandTotal * 100));
        const paymentResult = await openRazorpayCheckout(
          razorpayOrder,
          values.customerName.trim(),
          customerId
        );

        await verifyRazorpayPayment(paymentResult);

        paymentStatus = "PAID";
        paymentGateway = "razorpay";
        paymentId = paymentResult.razorpayPaymentId;
        orderId = paymentResult.razorpayOrderId;
        signature = paymentResult.razorpaySignature;
        razorpayOrderId = paymentResult.razorpayOrderId;
        razorpayPaymentId = paymentResult.razorpayPaymentId;
        paidAt = new Date();
      }

      const { orderNumber } = await createOrderWithCoupon(
        values,
        items,
        orderSubtotal,
        orderGst,
        orderGrandTotal,
        finalCoupon,
        user?.uid ?? null,
        {
          paymentMethod: selectedPaymentMethod,
          paymentStatus,
          paymentGateway,
          paymentId,
          orderId,
          signature,
          razorpayOrderId,
          razorpayPaymentId,
          paidAt,
        },
        savedAddresses.find((address) => address.id === selectedAddressId) ?? null
      );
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
              disabled={isCartEmpty || isSubmitting || !isAuthenticated}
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

          <div className="mt-5 space-y-3">
            {items.length > 0 ? (
              items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 text-sm text-white/80">
                  <p className="truncate">
                    {item.name}
                    {item.variantLabel ? ` (${item.variantLabel})` : ""} x{item.quantity}
                  </p>
                  <p className="shrink-0">₹{(item.unitPrice * item.quantity).toFixed(2)}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-white/65">Your cart is empty.</p>
            )}
          </div>

          <div className="mt-6 space-y-2 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between text-sm text-white/80">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            {appliedCoupon ? (
              <div className="flex items-center justify-between text-sm text-emerald-200">
                <span>Savings ({appliedCoupon.coupon.code})</span>
                <span>-{formatCurrency(discountAmount)}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between text-sm text-white/80">
              <span>Discounted Subtotal</span>
              <span>{formatCurrency(discountedSubtotal)}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-white/80">
              <span>GST (5%)</span>
              <span>{formatCurrency(gst)}</span>
            </div>
            <div className="flex items-center justify-between text-base font-semibold text-white">
              <span>Grand Total</span>
              <span>{formatCurrency(grandTotal)}</span>
            </div>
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
