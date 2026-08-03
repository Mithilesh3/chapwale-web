"use client";

import Image from "next/image";
import { motion, type Variants } from "framer-motion";
import { useState } from "react";
import ProductOrderModal, { type ProductOrderItem } from "./product-order-modal";

type SpiceLevel = "Mild" | "Medium" | "Hot";

type MenuItem = {
  name: string;
  description: string;
  price: string;
  image: string;
  spiceLevel: SpiceLevel;
  isBestSeller?: boolean;
};

type MenuCategory = {
  title: string;
  items: ReadonlyArray<MenuItem>;
};

const menuCategories: ReadonlyArray<MenuCategory> = [
  {
    title: "Soya Chaap Classics",
    items: [
      {
        name: "Chatpata Chaap",
        description: "Tangy signature masala glaze with smoky tandoor finish.",
        price: "₹260",
        image: "/images/categories/achari-chaap.jpg",
        spiceLevel: "Medium",
        isBestSeller: true,
      },
      {
        name: "Afghani Chaap",
        description: "Creamy Afghani marinade layered with rich charcoal notes.",
        price: "₹260",
        image: "/images/categories/afghani-chaap.jpg",
        spiceLevel: "Mild",
      },
      {
        name: "Malai Chaap",
        description: "Silky malai coating and delicate spices for smooth flavour.",
        price: "₹260",
        image: "/images/categories/malai-chaap.jpg",
        spiceLevel: "Mild",
        isBestSeller: true,
      },
      {
        name: "Achari Chaap",
        description: "Pickle-inspired boldness balanced with roasted chaap texture.",
        price: "₹260",
        image: "/images/categories/achari-chaap.jpg",
        spiceLevel: "Medium",
      },
      {
        name: "Hyderabadi Chaap",
        description: "Royal Hyderabadi spices with deep smoky and peppery aroma.",
        price: "₹280",
        image: "/images/categories/tandoori-chaap.jpg",
        spiceLevel: "Hot",
      },
    ],
  },
  {
    title: "Premium Grilled Chaaps",
    items: [
      {
        name: "Tandoori Chaap",
        description: "Classic tandoori roast with charred edges and bold masala.",
        price: "₹280",
        image: "/images/categories/tandoori-chaap.jpg",
        spiceLevel: "Medium",
        isBestSeller: true,
      },
      {
        name: "Kali Mirch Chaap",
        description: "Cracked black pepper crust with rich grilled notes.",
        price: "₹280",
        image: "/images/categories/malai-chaap.jpg",
        spiceLevel: "Hot",
      },
      {
        name: "Kurkure Chaap",
        description: "Crisp outer texture with juicy smoky chaap inside.",
        price: "₹290",
        image: "/images/categories/chaap-rolls.jpg",
        spiceLevel: "Medium",
        isBestSeller: true,
      },
      {
        name: "Shahi Chaap",
        description: "Luxurious gravy profile with rich royal spice blend.",
        price: "₹299",
        image: "/images/categories/butter-masala.jpg",
        spiceLevel: "Mild",
      },
      {
        name: "Peri Peri Chaap",
        description: "Fiery peri peri toss with tandoor-seared smokiness.",
        price: "₹289",
        image: "/images/categories/hariyali-chaap.jpg",
        spiceLevel: "Hot",
      },
    ],
  },
  {
    title: "Rolls",
    items: [
      {
        name: "Malai Roll",
        description: "Soft wrap packed with creamy malai chaap and herbs.",
        price: "₹199",
        image: "/images/categories/chaap-rolls.jpg",
        spiceLevel: "Mild",
      },
      {
        name: "Tandoori Roll",
        description: "Smoky tandoori chaap roll with punchy house sauces.",
        price: "₹209",
        image: "/images/categories/chaap-rolls.jpg",
        spiceLevel: "Medium",
        isBestSeller: true,
      },
      {
        name: "Achari Roll",
        description: "Tangy achari filling in a warm roll with crisp onions.",
        price: "₹209",
        image: "/images/categories/chaap-rolls.jpg",
        spiceLevel: "Medium",
      },
    ],
  },
  {
    title: "Platters",
    items: [
      {
        name: "Mixed Chaap Platter",
        description: "A curated medley of signature chaaps for sharing.",
        price: "₹549",
        image: "/images/categories/tandoori-chaap.jpg",
        spiceLevel: "Medium",
        isBestSeller: true,
      },
      {
        name: "Family Platter",
        description: "Generous family-style platter with premium grill picks.",
        price: "₹899",
        image: "/images/categories/malai-chaap.jpg",
        spiceLevel: "Medium",
      },
    ],
  },
  {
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

const containerVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.16, 1, 0.3, 1],
      staggerChildren: 0.08,
    },
  },
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
  },
};

function VegBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#44C566]/65 bg-[#44C566]/15 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#9CF0B0]">
      <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border border-[#44C566]/80">
        <span className="h-1.5 w-1.5 rounded-full bg-[#44C566]" />
      </span>
      Veg
    </span>
  );
}

function SpiceLevelIndicator({ level }: { level: SpiceLevel }) {
  const activeCount = level === "Mild" ? 1 : level === "Medium" ? 2 : 3;

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/80">
      <span>{level}</span>
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map((idx) => (
          <span
            key={idx}
            className={`h-1.5 w-1.5 rounded-full ${idx < activeCount ? "bg-[#FF6B00]" : "bg-white/25"}`}
          />
        ))}
      </span>
      <span className="sr-only">Spice level: {level}</span>
    </div>
  );
}

function MenuCard({ item, onOrderNow }: { item: MenuItem; onOrderNow: (item: MenuItem) => void }) {
  return (
    <motion.article
      variants={cardVariants}
      whileHover={{ y: -8 }}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5 shadow-[0_18px_36px_rgba(0,0,0,0.35)] backdrop-blur-md transition-shadow duration-300 hover:shadow-[0_26px_58px_rgba(255,107,0,0.24)]"
    >
      <div className="relative h-60 w-full overflow-hidden">
        <Image
          src={item.image}
          alt={item.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.07]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        {item.isBestSeller ? (
          <span className="absolute left-4 top-4 inline-flex items-center rounded-full border border-[#FFC107]/65 bg-[#FFC107]/15 px-3 py-1 text-xs font-semibold tracking-wide text-[#FFC107]">
            Best Seller
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-6">
        <div className="flex min-h-[56px] items-start justify-between gap-3">
          <h3 className="line-clamp-2 min-h-[56px] text-xl font-semibold tracking-tight text-white">
            {item.name}
          </h3>
          <VegBadge />
        </div>

        <p className="text-lg font-semibold text-[#FF6B00]">{item.price}</p>

        <div className="flex items-center justify-between gap-3">
          <SpiceLevelIndicator level={item.spiceLevel} />
        </div>

        <p className="line-clamp-2 min-h-[48px] text-sm leading-relaxed text-white/75">
          {item.description}
        </p>

        <button
          type="button"
          onClick={() => onOrderNow(item)}
          className="mt-auto inline-flex w-full items-center justify-center rounded-full border border-[#FF6B00]/60 bg-[#FF6B00]/15 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:border-[#FF6B00] hover:bg-gradient-to-r hover:from-[#FF6B00] hover:to-[#E53935] hover:text-white hover:shadow-[0_12px_24px_rgba(255,107,0,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
        >
          Order Now
        </button>
      </div>
    </motion.article>
  );
}

export default function SignatureMenu() {
  const [selectedProduct, setSelectedProduct] = useState<ProductOrderItem | null>(null);

  return (
    <>
      <section id="signature-menu" className="relative bg-[#090909] px-4 py-20 sm:px-6 lg:px-8" aria-labelledby="signature-menu-title">
        <div className="mx-auto w-full max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mb-14 max-w-3xl text-center"
        >
          <h2 id="signature-menu-title" className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Signature Menu
          </h2>
          <p className="mt-4 text-base leading-relaxed text-white/75 sm:text-lg">
            Discover our most loved handcrafted chaap dishes prepared fresh in our live tandoor.
          </p>
        </motion.div>

        <div className="space-y-12">
          {menuCategories.map((category) => (
            <motion.section
              key={category.title}
              variants={containerVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              className="space-y-6"
              aria-label={category.title}
            >
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-2xl font-semibold text-white sm:text-[1.75rem]">{category.title}</h3>
                <span className="hidden rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs tracking-wide text-white/70 sm:inline-flex">
                  {category.items.length} Items
                </span>
              </div>

              <div
                className={[
                  "grid grid-cols-1 gap-6 sm:grid-cols-2",
                  category.title === "Beverages" ? "lg:grid-cols-3" : "lg:grid-cols-4",
                ].join(" ")}
              >
                {category.items.map((item) => (
                  <MenuCard
                    key={`${category.title}-${item.name}`}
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
        </div>
      </section>

      <ProductOrderModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </>
  );
}
