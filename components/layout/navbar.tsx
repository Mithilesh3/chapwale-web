"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

type NavItem = {
  label: string;
  href: string;
};

const NAV_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Home", href: "/#home" },
  { label: "Menu", href: "/menu#soya-classics" },
  { label: "Offers", href: "/menu#premium-grilled" },
  { label: "Gallery", href: "/menu#platters" },
  { label: "Contact", href: "/#contact" },
];

const desktopNavLinkClass =
  "rounded-full px-3 py-2 text-sm font-medium text-white transition duration-300 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]";

const mobileNavLinkClass =
  "block w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-left text-lg font-semibold text-white transition duration-300 hover:border-[#FF6B00]/70 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]";

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
      >
        <path d="M6 6l12 12" />
        <path d="M18 6 6 18" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </svg>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [offersModalOpen, setOffersModalOpen] = useState(false);
  const [activeHash, setActiveHash] = useState("");
  const firstOrderOptionRef = useRef<HTMLAnchorElement | null>(null);
  const orderModalRef = useRef<HTMLDivElement | null>(null);
  const offersModalRef = useRef<HTMLDivElement | null>(null);
  const firstOffersOptionRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    const syncHash = () => {
      setActiveHash(window.location.hash || "");
    };

    syncHash();
    window.addEventListener("hashchange", syncHash);

    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY >= 20);
    onScroll();

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen && !orderModalOpen && !offersModalOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        setOrderModalOpen(false);
        setOffersModalOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, orderModalOpen, offersModalOpen]);

  useEffect(() => {
    if (!orderModalOpen) {
      return;
    }

    firstOrderOptionRef.current?.focus();
  }, [orderModalOpen]);

  useEffect(() => {
    if (!orderModalOpen && !offersModalOpen) {
      return;
    }

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") {
        return;
      }

      const activeModal = offersModalOpen ? offersModalRef.current : orderModalRef.current;
      if (!activeModal) {
        return;
      }

      const focusableElements = activeModal.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );

      if (focusableElements.length === 0) {
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement as HTMLElement | null;

      if (event.shiftKey && activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    window.addEventListener("keydown", trapFocus);
    return () => window.removeEventListener("keydown", trapFocus);
  }, [offersModalOpen, orderModalOpen]);

  useEffect(() => {
    if (!offersModalOpen) {
      return;
    }

    firstOffersOptionRef.current?.focus();
  }, [offersModalOpen]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = mobileOpen || orderModalOpen || offersModalOpen ? "hidden" : previousOverflow;

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen, orderModalOpen, offersModalOpen]);

  const handleOffersClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setOffersModalOpen(true);
  };

  const getIsActive = (item: NavItem) => {
    if (item.label === "Offers") {
      return offersModalOpen;
    }

    if (item.label === "Home") {
      return pathname === "/" && activeHash !== "#contact";
    }

    if (item.label === "Menu") {
      return pathname === "/menu" && activeHash !== "#platters";
    }

    if (item.label === "Gallery") {
      return pathname === "/menu" && activeHash === "#platters";
    }

    if (item.label === "Contact") {
      return pathname === "/" && activeHash === "#contact";
    }

    return false;
  };

  return (
    <header className="fixed inset-x-0 top-6 z-50 w-full bg-transparent">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <nav
          aria-label="Primary"
          className={[
            "relative flex h-[72px] items-center rounded-2xl border border-white/15 px-4 sm:px-6 lg:grid lg:grid-cols-[220px_1fr_320px] lg:items-center",
            "transition-[background-color,box-shadow,backdrop-filter] duration-300",
            isScrolled
              ? "bg-[rgba(9,9,9,0.92)] shadow-[0_14px_34px_rgba(0,0,0,0.38)] backdrop-blur-xl"
              : "bg-[rgba(9,9,9,0.28)] shadow-none backdrop-blur-none",
          ].join(" ")}
        >
          <Link
            href="/"
            aria-label="ChaapWale home"
            className="inline-flex w-[140px] items-center self-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] sm:w-[150px] lg:w-[220px]"
          >
            <Image
              src="/images/branding/image.png"
              alt="ChaapWale - Authentic Tandoori Treats"
              width={640}
              height={220}
              priority
              quality={75}
              sizes="(max-width: 639px) 140px, (max-width: 1023px) 150px, 220px"
              className="h-auto w-full object-contain object-left lg:h-[60px] lg:w-auto lg:max-w-full"
            />
          </Link>

          <ul className="hidden items-center justify-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={item.label === "Offers" ? handleOffersClick : undefined}
                  className={`${desktopNavLinkClass} ${getIsActive(item) ? "text-[#FF6B00]" : ""}`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden w-[320px] items-center justify-end gap-2 lg:flex lg:justify-self-end">
            <button
              type="button"
              aria-label="Search"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition duration-300 hover:border-white/30 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              <SearchIcon />
            </button>

            <Link
              href="https://wa.me/919999999999"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#25D366]/65 bg-[#25D366]/12 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:bg-[#25D366]/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              WhatsApp
            </Link>

            <button
              type="button"
              onClick={() => setOrderModalOpen(true)}
              className="rounded-full bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(255,107,0,0.34)] transition duration-300 hover:scale-[1.02] hover:shadow-[0_16px_30px_rgba(255,107,0,0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              Order Now
            </button>
          </div>

          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition duration-300 hover:border-white/30 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] lg:hidden"
          >
            <MenuIcon open={mobileOpen} />
          </button>
        </nav>
      </div>

      <div
        id="mobile-menu"
        className={[
          "fixed inset-0 z-40 lg:hidden",
          "transition-opacity duration-300",
          mobileOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        ].join(" ")}
        aria-hidden={!mobileOpen}
      >
        <button
          type="button"
          aria-label="Close mobile menu overlay"
          className="absolute inset-0 h-full w-full bg-black/72 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />

        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className={[
            "absolute inset-x-4 top-4 max-h-[calc(100vh-2rem)] overflow-y-auto rounded-3xl border border-white/10 bg-[#090909]/95 p-5 shadow-[0_18px_48px_rgba(0,0,0,0.55)]",
            "transition-all duration-300",
            mobileOpen ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0",
          ].join(" ")}
        >
          <div className="mb-5 flex items-center justify-between">
            <Link
              href="/"
              aria-label="ChaapWale home"
              className="inline-flex items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
              onClick={() => setMobileOpen(false)}
            >
              <Image
                src="/images/branding/image.png"
                alt="ChaapWale - Authentic Tandoori Treats"
                width={640}
                height={220}
                quality={75}
                sizes="150px"
                className="h-auto w-[150px] object-contain"
              />
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              <MenuIcon open />
            </button>
          </div>

          <ul className="space-y-3">
            {NAV_ITEMS.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  className={mobileNavLinkClass}
                  onClick={(event) => {
                    if (item.label === "Offers") {
                      event.preventDefault();
                      setMobileOpen(false);
                      setOffersModalOpen(true);
                      return;
                    }

                    setMobileOpen(false);
                  }}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-6 grid gap-3">
            <button
              type="button"
              aria-label="Search"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 text-base font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              <SearchIcon />
              Search
            </button>

            <Link
              href="https://wa.me/919999999999"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center rounded-2xl border border-[#25D366]/65 bg-[#25D366]/12 text-base font-semibold text-white transition duration-300 hover:bg-[#25D366]/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
              onClick={() => setMobileOpen(false)}
            >
              WhatsApp
            </Link>

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setOrderModalOpen(true);
              }}
              className="inline-flex h-12 items-center justify-center rounded-2xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-base font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.36)] transition duration-300 hover:scale-[1.01] hover:shadow-[0_14px_30px_rgba(255,107,0,0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              Order Now
            </button>
          </div>
        </div>
      </div>

      <div
        className={[
          "fixed inset-0 z-[60] flex items-center justify-center px-4 transition-opacity duration-300",
          orderModalOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        ].join(" ")}
        aria-hidden={!orderModalOpen}
      >
        <button
          type="button"
          aria-label="Close order modal overlay"
          className="absolute inset-0 h-full w-full bg-black/70 backdrop-blur-sm"
          onClick={() => setOrderModalOpen(false)}
        />

        <div
          ref={orderModalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-modal-title"
          className={[
            "relative w-full max-w-md rounded-3xl border border-white/10 bg-[#0f0f0f]/95 p-6 shadow-[0_26px_62px_rgba(0,0,0,0.55)]",
            "transition-all duration-300",
            orderModalOpen ? "translate-y-0 scale-100" : "translate-y-2 scale-[0.98]",
          ].join(" ")}
        >
          <h2 id="order-modal-title" className="text-2xl font-semibold text-white">
            Choose how you&apos;d like to order
          </h2>

          <div className="mt-5 grid gap-3">
            <a
              ref={firstOrderOptionRef}
              href="https://wa.me/91XXXXXXXXXX?text=Hi%20ChaapWale%2C%20I%20want%20to%20place%20an%20order."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(255,107,0,0.3)] transition duration-300 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              📱 Order on WhatsApp
            </a>

            <a
              href="tel:+91XXXXXXXXXX"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              📞 Call Restaurant
            </a>

            <a
              href="/menu/chaapwale-menu.pdf"
              target="_blank"
              rel="noopener noreferrer"
              download
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              📄 View Full Menu PDF
            </a>

            <button
              type="button"
              onClick={() => setOrderModalOpen(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              ✕ Close
            </button>
          </div>
        </div>
      </div>

      <div
        className={[
          "fixed inset-0 z-[70] flex items-center justify-center px-4 transition-all duration-300",
          offersModalOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        ].join(" ")}
        aria-hidden={!offersModalOpen}
      >
        <button
          type="button"
          aria-label="Close offers modal overlay"
          className="absolute inset-0 h-full w-full bg-black/72 backdrop-blur-sm"
          onClick={() => setOffersModalOpen(false)}
        />

        <div
          ref={offersModalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="offers-modal-title"
          aria-describedby="offers-modal-description"
          className={[
            "relative w-full max-w-md rounded-[20px] border border-[#FF6B00]/65 bg-[#101010]/75 p-6 shadow-[0_24px_58px_rgba(0,0,0,0.52)] backdrop-blur-xl sm:p-7",
            "transition-all duration-300",
            offersModalOpen ? "scale-100 opacity-100" : "scale-95 opacity-0",
          ].join(" ")}
        >
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#FF6B00]/55 bg-[#FF6B00]/16 text-2xl text-[#FFC107] animate-pulse">
            🎁
          </div>

          <h2 id="offers-modal-title" className="text-2xl font-semibold text-white">
            🔥 Exciting Offers Coming Soon
          </h2>
          <p className="mt-2 text-lg font-medium text-white">Stay tuned!</p>
          <p id="offers-modal-description" className="mt-3 text-sm leading-relaxed text-white/78 sm:text-base">
            Our launch offers will be available shortly.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-white/78 sm:text-base">
            Join WhatsApp to receive updates.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link
              ref={firstOffersOptionRef}
              href="https://wa.me/919999999999?text=Hi%20ChaapWale%2C%20Please%20notify%20me%20about%20upcoming%20offers."
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOffersModalOpen(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#25D366]/65 bg-[#25D366]/12 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:bg-[#25D366]/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              🟢 Notify on WhatsApp
            </Link>

            <button
              type="button"
              onClick={() => setOffersModalOpen(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
            >
              ✕ Close
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
