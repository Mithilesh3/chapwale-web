"use client";

import { Star } from "lucide-react";
import { motion } from "framer-motion";

type Review = {
  name: string;
  review: string;
  orderType: "Dine In" | "Delivery";
  avatar: string;
};

const reviews: ReadonlyArray<Review> = [
  {
    name: "Rahul Sharma",
    review:
      "Perfect smoky flavour and fresh chaap every time. The live tandoor taste is unmatched.",
    orderType: "Dine In",
    avatar: "RS",
  },
  {
    name: "Priya Verma",
    review:
      "Delivery was quick, packaging was neat, and the chaap stayed juicy and hot till the last bite.",
    orderType: "Delivery",
    avatar: "PV",
  },
  {
    name: "Aman Gupta",
    review:
      "Tandoori and Malai chaap were both outstanding. Premium quality and very authentic taste.",
    orderType: "Dine In",
    avatar: "AG",
  },
  {
    name: "Sneha Kapoor",
    review:
      "Loved the hygiene and consistency. Every order feels handcrafted with great attention to detail.",
    orderType: "Delivery",
    avatar: "SK",
  },
  {
    name: "Karan Singh",
    review:
      "Best vegetarian grill experience in the area. Rich flavour profile and excellent service speed.",
    orderType: "Dine In",
    avatar: "KS",
  },
  {
    name: "Neha Jain",
    review:
      "From rolls to platters, everything is top-class. The taste, freshness, and quality are superb.",
    orderType: "Delivery",
    avatar: "NJ",
  },
];

export default function Testimonials() {
  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      className="relative bg-[#090909] px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto w-full max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto mb-12 max-w-3xl text-center"
        >
          <p
            id="testimonials-heading"
            className="text-xs font-semibold uppercase tracking-[0.22em] text-[#FFC107]"
          >
            CUSTOMER REVIEWS
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            What Our Customers Say
          </h2>
          <p className="mt-4 text-base leading-relaxed text-white/75 sm:text-lg">
            Thousands of happy customers love our authentic chaap.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.map((item, index) => (
            <motion.article
              key={item.name}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: index * 0.05, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -6 }}
              className="group flex h-full flex-col rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_18px_42px_rgba(0,0,0,0.35)] backdrop-blur-md transition-all duration-300 hover:border-[#FF6B00]/55 hover:shadow-[0_24px_52px_rgba(255,107,0,0.22)]"
            >
              <div className="flex items-start gap-4">
                <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#FF6B00]/50 bg-[#FF6B00]/14 text-sm font-semibold text-white">
                  {item.avatar}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">{item.name}</h3>
                  <p className="mt-1 text-xs font-medium uppercase tracking-[0.14em] text-white/60">
                    {item.orderType}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-1" aria-label="5 star rating">
                {[0, 1, 2, 3, 4].map((star) => (
                  <Star
                    key={star}
                    className="h-4 w-4 fill-[#FFC107] text-[#FFC107]"
                    aria-hidden="true"
                  />
                ))}
              </div>

              <p className="mt-4 flex-1 text-sm leading-relaxed text-white/78">
                {item.review}
              </p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
