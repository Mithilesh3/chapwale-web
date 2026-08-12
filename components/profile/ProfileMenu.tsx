"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, MapPin, ShoppingBag, UserRound } from "lucide-react";

const links = [
  { href: "/profile", label: "My Profile", icon: UserRound },
  { href: "/my-orders", label: "My Orders", icon: ShoppingBag },
  { href: "/profile/addresses", label: "Saved Addresses", icon: MapPin },
  { href: "/profile#rewards", label: "Rewards", icon: Gift },
] as const;

export default function ProfileMenu() {
  const pathname = usePathname();

  return (
    <nav aria-label="Profile menu" className="rounded-2xl border border-white/10 bg-[#121212] p-2.5">
      <ul className="grid gap-2 md:grid-cols-4">
        {links.map((item) => {
          const Icon = item.icon;
          const isRewardsLink = item.href.includes("#rewards");
          const isActive = isRewardsLink
            ? false
            : item.href === "/my-orders"
              ? pathname.startsWith("/my-orders")
              : pathname === item.href;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "group inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border px-4 text-sm font-medium transition duration-300",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB07A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#121212]",
                  isActive
                    ? "border-[#FF6B00]/70 bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-white shadow-[0_10px_22px_rgba(255,107,0,0.25)]"
                    : "border-white/12 bg-[#1A1A1A] text-white/80 hover:-translate-y-0.5 hover:border-[#FF6B00]/55 hover:text-white hover:shadow-[0_10px_20px_rgba(0,0,0,0.28)]",
                ].join(" ")}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
