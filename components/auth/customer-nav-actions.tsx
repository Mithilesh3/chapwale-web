"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCustomerAuth } from "../../hooks/use-customer-auth";

type CustomerNavActionsProps = {
  mobile?: boolean;
  onActionComplete?: () => void;
};

function getDisplayName(profileName: string, fallbackEmail: string, fallbackPhone: string): string {
  if (profileName.trim()) {
    return profileName.trim();
  }

  if (fallbackEmail.trim()) {
    return fallbackEmail.trim().split("@")[0] || "Customer";
  }

  if (fallbackPhone.trim()) {
    return `+91 ${fallbackPhone}`;
  }

  return "Customer";
}

function getInitials(value: string): string {
  const tokens = value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (tokens.length === 0) {
    return "CU";
  }

  return tokens.map((token) => token[0]?.toUpperCase() ?? "").join("") || "CU";
}

export default function CustomerNavActions({ mobile = false, onActionComplete }: CustomerNavActionsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, profile, user, openAuthDrawer } = useCustomerAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
    };

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onEscape);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onEscape);
    };
  }, [menuOpen]);

  const focusMenuCategories = useCallback(() => {
    const categories = document.getElementById("menu-categories");
    categories?.scrollIntoView({ behavior: "smooth", block: "start" });
    categories?.focus();

    const firstMenuSection = document.querySelector<HTMLElement>('[data-menu-section="true"]');
    firstMenuSection?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const handleOrderNow = useCallback(() => {
    if (pathname === "/menu") {
      focusMenuCategories();
      onActionComplete?.();
      return;
    }

    router.push("/menu#all");
    onActionComplete?.();
  }, [focusMenuCategories, onActionComplete, pathname, router]);

  const openLogin = () => {
    openAuthDrawer({ preferredMethod: "phone" });
    onActionComplete?.();
  };

  const displayName = getDisplayName(
    profile?.fullName ?? "",
    profile?.email ?? user?.email ?? "",
    profile?.phone ?? ""
  );
  const avatarInitials = getInitials(displayName);
  const avatarUrl = profile?.photoURL?.trim() ?? "";

  if (mobile) {
    return (
      <div className="grid gap-3">
        {isAuthenticated ? (
          <>
            <p className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-medium text-white">
              <span className="relative inline-flex h-7 w-7 shrink-0 overflow-hidden rounded-full border border-white/20 bg-[#1B1B1B]">
                {avatarUrl ? (
                  <Image src={avatarUrl} alt="Customer avatar" fill sizes="28px" className="object-cover" />
                ) : (
                  <span className="inline-flex h-full w-full items-center justify-center text-xs font-semibold text-[#FFB07A]">{avatarInitials}</span>
                )}
              </span>
              <span>Hi, {displayName}</span>
            </p>
            <Link
              href="/profile"
              className="inline-flex h-12 items-center justify-center rounded-2xl border border-white/20 bg-white/5 text-base font-semibold text-white transition duration-300 hover:bg-white/10"
              onClick={onActionComplete}
            >
              My Profile
            </Link>
            <Link
              href="/my-orders"
              className="inline-flex h-12 items-center justify-center rounded-2xl border border-white/20 bg-white/5 text-base font-semibold text-white transition duration-300 hover:bg-white/10"
              onClick={onActionComplete}
            >
              My Orders
            </Link>
          </>
        ) : (
          <button
            type="button"
            onClick={openLogin}
            className="inline-flex h-12 items-center justify-center rounded-2xl border border-white/20 bg-white/5 text-base font-semibold text-white transition duration-300 hover:bg-white/10"
          >
            Login
          </button>
        )}

        <button
          type="button"
          onClick={handleOrderNow}
          className="inline-flex h-12 items-center justify-center rounded-2xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-base font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.36)] transition duration-300 hover:scale-[1.01] hover:shadow-[0_14px_30px_rgba(255,107,0,0.42)]"
        >
          Order Now
        </button>
      </div>
    );
  }

  return (
    <div className="hidden w-[300px] items-center justify-end gap-2 lg:flex lg:justify-self-end" ref={menuRef}>

      {isAuthenticated ? (
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((previous) => !previous)}
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-2 text-sm font-semibold text-white transition duration-300 hover:bg-white/10"
          >
            <span className="relative inline-flex h-7 w-7 shrink-0 overflow-hidden rounded-full border border-white/20 bg-[#1B1B1B]">
              {avatarUrl ? (
                <Image src={avatarUrl} alt="Customer avatar" fill sizes="28px" className="object-cover" />
              ) : (
                <span className="inline-flex h-full w-full items-center justify-center text-xs font-semibold text-[#FFB07A]">{avatarInitials}</span>
              )}
            </span>
            <span>Hi, {displayName}</span>
          </button>

          {menuOpen ? (
            <div className="absolute right-0 top-12 z-50 w-52 overflow-hidden rounded-2xl border border-white/10 bg-[#111111] shadow-[0_20px_38px_rgba(0,0,0,0.5)]">
              <Link href="/profile" onClick={() => setMenuOpen(false)} className="block px-4 py-3 text-sm text-white/85 transition hover:bg-white/10">My Profile</Link>
              <Link href="/my-orders" onClick={() => setMenuOpen(false)} className="block px-4 py-3 text-sm text-white/85 transition hover:bg-white/10">My Orders</Link>
            </div>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          onClick={openLogin}
          className="rounded-full border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:bg-white/10"
        >
          Login
        </button>
      )}

      <button
        type="button"
        onClick={handleOrderNow}
        className="rounded-full bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(255,107,0,0.34)] transition duration-300 hover:scale-[1.02] hover:shadow-[0_16px_30px_rgba(255,107,0,0.42)]"
      >
        Order Now
      </button>
    </div>
  );
}
