"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import Navbar from "../layout/navbar";
import ProductOrderModal, { type ProductOrderItem } from "./product-order-modal";

type MenuTag = "bestSeller" | "chef";

type MenuItem = {
  name: string;
  description: string;
  price: string;
  image: string;
  spiceLevel: "Mild" | "Medium" | "Hot";
  tags?: MenuTag[];
};

type MenuSection = {
  id: string;
  title: string;
  items: ReadonlyArray<MenuItem>;
};

const sections: ReadonlyArray<MenuSection> = [
  {
    id: "soya-classics",
    title: "Soya Chaap Classics",
    items: [
      {
        name: "Malai Chaap",
        description: "Creamy and smoky chaap finished with rich malai spices.",
        price: "₹260",
        image: "/images/categories/malai-chaap.jpg",
        spiceLevel: "Mild",
        tags: ["bestSeller"],
      },
      {
        name: "Afghani",
        description: "Velvety afghani marinade with charcoal-seared depth.",
        price: "₹260",
        image: "/images/categories/afghani-chaap.jpg",
        spiceLevel: "Mild",
      },
      {
        name: "Achari",
        description: "Tangy pickle-inspired spices balanced with grilled notes.",
        price: "₹260",
        image: "/images/categories/achari-chaap.jpg",
        spiceLevel: "Medium",
      },
      {
        name: "Hariyali",
        description: "Fresh herb-forward marinade with a vibrant finish.",
        price: "₹260",
        image: "/images/categories/hariyali-chaap.jpg",
        spiceLevel: "Medium",
      },
    ],
  },
  {
    id: "premium-grilled",
    title: "Premium Grilled Chaaps",
    items: [
      {
        name: "Tandoori",
        description: "Classic tandoori roast with deep masala and smoky aroma.",
        price: "₹280",
        image: "/images/categories/tandoori-chaap.jpg",
        spiceLevel: "Hot",
        tags: ["bestSeller", "chef"],
      },
      {
        name: "Butter Masala",
        description: "Silky butter masala glaze layered on char-grilled chaap.",
        price: "₹289",
        image: "/images/categories/butter-masala.jpg",
        spiceLevel: "Medium",
        tags: ["chef"],
      },
      {
        name: "Kali Mirch Chaap",
        description: "Pepper-crusted chaap with rich smoky undertones.",
        price: "₹289",
        image: "/images/categories/malai-chaap.jpg",
        spiceLevel: "Hot",
      },
    ],
  },
  {
    id: "rolls",
    title: "Rolls",
    items: [
      {
        name: "Signature Chaap Rolls",
        description: "Soft wraps loaded with grilled chaap, sauces, and salad.",
        price: "₹199",
        image: "/images/categories/chaap-rolls.jpg",
        spiceLevel: "Medium",
        tags: ["bestSeller"],
      },
      {
        name: "Achari Roll",
        description: "Tangy, spicy achari profile in a warm roomali wrap.",
        price: "₹199",
        image: "/images/categories/chaap-rolls.jpg",
        spiceLevel: "Hot",
      },
      {
        name: "Malai Roll",
        description: "Creamy, mild, and juicy roll for a rich bite.",
        price: "₹199",
        image: "/images/categories/chaap-rolls.jpg",
        spiceLevel: "Mild",
      },
    ],
  },
  {
    id: "platters",
    title: "Platters",
    items: [
      {
        name: "Mixed Chaap Platter",
        description: "Chef-curated spread of signature grilled chaap varieties.",
        price: "₹549",
        image: "/images/categories/tandoori-chaap.jpg",
        spiceLevel: "Medium",
        tags: ["chef"],
      },
      {
        name: "Family Platter",
        description: "A hearty assortment crafted for 3 to 4 guests.",
        price: "₹899",
        image: "/images/categories/malai-chaap.jpg",
        spiceLevel: "Medium",
        tags: ["bestSeller"],
      },
    ],
  },
  {
    id: "beverages",
    title: "Beverages",
    items: [
      {
        name: "Fresh Lime Soda",
        description: "Freshly squeezed lime with chilled soda, available in Sweet, Salted or Mixed.",
        price: "₹99",
        image: "/images/menu/beverages/fresh-lime-soda.jpg",
        spiceLevel: "Mild",
      },
      {
        name: "Soft Drinks",
        description: "Choose from Coca-Cola, Pepsi, Sprite, Fanta or Thums Up served chilled.",
        price: "₹79",
        image: "/images/menu/beverages/soft-drinks.jpg",
        spiceLevel: "Mild",
      },
      {
        name: "Mineral Water",
        description: "Packaged drinking water served chilled.",
        price: "₹30",
        image: "/images/menu/beverages/mineral-water.jpg",
        spiceLevel: "Mild",
      },
    ],
  },
];

const categoryChips: ReadonlyArray<{ id: string; label: string }> = [
  { id: "all", label: "All" },
  { id: "soya-classics", label: "Soya Classics" },
  { id: "premium-grilled", label: "Premium Grilled" },
  { id: "rolls", label: "Rolls" },
  { id: "platters", label: "Platters" },
  { id: "beverages", label: "Beverages" },
];

function StatusBadge({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#FFC107]/45 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-[#FFC107]">
      {children}
    </span>
  );
}

function VegBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#44C566]/65 bg-[#44C566]/15 px-2.5 py-1 text-[11px] font-semibold text-[#9CF0B0]">
      <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border border-[#44C566]/80">
        <span className="h-1.5 w-1.5 rounded-full bg-[#44C566]" />
      </span>
      Veg
    </span>
  );
}

function SpiceLevel({ level }: { level: MenuItem["spiceLevel"] }) {
  const count = level === "Mild" ? 1 : level === "Medium" ? 2 : 3;

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/80">
      <span>{level}</span>
      <span className="inline-flex gap-1" aria-hidden="true">
        {[0, 1, 2].map((dot) => (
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
        Best Seller
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full border border-[#FF6B00]/60 bg-[#FF6B00]/14 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#FF6B00]">
      Chef Recommendation
    </span>
  );
}

function MenuCard({ item, onOrderNow }: { item: MenuItem; onOrderNow: (item: MenuItem) => void }) {
  const bestSeller = item.tags?.includes("bestSeller");
  const chefRecommendation = item.tags?.includes("chef");

  return (
    <motion.article
      whileHover={{ y: -8 }}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md transition duration-300 hover:border-[#FF6B00]/60 hover:shadow-[0_26px_60px_rgba(255,107,0,0.26)]"
    >
      <div className="relative h-60 w-full overflow-hidden">
        <Image
          src={item.image}
          alt={item.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.07]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        {bestSeller || chefRecommendation ? (
          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            {bestSeller ? <ItemTag tag="bestSeller" /> : null}
            {chefRecommendation ? <ItemTag tag="chef" /> : null}
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-6">
        <div className="flex min-h-[56px] items-start justify-between gap-2">
          <h3 className="line-clamp-2 min-h-[56px] text-xl font-semibold tracking-tight text-white">
            {item.name}
          </h3>
          <VegBadge />
        </div>

        <p className="text-lg font-semibold text-[#FF6B00]">{item.price}</p>

        <div className="flex items-center justify-between gap-2">
          <SpiceLevel level={item.spiceLevel} />
        </div>

        <p className="line-clamp-2 min-h-[48px] text-sm leading-relaxed text-white/75">{item.description}</p>

        <button
          type="button"
          onClick={() => onOrderNow(item)}
          className="mt-auto inline-flex w-full items-center justify-center rounded-full border border-[#FF6B00]/60 bg-[#FF6B00]/15 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-[#FF6B00] hover:to-[#E53935] hover:text-white hover:shadow-[0_12px_24px_rgba(255,107,0,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
        >
          Order Now
        </button>
      </div>
    </motion.article>
  );
}

export default function SignatureMenuPage() {
  const [activeChip, setActiveChip] = useState(() => {
    if (typeof window === "undefined") {
      return "all";
    }

    const hash = window.location.hash.replace("#", "");
    const exists = sections.some((section) => section.id === hash);
    return exists ? hash : "all";
  });
  const [selectedProduct, setSelectedProduct] = useState<ProductOrderItem | null>(null);

  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    if (!hash) {
      return;
    }

    const exists = sections.some((section) => section.id === hash);
    if (!exists) {
      return;
    }

    window.requestAnimationFrame(() => {
      document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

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

    sections.forEach((section) => {
      const element = document.getElementById(section.id);
      if (element) {
        observer.observe(element);
      }
    });

    return () => observer.disconnect();
  }, []);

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
            {sections.map((section) => (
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
                      key={`${section.id}-${item.name}`}
                      item={item}
                      onOrderNow={(menuItem) =>
                        setSelectedProduct({
                          name: menuItem.name,
                          description: menuItem.description,
                          price: menuItem.price,
                          image: menuItem.image,
                        })
                      }
                    />
                  ))}
                </div>
              </motion.section>
            ))}
          </div>
        </section>
      </main>

      <ProductOrderModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </div>
  );
}
