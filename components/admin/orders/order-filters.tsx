"use client";

import { ORDER_STATUSES, type OrderStatusFilter } from "../../../lib/order-status";

type OrderFiltersProps = {
  activeFilter: OrderStatusFilter;
  onChange: (nextFilter: OrderStatusFilter) => void;
};

const filters: OrderStatusFilter[] = ["All", ...ORDER_STATUSES];

export default function OrderFilters({ activeFilter, onChange }: OrderFiltersProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {filters.map((filter) => {
        const isActive = filter === activeFilter;

        return (
          <button
            key={filter}
            type="button"
            onClick={() => onChange(filter)}
            className={`whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition sm:text-sm ${
              isActive
                ? "border-[#FF6B00] bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-white"
                : "border-white/20 bg-white/5 text-white/75 hover:border-white/35 hover:text-white"
            }`}
          >
            {filter}
          </button>
        );
      })}
    </div>
  );
}
