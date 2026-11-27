"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import CartAction from "../cart/cart-action";
import { createCartItemInput } from "../../hooks/cart-utils";
import { useLiveMenu } from "../../hooks/use-live-menu";
import { getDishImage } from "./signature-menu-page";
import { pickDishImage } from "../../lib/dish-image";
import { type PortionId } from "../../lib/menu-pricing";

type LiveMenuItem = ReturnType<typeof useLiveMenu>["menuItems"][number];

type HomeDish = {
  item: LiveMenuItem;
  sectionId: string;
  sectionTitle: string;
};

const HOME_DISH_LIMIT = 8;
const SIGNATURE_SECTION_KEYS = ["chaap-specialties", "cat-chaap-specialties"];
const FALLBACK_IMAGE = "/images/branding/image.png";

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function FeaturedDishCard({ dish, isVisible, label }: { dish: HomeDish; isVisible: boolean; label: string }) {
  const { item, sectionId, sectionTitle } = dish;
  // Same photo and half/full pricing as the Menu page, so both pages always agree.
  const [imageSrc, setImageSrc] = useState(() => pickDishImage(item.image, getDishImage(item.name, sectionId, sectionTitle)));
  // Prices and portions come from Firestore (menuItems) via lib/menu-pricing.
  const hasPortions = item.portions.length === 2;
  const [selectedVariant, setSelectedVariant] = useState<PortionId>(item.portions[0]?.id ?? "single");
  const selectedPortion = item.portions.find((portion) => portion.id === selectedVariant) ?? item.portions[0] ?? null;

  const cartItem = createCartItemInput({
    menuItemId: item.id || sectionId,
    name: item.name,
    image: imageSrc,
    categoryId: sectionId,
    category: sectionTitle,
    pricingModel: hasPortions ? "half_full" : "single",
    variantId: selectedPortion?.id ?? "single",
    variantLabel: hasPortions ? selectedPortion?.label ?? "" : "Single",
    unitPrice: selectedPortion?.price ?? 0,
  });

  const variantButtonClass = (variant: PortionId) =>
    [
      "inline-flex min-h-9 items-center justify-center rounded-full border px-2 text-xs font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]",
      selectedVariant === variant
        ? "border-[#FF6B00] bg-[#FF6B00]/20 text-white"
        : "border-white/15 bg-white/5 text-white/75 hover:border-[#FF6B00]/50",
    ].join(" ");

  return (
    <article
      className={[
        "group flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5 shadow-[0_20px_40px_rgba(0,0,0,0.35)] backdrop-blur-md",
        "transition-all duration-300 hover:-translate-y-2 hover:border-[#FF6B00]/60 hover:shadow-[0_28px_54px_rgba(255,107,0,0.28)]",
        "focus-within:-translate-y-2 focus-within:border-[#FF6B00]/60 focus-within:shadow-[0_24px_46px_rgba(255,107,0,0.26)]",
        "will-change-transform",
        isVisible ? "translate-y-0 opacity-100" : "translate-y-7 opacity-0",
      ].join(" ")}
    >
      <div className="relative h-56 w-full overflow-hidden">
        <Image
          src={imageSrc}
          alt={item.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.08]"
          onError={() => {
            if (item.image && imageSrc !== item.image) {
              setImageSrc(item.image);
              return;
            }

            if (imageSrc !== FALLBACK_IMAGE) {
              setImageSrc(FALLBACK_IMAGE);
            }
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <span className="absolute left-4 top-4 inline-flex items-center rounded-full border border-[#FFC107]/65 bg-[#FFC107]/15 px-3 py-1 text-xs font-semibold tracking-wide text-[#FFC107]">
          {label}
        </span>
      </div>

      <div className="flex flex-1 flex-col space-y-4 p-6">
        <div className="space-y-2.5">
          <h3 className="inline-flex items-center gap-2 text-xl font-semibold tracking-tight text-white">
            <span
              className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${item.isVeg ? "border-[#44C566]/70 bg-[#44C566]/20" : "border-[#E53935]/70 bg-[#E53935]/20"}`}
              aria-hidden="true"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${item.isVeg ? "bg-[#44C566]" : "bg-[#E53935]"}`} />
            </span>
            {item.name}
          </h3>
          <div className="space-y-0.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/60">
              {hasPortions ? "Starting From" : "Price"}
            </p>
            <p className="text-lg font-semibold text-[#FF6B00]">{formatPrice(item.price)}</p>
          </div>
        </div>

        {hasPortions ? (
          <div className="grid grid-cols-2 gap-2" role="group" aria-label={`${item.name} portion`}>
            {item.portions.map((portion) => (
              <button
                key={portion.id}
                type="button"
                aria-pressed={selectedVariant === portion.id}
                onClick={() => setSelectedVariant(portion.id)}
                className={variantButtonClass(portion.id)}
              >
                {`${portion.label} ${formatPrice(portion.price)}`}
              </button>
            ))}
          </div>
        ) : null}

        {item.description ? (
          <>
            <div className="h-px w-full bg-white/10" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-white/75">{item.description}</p>
          </>
        ) : null}

        <CartAction
          item={cartItem}
          disabled={!item.isAvailable || !selectedPortion}
          disabledLabel="Out of Stock"
          decreaseLabel="−"
          increaseLabel="+"
          addButtonClassName="mt-auto inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#FF6B00]/55 bg-[#FF6B00]/12 px-4 py-2 text-sm font-medium text-white transition duration-300 hover:bg-[#FF6B00]/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
          quantityWrapClassName="mt-auto inline-flex min-h-11 w-full items-center justify-between rounded-full border border-[#FF6B00]/55 bg-[#FF6B00]/12 px-3 py-1.5"
          quantityButtonClassName="rounded-full border border-white/20 px-2.5 py-1 text-xs font-semibold text-white transition duration-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
          quantityValueClassName="text-sm font-semibold text-white"
        />
      </div>
    </article>
  );
}

export default function FeaturedCategories() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const { loading, featuredItems, sections } = useLiveMenu();

  // Dishes flagged as featured in the admin panel win. When none are flagged, show the
  // Chaap Specialties dishes (this section is "Explore Our Signature Chaap").
  const { dishes, label } = useMemo(() => {
    const sectionByItemId = new Map<string, { id: string; title: string }>();
    for (const section of sections) {
      for (const item of section.items) {
        sectionByItemId.set(item.id, { id: section.id, title: section.title });
      }
    }

    const featured = featuredItems
      .filter((item) => item.isAvailable && sectionByItemId.has(item.id))
      .map((item) => {
        const section = sectionByItemId.get(item.id)!;
        return { item, sectionId: section.id, sectionTitle: section.title };
      });

    if (featured.length > 0) {
      return { dishes: featured.slice(0, HOME_DISH_LIMIT), label: "Featured" };
    }

    const signatureSection =
      sections.find((section) =>
        SIGNATURE_SECTION_KEYS.includes(section.id) || SIGNATURE_SECTION_KEYS.includes(section.categoryId)
      ) ?? sections[0];

    if (!signatureSection) {
      return { dishes: [] as HomeDish[], label: "Signature" };
    }

    return {
      dishes: signatureSection.items
        .filter((item) => item.isAvailable)
        .slice(0, HOME_DISH_LIMIT)
        .map((item) => ({ item, sectionId: signatureSection.id, sectionTitle: signatureSection.title })),
      label: "Signature",
    };
  }, [featuredItems, sections]);

  useEffect(() => {
    const node = sectionRef.current;

    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.18 }
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="categories"
      ref={sectionRef}
      className="relative bg-[#090909] px-4 py-20 sm:px-6 lg:px-8"
      aria-labelledby="featured-categories-title"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div
          className={[
            "mx-auto mb-12 max-w-3xl text-center transition-all duration-700",
            isVisible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
          ].join(" ")}
        >
          <h2
            id="featured-categories-title"
            className="text-3xl font-bold tracking-tight text-white sm:text-4xl"
          >
            Explore Our Signature Chaap
          </h2>
          <p className="mt-4 text-base text-white/75 sm:text-lg">
            Handcrafted recipes, authentic spices, and unforgettable flavours.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true" aria-label="Loading dishes">
            {[0, 1, 2, 3].map((key) => (
              <div key={key} className="h-[26rem] animate-pulse rounded-3xl border border-white/10 bg-white/5" />
            ))}
          </div>
        ) : dishes.length === 0 ? (
          <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-5 text-center text-white/80">
            Our menu is being updated. Please check back shortly.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {dishes.map((dish) => (
              <FeaturedDishCard key={dish.item.id} dish={dish} isVisible={isVisible} label={label} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
