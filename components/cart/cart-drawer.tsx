"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "../../hooks/use-cart";
import { useCustomerAuth } from "../../hooks/use-customer-auth";

export default function CartDrawer() {
  const router = useRouter();
  const {
    items,
    subtotalLabel,
    totalItems,
    increaseQuantity,
    decreaseQuantity,
    removeItem,
    clearCart,
  } = useCart();
  const { isAuthenticated, openAuthDrawer } = useCustomerAuth();
  const [open, setOpen] = useState(false);

  const proceedToCheckout = () => {
    if (isAuthenticated) {
      setOpen(false);
      router.push("/checkout");
      return;
    }

    setOpen(false);
    openAuthDrawer({ postLoginRedirect: "/checkout", preferredMethod: "phone" });
  };

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <>
      {totalItems > 0 ? (
        <div className="fixed bottom-4 right-4 z-[80] w-[calc(100vw-2rem)] sm:w-auto">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Open cart with ${totalItems} item${totalItems > 1 ? "s" : ""}, grand total ${subtotalLabel}`}
            className="inline-flex min-h-14 w-full items-center gap-3 rounded-2xl border border-[#FF6B00]/60 bg-[#121212]/95 px-4 py-2.5 text-white shadow-[0_16px_32px_rgba(0,0,0,0.45)] backdrop-blur-md transition duration-300 hover:-translate-y-0.5 hover:border-[#FF6B00] sm:min-w-[320px]"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FF6B00]/70 bg-[#FF6B00]/14 text-lg" aria-hidden="true">
              🛒
            </span>

            <span className="flex min-w-0 flex-1 flex-col items-start justify-center">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/65">Total Items</span>
              <span className="text-sm font-semibold text-white">{totalItems}</span>
            </span>

            <span className="flex flex-col items-end justify-center">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/65">Grand Total</span>
              <span className="text-sm font-semibold text-white">{subtotalLabel}</span>
            </span>
          </button>
        </div>
      ) : null}

      {open ? (
        <div
          className="fixed inset-0 z-[95] flex justify-end transition-opacity duration-300 pointer-events-auto opacity-100"
          aria-hidden={!open}
        >
          <button
            type="button"
            aria-label="Close cart overlay"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-drawer-title"
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0d0d0d] shadow-[0_0_45px_rgba(0,0,0,0.6)]"
          >
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <h2 id="cart-drawer-title" className="text-xl font-semibold text-white">
              Your Cart
            </h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-sm font-medium text-white transition duration-300 hover:bg-white/10"
            >
              Close
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {items.length > 0 ? (
              items.map((item) => (
                <article
                  key={item.id}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3"
                >
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                    <Image src={item.image} alt={item.name} fill sizes="64px" className="object-cover" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{item.name}</p>
                    <p className="text-xs text-white/65">{item.category}</p>
                    <p className="text-xs text-white/65">Variant: {item.variantLabel}</p>
                    <p className="mt-1 text-sm font-semibold text-[#FF6B00]">Unit: ₹{item.unitPrice.toFixed(2)}</p>
                    <p className="text-xs text-white/65">Total: ₹{(item.unitPrice * item.quantity).toFixed(2)}</p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#FF6B00]/50 bg-[#FF6B00]/12 px-2 py-1">
                      <button
                        type="button"
                        onClick={() => decreaseQuantity(item.id)}
                        className="text-xs font-semibold text-white/90 transition hover:text-white"
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        [-]
                      </button>
                      <span className="w-5 text-center text-xs font-semibold text-white">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => increaseQuantity(item.id)}
                        className="text-xs font-semibold text-white/90 transition hover:text-white"
                        aria-label={`Increase quantity of ${item.name}`}
                      >
                        [+]
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-xs font-medium text-white/65 transition hover:text-white"
                    >
                      Remove
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
                <div className="inline-flex h-16 w-16 items-center justify-center rounded-full border border-[#FF6B00]/60 bg-[#FF6B00]/15 text-3xl">
                  🛒
                </div>
                <p className="mt-4 text-lg font-semibold text-white">Your cart is empty</p>
                <p className="mt-2 text-sm text-white/70">
                  Add your favorite chaap and beverages to start your order.
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-white/10 p-4">
            <div className="flex items-center justify-between text-sm text-white/80">
              <span>Items</span>
              <span>{totalItems}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-base font-semibold text-white">
              <span>Subtotal</span>
              <span>{subtotalLabel}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-sm text-white/80">
              <span>Estimated Total</span>
              <span>{subtotalLabel}</span>
            </div>

            <button
              type="button"
              onClick={proceedToCheckout}
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 py-2 text-sm font-semibold text-white shadow-[0_10px_20px_rgba(255,107,0,0.25)] transition duration-300 hover:brightness-110"
            >
              Proceed to Checkout
            </button>

            <button
              type="button"
              onClick={clearCart}
              className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#FF6B00]/60 bg-[#FF6B00]/14 px-4 py-2 text-sm font-semibold text-white transition duration-300 hover:bg-[#FF6B00]/24"
            >
              Clear Cart
            </button>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition duration-300 hover:bg-white/10"
            >
              Continue Browsing
            </button>
          </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
