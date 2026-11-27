"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import Navbar from "../layout/navbar";
import CartAction from "../cart/cart-action";
import CartDrawer from "../cart/cart-drawer";
import { createCartItemInput } from "../../hooks/cart-utils";
import { useLiveMenu } from "../../hooks/use-live-menu";
import { type PortionId, type PortionOption } from "../../lib/menu-pricing";
import { pickDishImage } from "../../lib/dish-image";
import { isUploadedImage } from "../../lib/admin/image-upload";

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
      <span className="inline-flex h-[21px] items-center gap-1 rounded-full border border-[#44C566]/45 bg-white/95 px-2.5 text-[11px] font-semibold text-[#2f8f49] shadow-[0_1px_3px_rgba(0,0,0,0.08)] backdrop-blur-[1px]">
        <span className="inline-flex h-3 w-3 items-center justify-center rounded-[3px] border border-[#44C566]/70">
          <span className="h-1.5 w-1.5 rounded-full bg-[#44C566]" />
        </span>
        Veg
      </span>
    );
  }

  return (
    <span className="inline-flex h-[22px] items-center gap-1 rounded-full border border-[#E53935]/55 bg-white px-2.5 text-[11px] font-semibold text-[#be2e2b] shadow-[0_1px_4px_rgba(0,0,0,0.08)]">
      <span className="inline-flex h-3 w-3 items-center justify-center rounded-[3px] border border-[#E53935]/70">
        <span className="h-1.5 w-1.5 rounded-full bg-[#E53935]" />
      </span>
      Non-Veg
    </span>
  );
}

function SpiceLevel({ level }: { level: "Mild" | "Medium" | "Hot" | "Extra Hot" }) {
  const count = level === "Mild" ? 1 : level === "Medium" ? 2 : level === "Hot" ? 3 : 4;

  return (
    <div className="inline-flex h-5 items-center gap-1 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-1.5 text-[9px] font-medium text-[#4a4a4a]">
      <span>{level}</span>
      <span className="inline-flex gap-1" aria-hidden="true">
        {[0, 1, 2, 3].map((dot) => (
          <span
            key={dot}
            className={`h-[3px] w-[3px] rounded-full ${dot < count ? "bg-[#FF6B00]" : "bg-[#d8d8d8]"}`}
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
  portions: PortionOption[];
};

type CategoryChip = {
  id: string;
  label: string;
  count: number;
  imageSrc: string;
  fallbackImageSrc: string;
};

function normalizeCategory(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

const CATEGORY_IMAGE_BY_ID: Record<string, string> = {
  all: "/images/categories/all.webp",
  "chaap-specialties": "/images/menu/chaap/malai-chaap.jpg",
  momos: "/images/menu/momos/steam-momos.jpg",
  "tandoor-starters": "/images/categories/tandoor-starters.webp",
  "chinese-starters": "/images/categories/chinese-starters.webp",
  manchurian: "/images/categories/manchurian.webp",
  "main-course-gravy": "/images/categories/main-course-gravy.webp",
  noodles: "/images/categories/noodles.webp",
  "rice-biryani": "/images/categories/rice-biryani.webp",
  dosa: "/images/categories/dosa.webp",
  pizza: "/images/categories/pizza.webp",
  "spring-rolls": "/images/categories/spring-rolls.webp",
  "sandwich-burger": "/images/categories/sandwich-burger.webp",
  "breads-beverages": "/images/categories/breads-beverages.webp",
};

const CATEGORY_IMAGE_BY_TITLE: Record<string, string> = {
  all: "/images/categories/all.webp",
  "chaap-specialties": "/images/menu/chaap/malai-chaap.jpg",
  momos: "/images/menu/momos/steam-momos.jpg",
  "tandoor-starters": "/images/categories/tandoor-starters.webp",
  "chinese-starters": "/images/categories/chinese-starters.webp",
  manchurian: "/images/categories/manchurian.webp",
  "main-course-gravy": "/images/categories/main-course-gravy.webp",
  noodles: "/images/categories/noodles.webp",
  "rice-biryani": "/images/categories/rice-biryani.webp",
  dosa: "/images/categories/dosa.webp",
  pizza: "/images/categories/pizza.webp",
  "spring-rolls": "/images/categories/spring-rolls.webp",
  "sandwich-burger": "/images/categories/sandwich-burger.webp",
  "breads-beverages": "/images/categories/breads-beverages.webp",
};

const NEUTRAL_CATEGORY_IMAGE = "/images/categories/neutral.webp";

const DISH_IMAGE_BY_NAME: Record<string, string> = {
  "malai-chaap": "/images/menu/chaap/malai-chaap.jpg",
  "chatpata-chaap": "/images/menu/chaap/chatpata-chaap.jpg",
  "afghani-chaap": "/images/menu/chaap/afghani-chaap.jpg",
  "kfc-latpata-chaap": "/images/menu/chaap/kfc-latpata-chaap.jpg",
  "achari-chaap": "/images/menu/chaap/achari-chaap.jpg",
  "latpata-nagin-chaap": "/images/menu/chaap/latpata-nagin-chaap.jpg",
  "amritsari-chaap": "/images/menu/chaap/amritsari-chaap.jpg",
  "jagga-daku-chaap": "/images/menu/chaap/jagga-daku-chaap.jpg",
  "chilli-chaap": "/images/menu/chaap/chilli-chaap.jpg",
  "kfc-chaap": "/images/menu/chaap/kfc-chaap.jpg",
  "steam-momos": "/images/menu/momos/steam-momos.jpg",
  "paneer-steam-momos": "/images/menu/momos/paneer-steam-momos.jpg",
  "fried-momos": "/images/menu/momos/fried-momos.jpg",
  "paneer-fried-momos": "/images/menu/momos/paneer-fried-momos.jpg",
  "crispy-momos": "/images/menu/momos/crispy-momos.jpg",
  "afghani-momos": "/images/menu/momos/afghani-momos.jpg",
  "paneer-tikka": "/images/menu/tandoor-starters/paneer-tikka.jpg",
  "paneer-malai-tikka": "/images/menu/tandoor-starters/paneer-malai-tikka.jpg",
  "paneer-achari-tikka": "/images/menu/tandoor-starters/paneer-achari-tikka.jpg",
  "paneer-hariyali-tikka": "/images/menu/tandoor-starters/paneer-hariyali-tikka.jpg",
  "paneer-chilli-fry": "/images/menu/chinese-starters/paneer-chilli-fry.jpg",
  "mushroom-chilli": "/images/menu/chinese-starters/mushroom-chilli.jpg",
  "potato-chilli": "/images/menu/chinese-starters/potato-chilli.jpg",
  "crispy-baby-corn-chilli": "/images/menu/chinese-starters/crispy-baby-corn-chilli.jpg",
  "honey-chilli-potato": "/images/menu/chinese-starters/honey-chilli-potato.jpg",
  "crispy-corn-chilli": "/images/menu/chinese-starters/crispy-corn-chilli.jpg",
  "paneer-65": "/images/menu/chinese-starters/paneer-65.jpg",
  "paneer-kurkure": "/images/menu/chinese-starters/paneer-kurkure.jpg",
  "veg-manchurian": "/images/menu/manchurian/veg-manchurian.jpg",
  "paneer-manchurian": "/images/menu/manchurian/paneer-manchurian.jpg",
  "veg-chaap-rogan-josh": "/images/menu/main-course-gravy/veg-chaap-rogan-josh.jpg",
  "kadhai-chaap": "/images/menu/main-course-gravy/kadhai-chaap.jpg",
  "chaap-do-pyaza": "/images/menu/main-course-gravy/chaap-do-pyaza.jpg",
  "soya-chaap-keema": "/images/menu/main-course-gravy/soya-chaap-keema.jpg",
  "mix-veg-noodles": "/images/menu/noodles/mix-veg-noodles.jpg",
  "paneer-noodles": "/images/menu/noodles/paneer-noodles.jpg",
  "veg-noodles": "/images/menu/noodles/veg-noodles.jpg",
  "veg-hakka-noodles": "/images/menu/noodles/veg-hakka-noodles.jpg",
  "veg-chilli-garlic-noodles": "/images/menu/noodles/veg-chilli-garlic-noodles.jpg",
  "chaap-dum-biryani": "/images/menu/rice-biryani/chaap-dum-biryani.jpg",
  "veg-fried-rice": "/images/menu/rice-biryani/veg-fried-rice.jpg",
  "mix-veg-fried-rice": "/images/menu/rice-biryani/mix-veg-fried-rice.jpg",
  "paneer-fried-rice": "/images/menu/rice-biryani/paneer-fried-rice.jpg",
  "veg-chilli-garlic-rice": "/images/menu/rice-biryani/veg-chilli-garlic-rice.jpg",
  "plain-dosa": "/images/menu/dosa/plain-dosa.jpg",
  "masala-dosa": "/images/menu/dosa/masala-dosa.jpg",
  "cheese-dosa": "/images/menu/dosa/cheese-dosa.jpg",
  "paneer-dosa": "/images/menu/dosa/paneer-dosa.jpg",
  "farm-house-pizza": "/images/menu/pizza/farm-house-pizza.jpg",
  "paneer-pizza": "/images/menu/pizza/paneer-pizza.jpg",
  "mushroom-pizza": "/images/menu/pizza/mushroom-pizza.jpg",
  "margherita-pizza": "/images/menu/pizza/margherita-pizza.jpg",
  "veg-spring-roll": "/images/menu/spring-rolls/veg-spring-roll.jpg",
  "paneer-spring-roll": "/images/menu/spring-rolls/paneer-spring-roll.jpg",
  "mushroom-spring-roll": "/images/menu/spring-rolls/mushroom-spring-roll.jpg",
  "cheese-spring-roll": "/images/menu/spring-rolls/cheese-spring-roll.jpg",
  "mix-spring-roll": "/images/menu/spring-rolls/mix-spring-roll.jpg",
  "veg-sandwich": "/images/menu/sandwich-burger/veg-sandwich.jpg",
  "veg-cheese-grill-sandwich": "/images/menu/sandwich-burger/veg-cheese-grill-sandwich.jpg",
  "paneer-grill-sandwich": "/images/menu/sandwich-burger/paneer-grill-sandwich.jpg",
  "veg-club-sandwich": "/images/menu/sandwich-burger/veg-club-sandwich.jpg",
  "veg-burger-cheese": "/images/menu/sandwich-burger/veg-burger-cheese.jpg",
  "paneer-burger": "/images/menu/sandwich-burger/paneer-burger.jpg",
  "tandoori-roti-butter": "/images/menu/beverages/tandoori-roti-butter.jpg",
  "garlic-naan-cheese": "/images/menu/beverages/garlic-naan-cheese.jpg",
  "rumali-roti": "/images/menu/beverages/rumali-roti.jpg",
  "french-fries": "/images/menu/beverages/french-fries.jpg",
  "cold-coffee-ice-cream": "/images/menu/beverages/cold-coffee-ice-cream.jpg",
  "hot-coffee": "/images/menu/beverages/hot-coffee.jpg",
};

/** Bundled photo for a category, or "" when there is none (e.g. a newly added category). */
export function findBundledCategoryImage(categoryId: string, categoryLabel: string): string {
  const byId = CATEGORY_IMAGE_BY_ID[categoryId];
  if (byId) {
    return byId;
  }

  const normalizedLabel = normalizeCategory(categoryLabel);
  return CATEGORY_IMAGE_BY_TITLE[normalizedLabel] ?? CATEGORY_IMAGE_BY_TITLE[categoryLabel.toLowerCase()] ?? "";
}

function resolveCategoryImage(categoryId: string, categoryLabel: string): string {
  const bundled = findBundledCategoryImage(categoryId, categoryLabel);

  if (!bundled) {
    console.error(`Missing category image mapping for: ${categoryId || categoryLabel}`);
  }

  return bundled;
}

export function getDishImage(itemName: string, sectionId: string, category: string): string {
  const normalizedName = normalizeCategory(itemName);
  const dishImage = DISH_IMAGE_BY_NAME[normalizedName];

  if (dishImage) {
    return dishImage;
  }

  // Dishes and categories added from the admin panel have no bundled photo; fall back quietly.
  return findBundledCategoryImage(sectionId, category) || CATEGORY_IMAGE_BY_ID.all;
}

function CategoryCardImage({ src, fallbackSrc, alt }: { src: string; fallbackSrc: string; alt: string }) {
  const [imageSrc, setImageSrc] = useState(src || fallbackSrc || NEUTRAL_CATEGORY_IMAGE);

  return (
    <Image
      src={imageSrc}
      alt={alt}
      fill
      sizes="100px"
      className="object-cover transition-transform duration-200 group-hover:scale-[1.04]"
      onError={() => {
        if (imageSrc !== fallbackSrc && fallbackSrc) {
          setImageSrc(fallbackSrc);
          return;
        }

        if (imageSrc !== NEUTRAL_CATEGORY_IMAGE) {
          setImageSrc(NEUTRAL_CATEGORY_IMAGE);
          return;
        }

        console.error(`Category image missing or invalid for ${alt}: ${src}`);
      }}
    />
  );
}

function MenuCard({ item, sectionId, sectionTitle }: { item: CardItem; sectionId: string; sectionTitle: string }) {
  const featured = item.isFeatured;
  const dishImage = pickDishImage(item.image, getDishImage(item.name, sectionId, sectionTitle));
  const categoryImage = findBundledCategoryImage(sectionId, sectionTitle) || CATEGORY_IMAGE_BY_ID.all;
  const [imageSrc, setImageSrc] = useState(dishImage);
  // Prices and portions come from Firestore (menuItems) via lib/menu-pricing.
  const hasPortions = item.portions.length === 2;
  const [selectedPortionId, setSelectedPortionId] = useState<PortionId>(item.portions[0]?.id ?? "single");
  const selectedPortion = item.portions.find((portion) => portion.id === selectedPortionId) ?? item.portions[0] ?? null;
  const isOrderable = item.isAvailable && selectedPortion !== null;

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

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="group flex h-full w-full max-w-[292px] flex-col overflow-hidden rounded-[16px] border border-[#EAEAEA] bg-white shadow-[0_3px_12px_rgba(15,23,42,0.08)] transition-all duration-[220ms] ease-in-out hover:shadow-[0_8px_20px_rgba(15,23,42,0.12)]"
    >
      <div className="relative h-[132px] w-full overflow-hidden rounded-t-[16px]">
        <Image
          src={imageSrc}
          alt={item.name}
          fill
          sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 292px"
          className="object-cover transition-transform duration-[250ms] ease-in-out group-hover:scale-[1.02]"
          onError={() => {
            if (imageSrc !== categoryImage) {
              setImageSrc(categoryImage);
              return;
            }

            if (imageSrc !== CATEGORY_IMAGE_BY_ID.all) {
              setImageSrc(CATEGORY_IMAGE_BY_ID.all);
            }
          }}
        />
        <div className="absolute left-2 top-2">
          <VegBadge isVeg={item.isVeg} />
        </div>
        {!item.isAvailable ? (
          <div className="absolute inset-0 flex items-center justify-center bg-white/55">
            <span className="rounded-full bg-red-600 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow">
              Out of Stock
            </span>
          </div>
        ) : null}
        {featured ? (
          <div className="absolute right-2 top-2 flex flex-wrap gap-2">
            <ItemTag tag="bestSeller" />
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col px-3 py-2.5">
        <h3 className="line-clamp-2 text-[15px] font-bold leading-[1.25] tracking-tight text-[#1F1F1F]">{item.name}</h3>

        {item.description ? (
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-[#686868]">{item.description}</p>
        ) : null}

        <p className={`mt-1 text-[17px] font-bold ${item.isAvailable ? "text-[#FF5A00]" : "text-[#9a9a9a]"}`}>
          {hasPortions ? `From ${formatPrice(item.price)}` : formatPrice(selectedPortion?.price ?? item.price)}
        </p>

        {hasPortions ? (
          <div className="mt-[5px] grid grid-cols-2 gap-1.5" role="group" aria-label={`${item.name} portion`}>
            {item.portions.map((portion) => (
              <button
                key={portion.id}
                type="button"
                disabled={!item.isAvailable}
                aria-pressed={selectedPortionId === portion.id}
                onClick={() => setSelectedPortionId(portion.id)}
                className={[
                  "inline-flex min-h-[29px] items-center justify-center rounded-[14px] border px-1 py-0.5 text-center text-[11px] font-semibold leading-tight transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60",
                  selectedPortionId === portion.id
                    ? "border-[#FF6B00] bg-[#FFF4EA] text-[#FF5A00]"
                    : "border-[#E2E2E2] bg-white text-[#333333] hover:border-[#ffd0b3]",
                ].join(" ")}
              >
                {`${portion.label} ${formatPrice(portion.price)}`}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-1 flex items-center justify-between gap-2">
          <SpiceLevel level={item.spiceLevel} />
        </div>

        <CartAction
          item={cartItem}
          disabled={!isOrderable}
          disabledLabel="Out of Stock"
          disabledClassName="mt-1.5 inline-flex h-[34px] w-full cursor-not-allowed items-center justify-center rounded-[18px] border border-red-300 bg-red-50 px-4 text-[11px] font-bold tracking-[0.04em] text-red-600"
          addLabel="+ ADD"
          decreaseLabel="−"
          increaseLabel="+"
          addButtonClassName="mt-1.5 inline-flex h-[34px] w-full items-center justify-center rounded-[18px] border border-[#FF6B00] bg-[#FF6B00] px-4 text-[11px] font-bold tracking-[0.04em] text-white transition-all duration-[180ms] ease-in-out hover:-translate-y-[1px] hover:bg-[#eb6300] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
          quantityWrapClassName="mt-1.5 inline-flex h-[34px] w-full items-center justify-between rounded-[18px] border border-[#E2E2E2] bg-white px-3"
          quantityButtonClassName="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-[#E6E6E6] px-2 text-[14px] font-bold leading-none text-[#FF5A00] transition-all duration-[180ms] ease-in-out hover:bg-[#fff3eb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
          quantityValueClassName="text-[12px] font-bold text-[#1f1f1f]"
        />
      </div>
    </motion.article>
  );
}

export default function SignatureMenuPage() {
  const { loading, error, isConfigured, sections, menuItems } = useLiveMenu();

  const isUsableCategoryPhoto = useCallback((imagePath: string): boolean => {
    const normalized = imagePath.trim().toLowerCase();
    if (!normalized) {
      return false;
    }

    if (normalized.includes("/images/menu-generated/") || normalized.endsWith(".svg")) {
      return false;
    }

    // Current Firestore menu item values point to /images/menu/* which are missing locally.
    if (normalized.startsWith("/images/menu/")) {
      return false;
    }

    // Dish photos uploaded in the admin panel belong to the dish, not to its category icon.
    if (normalized.startsWith("data:") || normalized.startsWith("https://")) {
      return false;
    }

    return true;
  }, []);

  const getRepresentativeItemImage = useCallback(
    (items: Array<{ image: string; isAvailable: boolean }>): string => {
      const availableWithImage = items.find((item) => item.isAvailable && isUsableCategoryPhoto(item.image));
      if (availableWithImage) {
        return availableWithImage.image;
      }

      const withImage = items.find((item) => isUsableCategoryPhoto(item.image));
      return withImage?.image ?? "";
    },
    [isUsableCategoryPhoto]
  );

  const totalAvailableItems = useMemo(
    () => menuItems.filter((item) => item.isAvailable).length,
    [menuItems]
  );

  const categoryChips = useMemo<CategoryChip[]>(
    () => {
      const allRepresentative = getRepresentativeItemImage(menuItems);

      return [
        {
          id: "all",
          label: "All",
          count: totalAvailableItems,
          imageSrc: allRepresentative || resolveCategoryImage("all", "All"),
          fallbackImageSrc: resolveCategoryImage("all", "All"),
        },
        ...sections.map((section) => {
          // An image uploaded for the category in the admin panel wins; otherwise the bundled photo.
          const mappedSectionImage = pickDishImage(
            section.image,
            findBundledCategoryImage(section.id, section.title) || NEUTRAL_CATEGORY_IMAGE
          );
          const sectionRepresentative = isUploadedImage(section.image) ? "" : getRepresentativeItemImage(section.items);

          return {
            id: section.id,
            label: section.title,
            count: section.items.filter((item) => item.isAvailable).length,
            imageSrc: sectionRepresentative || mappedSectionImage,
            fallbackImageSrc: mappedSectionImage,
          };
        }),
      ];
    },
    [sections, totalAvailableItems, menuItems, getRepresentativeItemImage]
  );

  const [activeChip, setActiveChip] = useState("all");

  const sectionIdByNormalizedKey = useMemo(() => {
    const map = new Map<string, string>();

    for (const section of sections) {
      const candidates = [section.id, section.categoryId, section.title];
      for (const candidate of candidates) {
        const normalized = normalizeCategory(candidate);
        if (normalized && !map.has(normalized)) {
          map.set(normalized, section.id);
        }
      }
    }

    return map;
  }, [sections]);

  const resolveSectionId = useCallback(
    (value: string): string => {
      if (!value) {
        return "";
      }

      const normalized = normalizeCategory(value);
      if (!normalized) {
        return "";
      }

      if (normalized === "all") {
        return "all";
      }

      const mapped = sectionIdByNormalizedKey.get(normalized);
      if (mapped) {
        return mapped;
      }

      const directMatch = sections.find((section) => {
        const candidates = [section.id, section.categoryId, section.title];
        return candidates.some((candidate) => normalizeCategory(candidate) === normalized);
      });

      return directMatch?.id ?? "";
    },
    [sectionIdByNormalizedKey, sections]
  );

  const visibleSections = useMemo(
    () => {
      if (activeChip === "all") {
        return sections;
      }

      const resolvedActive = resolveSectionId(activeChip);
      if (!resolvedActive) {
        return [];
      }

      return sections.filter((section) => section.id === resolvedActive);
    },
    [activeChip, sections, resolveSectionId]
  );

  const scrollToCategoryTarget = useCallback((targetId: string) => {
    const tryScroll = (attempt: number) => {
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      if (attempt < 3) {
        window.requestAnimationFrame(() => {
          tryScroll(attempt + 1);
        });
      }
    };

    tryScroll(0);
  }, []);

  useEffect(() => {
    if (sections.length === 0) {
      return;
    }

    const applyHash = () => {
      const hash = window.location.hash.replace("#", "");
      const resolvedHash = resolveSectionId(hash);

      if (!resolvedHash) {
        return;
      }

      window.requestAnimationFrame(() => {
        setActiveChip(resolvedHash);

        if (resolvedHash === "all") {
          scrollToCategoryTarget("menu-dishes");
          return;
        }

        scrollToCategoryTarget(resolvedHash);
      });
    };

    applyHash();
    window.addEventListener("hashchange", applyHash);

    return () => {
      window.removeEventListener("hashchange", applyHash);
    };
  }, [sections, resolveSectionId, scrollToCategoryTarget]);

  const handleChipClick = (id: string) => {
    const resolvedId = resolveSectionId(id);

    if (resolvedId === "all") {
      setActiveChip("all");
      window.history.replaceState(null, "", "/menu#all");
      scrollToCategoryTarget("menu-dishes");
      return;
    }

    if (!resolvedId) {
      return;
    }

    setActiveChip(resolvedId);
    window.history.replaceState(null, "", `/menu#${resolvedId}`);
    scrollToCategoryTarget(resolvedId);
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
              src="/images/branding/chaapwale-logo-2026.jpg"
              alt="ChaapWale.com - Taste of Lucknow, Heart of Jaunpur"
              width={1200}
              height={400}
              quality={75}
              priority
              className="h-auto w-[190px] rounded-md object-contain sm:w-[220px]"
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
                href="https://wa.me/919278309911"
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

        <section id="menu-categories" className="scroll-mt-[122px] px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
          <div className="mx-auto w-full max-w-[1380px] rounded-[24px] border border-[#ececec] bg-white px-4 py-5 shadow-[0_10px_24px_rgba(15,23,42,0.06)] sm:px-6 sm:py-6 lg:px-7">
            <div className="mb-4 flex flex-col gap-1.5 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF6B00]">Browse Menu</p>
                <h2 className="text-[24px] font-bold leading-tight tracking-tight text-[#121212] sm:text-[29px]">Our Categories</h2>
              </div>
              <p className="text-xs font-medium text-[#666666] sm:pb-1 sm:text-sm">Choose a category</p>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:gap-x-5 sm:gap-y-8 md:grid-cols-4 lg:grid-cols-7 lg:gap-x-4 lg:gap-y-10 xl:grid-cols-7 xl:gap-x-5">
              {categoryChips.map((chip) => {
                const isActive = activeChip === chip.id;

                return (
                  <button
                    id={`chip-${chip.id}`}
                    key={chip.id}
                    type="button"
                    onClick={() => handleChipClick(chip.id)}
                    aria-pressed={isActive}
                    className="group flex w-full min-w-0 flex-col items-center justify-start gap-2 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] focus-visible:ring-offset-2"
                  >
                    <div
                      className={[
                        "relative h-[82px] w-[82px] overflow-hidden rounded-full shadow-[0_8px_18px_rgba(15,23,42,0.18)] transition-all duration-200 sm:h-[96px] sm:w-[96px] lg:h-[112px] lg:w-[112px] xl:h-[120px] xl:w-[120px]",
                        isActive
                          ? "ring-2 ring-[#FF6B00] ring-offset-2 ring-offset-white"
                          : "group-hover:scale-[1.02]",
                      ].join(" ")}
                    >
                      <CategoryCardImage
                        key={`${chip.id}-${chip.imageSrc}-${chip.fallbackImageSrc}`}
                        src={chip.imageSrc}
                        fallbackSrc={chip.fallbackImageSrc}
                        alt={chip.label}
                      />
                    </div>

                    <div className="space-y-0.5">
                      <h3 className={["line-clamp-2 text-[13px] font-semibold leading-[1.25] sm:text-[14px]", isActive ? "text-[#FF6B00]" : "text-[#191919]"].join(" ")}>{chip.label}</h3>
                      <p className="text-[11px] font-medium text-[#666666]">
                        {chip.count} {chip.count === 1 ? "dish" : "dishes"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section id="menu-dishes" className="scroll-mt-[122px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-12">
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
              visibleSections.map((section) => (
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

                  <div className="grid grid-cols-1 items-stretch justify-items-center gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
