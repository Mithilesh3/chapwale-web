"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import ProductOrderModal, { type ProductOrderItem } from "./product-order-modal";

type Category = {
  name: string;
  description: string;
  image: string;
  price: string;
  isBestSeller?: boolean;
};

const categories: ReadonlyArray<Category> = [
  {
    name: "Malai Chaap",
    description: "Creamy, smoky skewers finished with rich malai spices.",
    image: "/images/categories/malai-chaap.jpg",
    price: "₹260",
    isBestSeller: true,
  },
  {
    name: "Afghani Chaap",
    description: "Velvety Afghani marinade with char-grilled depth.",
    image: "/images/categories/afghani-chaap.jpg",
    price: "₹260",
  },
  {
    name: "Tandoori Chaap",
    description: "Classic tandoori heat and bold roasted aromas.",
    image: "/images/categories/tandoori-chaap.jpg",
    price: "₹280",
    isBestSeller: true,
  },
  {
    name: "Achari Chaap",
    description: "Tangy pickle-inspired spices with signature kick.",
    image: "/images/categories/achari-chaap.jpg",
    price: "₹260",
  },
  {
    name: "Hariyali Chaap",
    description: "Fresh green herb marinade with vibrant flavour.",
    image: "/images/categories/hariyali-chaap.jpg",
    price: "₹260",
  },
  {
    name: "Butter Masala Chaap",
    description: "Silky tomato-butter masala layered over grilled chaap.",
    image: "/images/categories/butter-masala.jpg",
    price: "₹289",
    isBestSeller: true,
  },
  {
    name: "Chaap Rolls",
    description: "Juicy chaap wrapped with sauces and crisp salad.",
    image: "/images/categories/chaap-rolls.jpg",
    price: "₹199",
  },
  {
    name: "Beverages",
    description: "Refreshing coolers and shakes crafted for perfect pairing.",
    image: "/images/categories/beverages.jpg",
    price: "₹99",
  },
];

export default function FeaturedCategories() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductOrderItem | null>(null);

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

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category) => (
            <article
              key={category.name}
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
                  src={category.image}
                  alt={`${category.name} category image`}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.08]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                {category.isBestSeller ? (
                  <span className="absolute left-4 top-4 inline-flex items-center rounded-full border border-[#FFC107]/65 bg-[#FFC107]/15 px-3 py-1 text-xs font-semibold tracking-wide text-[#FFC107]">
                    Best Seller
                  </span>
                ) : null}
              </div>

              <div className="flex flex-1 flex-col space-y-4 p-6">
                <div className="space-y-2.5">
                  <h3 className="inline-flex items-center gap-2 text-xl font-semibold tracking-tight text-white">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-sm border border-[#44C566]/70 bg-[#44C566]/20" aria-hidden="true">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#44C566]" />
                    </span>
                    {category.name}
                  </h3>
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/60">
                      Starting From
                    </p>
                    <p className="text-lg font-semibold text-[#FF6B00]">{category.price}</p>
                  </div>
                </div>
                <div className="h-px w-full bg-white/10" aria-hidden="true" />
                <p className="min-h-12 text-sm leading-relaxed text-white/75">
                  {category.description}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedProduct({
                      name: category.name,
                      description: category.description,
                      price: category.price,
                      image: category.image,
                    })
                  }
                  className="mt-auto inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#FF6B00]/55 bg-[#FF6B00]/12 px-4 py-2 text-sm font-medium text-white transition duration-300 hover:bg-[#FF6B00]/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107]"
                >
                  Order Now
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      <ProductOrderModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </section>
  );
}
