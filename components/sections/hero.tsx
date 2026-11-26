"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

const trustBadges = ["100% Veg", "Fresh Daily", "Since 2023"] as const;

export default function Hero() {
  const [isVisible, setIsVisible] = useState(false);
  const [isFloatingUp, setIsFloatingUp] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsVisible(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setIsFloatingUp((prev) => !prev);
    }, 1800);

    return () => window.clearInterval(interval);
  }, []);

  return (
    <section id="home" className="relative isolate min-h-screen overflow-hidden bg-[#090909] text-white">
      <Image
        src="/images/categories/tandoori-chaap.jpg"
        alt="Premium grilled chaap platter"
        fill
        priority
        sizes="100vw"
        className="absolute inset-0 h-full w-full object-cover"
      />

      <div className="absolute inset-0 bg-gradient-to-b from-black/85 via-black/65 to-[#090909]/95" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_32%,rgba(255,107,0,0.20),transparent_42%)]" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-7xl items-center px-4 pb-14 pt-32 sm:px-6 sm:pb-16 sm:pt-28 lg:px-8 lg:pb-20">
        <div className="grid w-full items-center gap-10 lg:grid-cols-2 lg:gap-12">
          <div
            className={[
              "space-y-6 text-center transition-all duration-700 sm:space-y-8 lg:text-left",
              isVisible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
            ].join(" ")}
          >
            <div className="inline-flex items-center rounded-full border border-[#FFC107]/45 bg-black/30 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#FFC107] shadow-[0_10px_22px_rgba(0,0,0,0.45)] lg:self-start">
              Premium Veg Grill House
            </div>

            <div className="space-y-4">
              <h1 className="mx-auto max-w-2xl text-3xl font-bold leading-tight text-white sm:text-5xl lg:mx-0 lg:text-6xl">
                India&apos;s Most Premium Chaap Experience
              </h1>
              <p className="mx-auto max-w-xl text-base leading-relaxed text-white/80 sm:text-lg lg:mx-0">
                Authentic grilled chaap, smoky flavours, handcrafted recipes, and unforgettable taste.
              </p>
            </div>

            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center sm:gap-4 lg:justify-start">
              <Link
                href="/menu#menu-categories"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-7 py-3 text-sm font-semibold text-white shadow-[0_14px_28px_rgba(255,107,0,0.35)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_32px_rgba(255,107,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090909] sm:w-auto"
              >
                Order Now
              </Link>
              <Link
                href="/menu#menu-categories"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-white/20 bg-white/5 px-7 py-3 text-sm font-semibold text-white transition duration-300 hover:border-white/40 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090909] sm:w-auto"
              >
                Explore Menu
              </Link>
            </div>

            <ul className="flex flex-wrap justify-center gap-3 lg:justify-start" aria-label="Trust badges">
              {trustBadges.map((badge) => (
                <li key={badge}>
                  <span className="inline-flex items-center rounded-full border border-white/20 bg-black/30 px-4 py-2 text-xs font-medium tracking-wide text-white/90 shadow-[0_8px_18px_rgba(0,0,0,0.35)]">
                    {badge}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className={[
              "mx-auto w-full max-w-sm transition-all duration-700 delay-150 sm:max-w-md lg:ml-auto",
              isVisible ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0",
              isFloatingUp ? "-translate-y-2" : "translate-y-1",
            ].join(" ")}
          >
            <div className="overflow-hidden rounded-[28px] border border-white/10 bg-[#171717]/85 p-3 shadow-[0_24px_54px_rgba(0,0,0,0.55)] backdrop-blur-md">
              <Image
                src="/images/categories/malai-chaap.jpg"
                alt="Premium chaap platter with smoky glaze"
                loading="eager"
                width={1200}
                height={1600}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 420px, 460px"
                className="h-[420px] w-full rounded-2xl object-cover"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-7 left-1/2 hidden -translate-x-1/2 flex-col items-center text-white/70 sm:flex">
        <span className="text-[11px] uppercase tracking-[0.24em]">Scroll</span>
        <span className="mt-2 h-9 w-5 rounded-full border border-white/35 p-1">
          <span className="block h-2 w-2 animate-pulse rounded-full bg-[#FFC107]" />
        </span>
      </div>
    </section>
  );
}
