"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import Navbar from "../layout/navbar";
import CartAction from "../cart/cart-action";
import CartDrawer from "../cart/cart-drawer";
import { createCartItemInput } from "../../hooks/cart-utils";
import { useLiveMenu } from "../../hooks/use-live-menu";

type MenuTag = "bestSeller";

function StatusBadge({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#FFC107]/45 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-[#FFC107]">
      {children}
    </span>
  );
}

function VegBadge({ isVeg }: { isVeg: boolean }) {
  if (isVeg) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#44C566]/65 bg-[#44C566]/15 px-2.5 py-1 text-[11px] font-semibold text-[#9CF0B0]">
        <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border border-[#44C566]/80">
          <span className="h-1.5 w-1.5 rounded-full bg-[#44C566]" />
        </span>
        Veg
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E53935]/65 bg-[#E53935]/14 px-2.5 py-1 text-[11px] font-semibold text-[#FFB8B2]">
      <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border border-[#E53935]/80">
        <span className="h-1.5 w-1.5 rounded-full bg-[#E53935]" />
      </span>
      Non-Veg
    </span>
  );
}

function SpiceLevel({ level }: { level: "Mild" | "Medium" | "Hot" | "Extra Hot" }) {
  const count = level === "Mild" ? 1 : level === "Medium" ? 2 : level === "Hot" ? 3 : 4;

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/80">
      <span>{level}</span>
      <span className="inline-flex gap-1" aria-hidden="true">
        {[0, 1, 2, 3].map((dot) => (
          <span
            key={dot}
            className={`h-1.5 w-1.5 rounded-full ${dot < count ? "bg-[#FF6B00]" : "bg-white/25"}`}
          />
        ))}
      </span>
      <span className="sr-only">Spice level: {level}</span>
    </div>
  );
}

function ItemTag({ tag }: { tag: MenuTag }) {
  if (tag === "bestSeller") {
    return (
      <span className="inline-flex rounded-full border border-[#FFC107]/60 bg-[#FFC107]/14 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#FFC107]">
        Featured
      </span>
    );
  }

  return null;
}

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

type CardItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  spiceLevel: "Mild" | "Medium" | "Hot" | "Extra Hot";
  isVeg: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
};

function MenuCard({ item, sectionId, sectionTitle }: { item: CardItem; sectionId: string; sectionTitle: string }) {
  const featured = item.isFeatured;
  const cartItem = createCartItemInput({
    idBase: sectionId,
    name: item.name,
    image: item.image,
    category: sectionTitle,
    priceLabel: formatPrice(item.price),
  });

  return (
    <motion.article
      whileHover={{ y: -8 }}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md transition duration-300 hover:border-[#FF6B00]/60 hover:shadow-[0_26px_60px_rgba(255,107,0,0.26)]"
    >
      <div className="relative h-60 w-full overflow-hidden">
        <Image
          src={item.image || "/images/branding/image.png"}
          alt={item.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.07]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        {featured ? (
          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            <ItemTag tag="bestSeller" />
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-6">
        <div className="flex min-h-[56px] items-start justify-between gap-2">
          <h3 className="line-clamp-2 min-h-[56px] text-xl font-semibold tracking-tight text-white">{item.name}</h3>
          <VegBadge isVeg={item.isVeg} />
        </div>

        <p className="text-lg font-semibold text-[#FF6B00]">{formatPrice(item.price)}</p>

        <div className="flex items-center justify-between gap-2">
          <SpiceLevel level={item.spiceLevel} />
          {!item.isAvailable ? (
            <span className="rounded-full border border-red-300/55 bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-100">
              Out Of Stock
            </span>
          ) : null}
        </div>

        <p className="line-clamp-2 min-h-[48px] text-sm leading-relaxed text-white/75">{item.description || "-"}</p>

        <CartAction
          item={cartItem}
          disabled={!item.isAvailable}
          disabledLabel="Out Of Stock"
          addButtonClassName="mt-auto inline-flex w-full items-center justify-center rounded-full border border-[#FF6B00]/60 bg-[#FF6B00]/15 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-[#FF6B00] hover:to-[#E53935] hover:text-white hover:shadow-[0_12px_24px_rgba(255,107,0,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
          quantityWrapClassName="mt-auto inline-flex min-h-[42px] w-full items-center justify-between rounded-full border border-[#FF6B00]/60 bg-[#FF6B00]/15 px-3 py-1.5"
          quantityButtonClassName="rounded-full border border-white/20 px-2.5 py-1 text-xs font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
          quantityValueClassName="text-sm font-semibold text-white"
        />
      </div>
    </motion.article>
  );
}

export default function SignatureMenuPage() {
  const { loading, error, isConfigured, sections } = useLiveMenu();

  const categoryChips = useMemo(
    () => [
      { id: "all", label: "All" },
      ...sections.map((section) => ({ id: section.id, label: section.title })),
    ],
    [sections]
  );

  const [activeChip, setActiveChip] = useState("all");

  useEffect(() => {
    if (sections.length === 0) {
      return;
    }

    const hash = window.location.hash.replace("#", "");
    const exists = sections.some((section) => section.id === hash);

    if (exists) {
      window.requestAnimationFrame(() => {
        setActiveChip(hash);
        document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      return;
    }
  }, [sections]);

  useEffect(() => {
    if (sections.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (!visible[0]) {
          return;
        }

        const id = visible[0].target.id;
        setActiveChip(id);
        window.history.replaceState(null, "", `/menu#${id}`);
      },
      {
        rootMargin: "-35% 0px -55% 0px",
        threshold: [0.15, 0.35, 0.6],
      }
    );

    for (const section of sections) {
      const element = document.getElementById(section.id);
      if (element) {
        observer.observe(element);
      }
    }

    return () => observer.disconnect();
  }, [sections]);

  const handleChipClick = (id: string) => {
    if (id === "all") {
      setActiveChip("all");
      window.history.replaceState(null, "", "/menu");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setActiveChip(id);
    window.history.replaceState(null, "", `/menu#${id}`);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="bg-[#090909] text-white scroll-smooth">
      <Navbar />

      <main>
        <section className="relative overflow-hidden px-4 pb-14 pt-36 sm:px-6 lg:px-8">
          <div className="absolute inset-0">
            <Image
              src="/images/categories/tandoori-chaap.jpg"
              alt="ChaapWale signature grilled chaap"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-[#090909]/65 to-[#090909]" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_18%,rgba(255,107,0,0.25),transparent_40%)]" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="relative mx-auto flex w-full max-w-7xl flex-col items-start gap-6"
          >
            <Image
              src="/images/branding/image.png"
              alt="ChaapWale - Authentic Tandoori Treats"
              width={640}
              height={220}
              quality={75}
              priority
              className="h-auto w-[190px] object-contain sm:w-[220px]"
            />

            <div className="space-y-4">
              <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Signature Menu</h1>
              <p className="max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
                Discover our most loved handcrafted chaap dishes prepared fresh in our live tandoor.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge>100% Pure Veg</StatusBadge>
              <StatusBadge>High Protein</StatusBadge>
              <StatusBadge>Freshly Prepared</StatusBadge>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="https://wa.me/919999999999"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-full border border-[#FF6B00]/65 bg-[#FF6B00]/18 px-5 py-2.5 text-sm font-semibold text-white transition duration-300 hover:bg-[#FF6B00]/28 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
              >
                WhatsApp Order
              </Link>
              <a
                href="/menu/chaapwale-menu.pdf"
                target="_blank"
                rel="noopener noreferrer"
                download
                className="inline-flex items-center justify-center rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
              >
                Download Menu
              </a>
            </div>
          </motion.div>
        </section>

        <section className="sticky top-[104px] z-30 border-y border-white/10 bg-[#090909]/86 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-7xl gap-2 overflow-x-auto pb-1">
            {categoryChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleChipClick(chip.id)}
                className={[
                  "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]",
                  activeChip === chip.id
                    ? "border-[#FF6B00]/80 bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-white shadow-[0_10px_20px_rgba(255,107,0,0.25)]"
                    : "border-white/15 bg-white/5 text-white/85 hover:border-[#FF6B00]/60 hover:text-white",
                ].join(" ")}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </section>

        <section className="px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-12">
            {error ? (
              <div className="rounded-2xl border border-red-500/45 bg-red-500/12 px-4 py-3 text-sm text-red-100">{error}</div>
            ) : null}

            {!isConfigured ? (
              <div className="rounded-2xl border border-red-500/45 bg-red-500/12 px-4 py-3 text-sm text-red-100">
                Menu is temporarily unavailable.
              </div>
            ) : null}

            {loading ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                <div className="h-72 animate-pulse rounded-3xl border border-white/10 bg-white/5" />
                <div className="h-72 animate-pulse rounded-3xl border border-white/10 bg-white/5" />
                <div className="h-72 animate-pulse rounded-3xl border border-white/10 bg-white/5" />
              </div>
            ) : sections.length === 0 ? (
              <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-5 text-center text-white/80">
                No menu items available.
              </p>
            ) : (
              sections.map((section) => (
                <motion.section
                  key={section.id}
                  id={section.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-6 scroll-mt-[190px]"
                  aria-labelledby={`${section.id}-title`}
                >
                  <h2 id={`${section.id}-title`} className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                    {section.title}
                  </h2>

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {section.items.map((item) => (
                      <MenuCard
                        key={`${section.id}-${item.id}`}
                        item={item}
                        sectionId={section.id}
                        sectionTitle={section.title}
                      />
                    ))}
                  </div>
                </motion.section>
              ))
            )}
          </div>
        </section>
      </main>

      <CartDrawer />
    </div>
  );
}
