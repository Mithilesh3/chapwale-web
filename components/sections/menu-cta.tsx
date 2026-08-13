import Link from "next/link";
import { Download, MessageCircle, UtensilsCrossed } from "lucide-react";

const whatsappMessage = encodeURIComponent(
  "Hi ChaapWale, I would like to place an order. Please share today's recommendations."
);

export default function MenuCta() {
  return (
    <section className="relative overflow-x-clip bg-[#090909] px-4 py-14 sm:px-6 lg:px-8" aria-labelledby="menu-cta-title">
      <div className="mx-auto w-full max-w-7xl">
        <div className="relative overflow-hidden rounded-3xl border border-[#FF6B00]/35 bg-gradient-to-br from-[#171717]/95 to-[#101010]/95 p-7 shadow-[0_20px_50px_rgba(0,0,0,0.45)] sm:p-10">
          <div className="pointer-events-none absolute right-0 top-0 h-52 w-52 -translate-y-1/3 translate-x-1/4 rounded-full bg-[#FF6B00]/20 blur-3xl sm:h-64 sm:w-64" />
          <div className="pointer-events-none absolute bottom-0 left-1/2 h-56 w-56 -translate-x-1/2 translate-y-1/3 rounded-full bg-[#FFC107]/10 blur-3xl sm:h-72 sm:w-72" />

          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <h2 id="menu-cta-title" className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Explore Our Complete Menu
              </h2>
              <p className="text-base leading-relaxed text-white/75 sm:text-lg">
                Discover our complete range of signature chaap, rolls, platters and beverages.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto lg:min-w-[600px]">
              <Link
                href="/menu"
                aria-label="View full menu page"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#FF6B00]/65 bg-[#FF6B00]/15 px-5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-[#FF6B00]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] lg:min-w-[190px]"
              >
                <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
                View Menu
              </Link>

              <a
                href="/menu/chaapwale-menu.pdf"
                target="_blank"
                rel="noopener noreferrer"
                download
                aria-label="Download menu PDF"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] lg:min-w-[190px]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </a>

              <Link
                href={`https://wa.me/919999999999?text=${whatsappMessage}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Order on WhatsApp"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#25D366]/70 bg-[#25D366]/15 px-5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-[#25D366]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] lg:min-w-[190px]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                WhatsApp Order
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
