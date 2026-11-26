"use client";

import { useEffect, useMemo, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { FaWhatsapp } from "react-icons/fa";
import { usePathname } from "next/navigation";
import { db } from "../../lib/firebase";
import { useCart } from "../../hooks/use-cart";

const DEFAULT_WHATSAPP_NUMBER = "919278309911";
const DEFAULT_WHATSAPP_MESSAGE = "Hi ChaapWale, I want to place an order.";

function normalizeWhatsappNumber(value: string): string {
  const digits = value.replace(/\D/g, "");

  if (!digits) {
    return DEFAULT_WHATSAPP_NUMBER;
  }

  if (digits.startsWith("91") && digits.length === 12) {
    return digits;
  }

  if (digits.length === 10) {
    return `91${digits}`;
  }

  return digits;
}

export default function FloatingWhatsappButton() {
  const pathname = usePathname();
  const [whatsappNumber, setWhatsappNumber] = useState(DEFAULT_WHATSAPP_NUMBER);
  const isHomePage = pathname === "/";
  // On phones the cart bar is pinned to the bottom of the screen; lift the button above it.
  const { totalItems } = useCart();
  const hasCartBar = totalItems > 0;

  useEffect(() => {
    if (!db || !isHomePage) {
      return;
    }

    const settingsRef = doc(db, "settings", "restaurant");

    const unsubscribe = onSnapshot(settingsRef, (snapshot) => {
      const data = snapshot.data() as Record<string, unknown> | undefined;
      const general =
        data && typeof data.general === "object" && data.general !== null
          ? (data.general as Record<string, unknown>)
          : null;

      const configuredNumber = typeof general?.whatsappNumber === "string" ? general.whatsappNumber : "";
      setWhatsappNumber(normalizeWhatsappNumber(configuredNumber));
    });

    return unsubscribe;
  }, [isHomePage]);

  const whatsappHref = useMemo(() => {
    const encodedMessage = encodeURIComponent(DEFAULT_WHATSAPP_MESSAGE);
    return `https://wa.me/${whatsappNumber}?text=${encodedMessage}`;
  }, [whatsappNumber]);

  if (!isHomePage) {
    return null;
  }

  return (
    <a
      href={whatsappHref}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with ChaapWale on WhatsApp"
      className={`fixed right-5 ${hasCartBar ? "bottom-24" : "bottom-5"} z-[80] inline-flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_12px_28px_rgba(37,211,102,0.35)] transition-all duration-[250ms] ease-in-out hover:scale-[1.08] hover:shadow-[0_18px_36px_rgba(37,211,102,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090909] md:right-6 md:top-[70%] md:bottom-auto md:-translate-y-1/2`}
    >
      <FaWhatsapp className="h-8 w-8" aria-hidden="true" />
    </a>
  );
}
