import {
  Flame,
  Heart,
  Leaf,
  Sprout,
  Star,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";

type Feature = {
  title: string;
  description: string;
  statistic: string;
  image: string;
  Icon: LucideIcon;
  accentClass: string;
  badgeClass: string;
};

const features: ReadonlyArray<Feature> = [
  {
    title: "Live Tandoor",
    description: "Freshly grilled on order.",
    statistic: "200+ skewers grilled daily",
    image: "/images/categories/tandoori-chaap.jpg",
    Icon: Flame,
    accentClass: "hover:border-[#FF6B00]/70 hover:shadow-[0_24px_52px_rgba(255,107,0,0.22)]",
    badgeClass: "border-[#FF6B00]/55 bg-[#FF6B00]/12 text-[#FF6B00]",
  },
  {
    title: "100% Vegetarian",
    description: "Pure vegetarian recipes.",
    statistic: "100% plant-based kitchen",
    image: "/images/categories/hariyali-chaap.jpg",
    Icon: Leaf,
    accentClass: "hover:border-[#44C566]/65 hover:shadow-[0_24px_52px_rgba(68,197,102,0.2)]",
    badgeClass: "border-[#44C566]/55 bg-[#44C566]/12 text-[#44C566]",
  },
  {
    title: "Premium Ingredients",
    description: "Fresh vegetables and spices.",
    statistic: "Sourced fresh every morning",
    image: "/images/categories/achari-chaap.jpg",
    Icon: Sprout,
    accentClass: "hover:border-[#FFC107]/65 hover:shadow-[0_24px_52px_rgba(255,193,7,0.2)]",
    badgeClass: "border-[#FFC107]/55 bg-[#FFC107]/12 text-[#FFC107]",
  },
  {
    title: "Authentic Taste",
    description: "Traditional flavours with modern presentation.",
    statistic: "Signature recipes perfected",
    image: "/images/categories/malai-chaap.jpg",
    Icon: Star,
    accentClass: "hover:border-[#E53935]/65 hover:shadow-[0_24px_52px_rgba(229,57,53,0.22)]",
    badgeClass: "border-[#E53935]/55 bg-[#E53935]/12 text-[#E53935]",
  },
  {
    title: "Fast Service",
    description: "Quick preparation and delivery.",
    statistic: "Avg prep under 15 minutes",
    image: "/images/categories/chaap-rolls.jpg",
    Icon: Zap,
    accentClass: "hover:border-[#3B82F6]/65 hover:shadow-[0_24px_52px_rgba(59,130,246,0.22)]",
    badgeClass: "border-[#3B82F6]/55 bg-[#3B82F6]/12 text-[#3B82F6]",
  },
  {
    title: "Loved by Customers",
    description: "Thousands of happy food lovers.",
    statistic: "4.8/5 from repeat customers",
    image: "/images/categories/beverages.jpg",
    Icon: Heart,
    accentClass: "hover:border-[#F43F5E]/65 hover:shadow-[0_24px_52px_rgba(244,63,94,0.22)]",
    badgeClass: "border-[#F43F5E]/55 bg-[#F43F5E]/12 text-[#F43F5E]",
  },
];

export default function WhyChoose() {
  return (
    <section
      id="why-choose"
      aria-labelledby="why-choose-heading"
      className="relative overflow-x-clip overflow-hidden bg-[#090909] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="pointer-events-none absolute left-0 top-8 h-52 w-52 -translate-x-1/3 rounded-full bg-[#FF6B00]/10 blur-3xl sm:h-64 sm:w-64" />
      <div className="pointer-events-none absolute bottom-10 right-0 h-56 w-56 translate-x-1/3 rounded-full bg-[#FFC107]/10 blur-3xl sm:h-72 sm:w-72" />

      <div className="relative mx-auto w-full max-w-[1280px]">
        <div className="mx-auto max-w-3xl text-center">
          <p
            id="why-choose-heading"
            className="text-xs font-semibold uppercase tracking-[0.22em] text-[#FFC107]"
          >
            WHY CHOOSE CHAAPWALE
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Fresh. Hygienic. Authentic.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            Every dish is prepared fresh in our live tandoor using premium ingredients and handcrafted recipes.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <article
              key={feature.title}
              className={`group flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5 shadow-[0_18px_42px_rgba(0,0,0,0.35)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 ${feature.accentClass}`}
            >
              <div className="relative aspect-video w-full overflow-hidden">
                <Image
                  src={feature.image}
                  alt={feature.title}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.06]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
              </div>

              <div className="flex flex-1 flex-col p-6">
                <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors duration-300 ${feature.badgeClass}`}>
                  <feature.Icon className="h-5 w-5" aria-hidden="true" />
                </div>

                <h3 className="mt-4 text-xl font-semibold tracking-tight text-white">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/75">
                  {feature.description}
                </p>

                <p className="mt-auto pt-5 text-sm font-semibold text-[#FFC107]">
                  {feature.statistic}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
