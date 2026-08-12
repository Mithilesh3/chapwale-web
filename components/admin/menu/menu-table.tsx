"use client";

import Image from "next/image";
import AvailabilityToggle from "./availability-toggle";
import FeaturedToggle from "./featured-toggle";
import { type MenuItem } from "../../../lib/menu";

type MenuTableProps = {
  items: MenuItem[];
  disabled?: boolean;
  onEdit: (item: MenuItem) => void;
  onView: (item: MenuItem) => void;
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

export default function MenuTable({
  items,
  disabled = false,
  onEdit,
  onView,
  onDelete,
  onDuplicate,
  onToggleAvailability,
  onToggleFeatured,
}: MenuTableProps) {
  return (
    <div className="hidden overflow-x-auto lg:block">
      <table className="min-w-full divide-y divide-white/10">
        <thead className="bg-white/[0.03]">
          <tr className="text-left text-xs uppercase tracking-[0.12em] text-white/55">
            <th className="px-4 py-3 font-medium">Image</th>
            <th className="px-4 py-3 font-medium">Name</th>
            <th className="px-4 py-3 font-medium">Category</th>
            <th className="px-4 py-3 font-medium">Price</th>
            <th className="px-4 py-3 font-medium">Offer Price</th>
            <th className="px-4 py-3 font-medium">Veg / Non-Veg</th>
            <th className="px-4 py-3 font-medium">Available</th>
            <th className="px-4 py-3 font-medium">Featured</th>
            <th className="px-4 py-3 font-medium">Display Order</th>
            <th className="px-4 py-3 font-medium">Updated At</th>
            <th className="px-4 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10 text-sm text-white/80">
          {items.map((item) => (
            <tr
              key={item.id}
              className="transition hover:bg-white/[0.04]"
            >
              <td className="px-4 py-3">
                <Image
                  src={item.image || "/images/branding/image.png"}
                  alt={item.name}
                  width={48}
                  height={48}
                  sizes="48px"
                  className="h-12 w-12 rounded-lg object-cover"
                />
              </td>
              <td className="px-4 py-3">
                <p className="font-semibold text-white">{item.name}</p>
                <p className="mt-1 text-xs text-white/55">Order: {item.displayOrder}</p>
              </td>
              <td className="px-4 py-3">{item.category}</td>
              <td className="px-4 py-3">
                {item.pricingModel === "half_full" ? (
                  <div className="space-y-0.5">
                    <p className="text-xs text-white/60">Half: {formatCurrency(item.halfPrice)}</p>
                    <p className="text-xs text-white/60">Full: {formatCurrency(item.fullPrice)}</p>
                  </div>
                ) : (
                  <p className="font-semibold text-white">{formatCurrency(item.singlePrice || item.price)}</p>
                )}
              </td>
              <td className="px-4 py-3">{item.offerPrice > 0 ? formatCurrency(item.offerPrice) : "-"}</td>
              <td className="px-4 py-3">{item.isVeg ? "Veg" : "Non-Veg"}</td>
              <td className="px-4 py-3">
                <AvailabilityToggle
                  isAvailable={item.isAvailable}
                  disabled={disabled}
                  onToggle={(nextValue) => onToggleAvailability(item, nextValue)}
                />
              </td>
              <td className="px-4 py-3">
                <FeaturedToggle
                  isFeatured={item.isFeatured}
                  disabled={disabled}
                  onToggle={(nextValue) => onToggleFeatured(item, nextValue)}
                />
              </td>
              <td className="px-4 py-3">{item.sortOrder}</td>
              <td className="px-4 py-3">{formatDate(item.updatedAt)}</td>
              <td className="px-4 py-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onView(item)}
                    className="rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onEdit(item)}
                    className="rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onDuplicate(item)}
                    className="rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onDelete(item)}
                    className="rounded-lg border border-red-400/60 bg-red-500/20 px-2.5 py-1.5 text-xs font-semibold text-red-100 transition hover:bg-red-500/30 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
