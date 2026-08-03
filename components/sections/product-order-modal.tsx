"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

export type ProductOrderItem = {
  name: string;
  description: string;
  price: string;
  image: string;
};

type ProductOrderModalProps = {
  product: ProductOrderItem | null;
  onClose: () => void;
};

function getWhatsAppLink(productName: string): string {
  const message = encodeURIComponent(
    `Hi ChaapWale,\nI'd like to order ${productName}.\n\nPlease share availability.`
  );

  return `https://wa.me/919999999999?text=${message}`;
}

export default function ProductOrderModal({ product, onClose }: ProductOrderModalProps) {
  const firstActionRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    if (!product) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    firstActionRef.current?.focus();

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, product]);

  if (!product) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-order-modal-title"
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 bg-[#101010] shadow-[0_26px_60px_rgba(0,0,0,0.58)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative h-52 w-full sm:h-60">
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, 560px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
          <h3
            id="product-order-modal-title"
            className="absolute bottom-4 left-4 right-4 text-2xl font-semibold tracking-tight text-white"
          >
            Order {product.name}
          </h3>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="space-y-2">
            <p className="text-sm font-medium uppercase tracking-[0.14em] text-white/60">Starting Price</p>
            <p className="text-xl font-semibold text-[#FF6B00]">{product.price}</p>
            <p className="text-sm leading-relaxed text-white/75">{product.description}</p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <a
              ref={firstActionRef}
              href={getWhatsAppLink(product.name)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#FF6B00]/65 bg-[#FF6B00]/16 px-4 py-2 text-sm font-semibold text-white transition duration-300 hover:bg-gradient-to-r hover:from-[#FF6B00] hover:to-[#E53935] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              🟢 Order on WhatsApp
            </a>

            <a
              href="tel:+919999999999"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              📞 Call Restaurant
            </a>

            <a
              href="/menu/chaapwale-menu.pdf"
              target="_blank"
              rel="noopener noreferrer"
              download
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] sm:col-span-2"
            >
              📄 Download Menu PDF
            </a>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] sm:col-span-2"
            >
              ✕ Close
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}