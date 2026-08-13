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
};

type VariantId = "half" | "full";

type OfficialHalfFullPrice = {
  half: number;
  full: number;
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

const OFFICIAL_HALF_FULL_BY_DISH: Record<string, OfficialHalfFullPrice> = {
  "malai-chaap": { half: 149.50, full: 276 },
  "chatpata-chaap": { half: 138, full: 253 },
  "afghani-chaap": { half: 149.50, full: 276 },
  "kfc-latpata-chaap": { half: 161, full: 287.50 },
  "achari-chaap": { half: 138, full: 264.50 },
  "latpata-nagin-chaap": { half: 149.50, full: 264.50 },
  "amritsari-chaap": { half: 138, full: 264.50 },
  "jagga-daku-chaap": { half: 138, full: 264.50 },
  "chilli-chaap": { half: 138, full: 253 },
  "kfc-chaap": { half: 149.50, full: 253 },

  "paneer-tikka": { half: 138, full: 264.50 },
  "paneer-malai-tikka": { half: 149.50, full: 287.50 },
  "paneer-achari-tikka": { half: 138, full: 264.50 },
  "paneer-hariyali-tikka": { half: 149.50, full: 287.50 },

  "paneer-chilli-fry": { half: 138, full: 207 },
  "mushroom-chilli": { half: 149.50, full: 218.50 },
  "potato-chilli": { half: 126.50, full: 195.50 },
  "crispy-baby-corn-chilli": { half: 149.50, full: 241.50 },
  "honey-chilli-potato": { half: 80.50, full: 138 },
  "crispy-corn-chilli": { half: 126.50, full: 218.50 },
  "paneer-65": { half: 138, full: 253 },
  "paneer-kurkure": { half: 149.50, full: 287.50 },

  "veg-manchurian": { half: 103.50, full: 184 },
  "paneer-manchurian": { half: 126.50, full: 207 },

  "veg-chaap-rogan-josh": { half: 184, full: 345 },
  "kadhai-chaap": { half: 184, full: 345 },
  "chaap-do-pyaza": { half: 184, full: 345 },
  "soya-chaap-keema": { half: 184, full: 345 },

  "mix-veg-noodles": { half: 103.50, full: 195.50 },
  "paneer-noodles": { half: 92, full: 172.50 },
  "veg-noodles": { half: 69, full: 138 },
  "veg-hakka-noodles": { half: 103.50, full: 184 },
  "veg-chilli-garlic-noodles": { half: 92, full: 161 },

  "chaap-dum-biryani": { half: 138, full: 264.50 },
  "veg-fried-rice": { half: 69, full: 126.50 },
  "mix-veg-fried-rice": { half: 92, full: 172.50 },
  "paneer-fried-rice": { half: 92, full: 149.50 },
  "veg-chilli-garlic-rice": { half: 80.50, full: 172.50 },
};

function getOfficialHalfFullPrice(name: string): OfficialHalfFullPrice | null {
  const key = normalizeCategory(name);
  return OFFICIAL_HALF_FULL_BY_DISH[key] ?? null;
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

function resolveCategoryImage(categoryId: string, categoryLabel: string): string {
  const byId = CATEGORY_IMAGE_BY_ID[categoryId];
  if (byId) {
    return byId;
  }

  const normalizedLabel = normalizeCategory(categoryLabel);
  const byTitle = CATEGORY_IMAGE_BY_TITLE[normalizedLabel] ?? CATEGORY_IMAGE_BY_TITLE[categoryLabel.toLowerCase()];
  if (byTitle) {
    return byTitle;
  }

  console.error(`Missing category image mapping for: ${categoryId || categoryLabel}`);
  return "";
}

function getDishImage(itemName: string, sectionId: string, category: string): string {
  const normalizedName = normalizeCategory(itemName);
  const dishImage = DISH_IMAGE_BY_NAME[normalizedName];

  if (dishImage) {
    return dishImage;
  }

  const categoryImage = resolveCategoryImage(sectionId, category);
  if (categoryImage) {
    console.warn(`Missing dish mapping for ${itemName}; using category-specific image for ${category}`);
    return categoryImage;
  }

  console.error(`Missing dish and category image mapping for ${itemName} in ${category}`);
  return CATEGORY_IMAGE_BY_ID.all;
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
  const dishImage = getDishImage(item.name, sectionId, sectionTitle);
  const categoryImage = resolveCategoryImage(sectionId, sectionTitle) || CATEGORY_IMAGE_BY_ID.all;
  const [imageSrc, setImageSrc] = useState(dishImage);
  const officialHalfFull = getOfficialHalfFullPrice(item.name);
  const hasHalfFull = officialHalfFull !== null;
  const [selectedVariant, setSelectedVariant] = useState<VariantId>("half");

  const selectedPrice = hasHalfFull
    ? selectedVariant === "half"
      ? officialHalfFull.half
      : officialHalfFull.full
    : item.price;

  const cartItem = createCartItemInput({
    menuItemId: item.id || sectionId,
    name: item.name,
    image: imageSrc,
    categoryId: sectionId,
    category: sectionTitle,
    pricingModel: hasHalfFull ? "half_full" : "single",
    variantId: hasHalfFull ? selectedVariant : "single",
    variantLabel: hasHalfFull ? (selectedVariant === "half" ? "Half" : "Full") : "Single",
    unitPrice: selectedPrice,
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

        <p className="mt-1 text-[17px] font-bold text-[#FF5A00]">
          {hasHalfFull ? `From ${formatPrice(officialHalfFull.half)}` : formatPrice(item.price)}
        </p>

        {hasHalfFull ? (
          <div className="mt-[5px] grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedVariant("half")}
              className={[
                "inline-flex h-[29px] items-center justify-center rounded-[14px] border px-1 text-[11px] font-semibold transition-all duration-200",
                selectedVariant === "half"
                  ? "border-[#FF6B00] bg-[#FFF4EA] text-[#FF5A00]"
                  : "border-[#E2E2E2] bg-white text-[#333333] hover:border-[#ffd0b3]",
              ].join(" ")}
            >
              {`Half ${formatPrice(officialHalfFull.half)}`}
            </button>
            <button
              type="button"
              onClick={() => setSelectedVariant("full")}
              className={[
                "inline-flex h-[29px] items-center justify-center rounded-[14px] border px-1 text-[11px] font-semibold transition-all duration-200",
                selectedVariant === "full"
                  ? "border-[#FF6B00] bg-[#FFF4EA] text-[#FF5A00]"
                  : "border-[#E2E2E2] bg-white text-[#333333] hover:border-[#ffd0b3]",
              ].join(" ")}
            >
              {`Full ${formatPrice(officialHalfFull.full)}`}
            </button>
          </div>
        ) : null}

        <div className="mt-1 flex items-center justify-between gap-2">
          <SpiceLevel level={item.spiceLevel} />
          {!item.isAvailable ? (
            <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600">
              Out Of Stock
            </span>
          ) : null}
        </div>

        <CartAction
          item={cartItem}
          disabled={!item.isAvailable}
          disabledLabel="Out Of Stock"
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
          const mappedSectionImage = resolveCategoryImage(section.id, section.title);
          const sectionRepresentative = getRepresentativeItemImage(section.items);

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
              {categoryChips.map((chip, index) => {
                const isActive = activeChip === chip.id;
                const shouldCenterSecondRowStart = categoryChips.length === 13 && index === 7;

                return (
                  <button
                    id={`chip-${chip.id}`}
                    key={chip.id}
                    type="button"
                    onClick={() => handleChipClick(chip.id)}
                    aria-pressed={isActive}
                    className={[
                      "group flex w-full min-w-0 flex-col items-center justify-start gap-2 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] focus-visible:ring-offset-2",
                      shouldCenterSecondRowStart ? "lg:col-start-2 xl:col-start-2" : "",
                    ].join(" ")}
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
