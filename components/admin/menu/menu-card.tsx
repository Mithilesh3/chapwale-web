"use client";

import Image from "next/image";
import AvailabilityToggle from "./availability-toggle";
import FeaturedToggle from "./featured-toggle";
import { type MenuItem } from "../../../lib/menu";

type MenuCardProps = {
  item: MenuItem;
  disabled?: boolean;
  onView: (item: MenuItem) => void;
  onEdit: (item: MenuItem) => void;
  onDelete: (item: MenuItem) => void;
  onDuplicate: (item: MenuItem) => void;
  onToggleAvailability: (item: MenuItem, nextValue: boolean) => void;
  onToggleFeatured: (item: MenuItem, nextValue: boolean) => void;
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function MenuCard({
  item,
  disabled = false,
  onView,
  onEdit,
  onDelete,
  onDuplicate,
  onToggleAvailability,
  onToggleFeatured,
}: MenuCardProps) {
  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-start gap-3">
        <Image
          src={item.image || "/images/branding/image.png"}
          alt={item.name}
          width={56}
          height={56}
          sizes="56px"
          className="h-14 w-14 rounded-lg object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{item.name}</p>
          <p className="mt-1 text-xs text-white/60">{item.category}</p>
          <p className="mt-1 text-xs text-white/60">{item.isVeg ? "Veg" : "Non-Veg"}</p>
          <p className="mt-1 text-xs text-white/60">Order: {item.displayOrder}</p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div>
          {item.pricingModel === "half_full" ? (
            <>
              <p className="text-xs text-white/70">Half: {formatCurrency(item.halfPrice)}</p>
              <p className="text-xs text-white/70">Full: {formatCurrency(item.fullPrice)}</p>
            </>
          ) : (
            <p className="text-sm font-semibold text-white">{formatCurrency(item.singlePrice || item.price)}</p>
          )}
        </div>
        {item.offerPrice > 0 ? <p className="text-xs text-emerald-200">Offer: {formatCurrency(item.offerPrice)}</p> : null}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <AvailabilityToggle
          isAvailable={item.isAvailable}
          disabled={disabled}
          onToggle={(nextValue) => onToggleAvailability(item, nextValue)}
        />
        <FeaturedToggle
          isFeatured={item.isFeatured}
          disabled={disabled}
          onToggle={(nextValue) => onToggleFeatured(item, nextValue)}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onView(item)}
          className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-60"
        >
          View
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onEdit(item)}
          className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-60"
        >
          Edit
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onDuplicate(item)}
          className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-60"
        >
          Duplicate
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onDelete(item)}
          className="rounded-lg border border-red-400/60 bg-red-500/20 px-3 py-2 text-xs font-semibold text-red-100 transition hover:bg-red-500/30 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
