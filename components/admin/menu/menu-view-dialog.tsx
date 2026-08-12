"use client";

import Image from "next/image";
import { type MenuItem } from "../../../lib/menu";

type MenuViewDialogProps = {
  item: MenuItem | null;
  onClose: () => void;
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: Date | null): string {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

export default function MenuViewDialog({ item, onClose }: MenuViewDialogProps) {
  if (!item) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 z-40 bg-black/65"
        onClick={onClose}
        aria-label="Close item details"
      />
      <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-xl overflow-y-auto border-l border-white/10 bg-[#101010] p-5 shadow-[-24px_0_50px_rgba(0,0,0,0.48)] sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">Menu Item</p>
            <h3 className="mt-2 text-xl font-semibold text-white">{item.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white/85 transition hover:border-[#FF6B00]"
          >
            Close
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <Image
            src={item.image || "/images/branding/image.png"}
            alt={item.name}
            width={720}
            height={420}
            sizes="100vw"
            className="h-56 w-full rounded-xl border border-white/10 object-cover"
          />

          <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/85">
            <p><span className="text-white/55">Category:</span> {item.category}</p>
            <p className="mt-1"><span className="text-white/55">Pricing Model:</span> {item.pricingModel === "half_full" ? "Half / Full" : "Single"}</p>
            {item.pricingModel === "half_full" ? (
              <>
                <p className="mt-1"><span className="text-white/55">Half Price:</span> {formatCurrency(item.halfPrice)}</p>
                <p className="mt-1"><span className="text-white/55">Full Price:</span> {formatCurrency(item.fullPrice)}</p>
              </>
            ) : (
              <p className="mt-1"><span className="text-white/55">Single Price:</span> {formatCurrency(item.singlePrice || item.price)}</p>
            )}
            <p className="mt-1"><span className="text-white/55">Offer Price:</span> {item.offerPrice > 0 ? formatCurrency(item.offerPrice) : "-"}</p>
            <p className="mt-1"><span className="text-white/55">GST:</span> {item.gstRate}%</p>
            <p className="mt-1"><span className="text-white/55">Type:</span> {item.isVeg ? "Veg" : "Non-Veg"}</p>
            <p className="mt-1"><span className="text-white/55">Availability:</span> {item.isAvailable ? "In Stock" : "Out Of Stock"}</p>
            <p className="mt-1"><span className="text-white/55">Bestseller:</span> {item.isBestSeller ? "Yes" : "No"}</p>
            <p className="mt-1"><span className="text-white/55">Recommended:</span> {item.isRecommended ? "Yes" : "No"}</p>
            <p className="mt-1"><span className="text-white/55">Last Updated:</span> {formatDate(item.updatedAt)}</p>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/80">
            <p className="text-white/55">Description</p>
            <p className="mt-1 leading-relaxed">{item.description || "-"}</p>
          </div>
        </div>
      </aside>
    </>
  );
}
