import { type CouponFilter, type CouponSort } from "../../../lib/admin/coupons";

type CouponFiltersProps = {
  activeFilter: CouponFilter;
  sortBy: CouponSort;
  onFilterChange: (value: CouponFilter) => void;
  onSortChange: (value: CouponSort) => void;
};

const filterOptions: Array<{ id: CouponFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "inactive", label: "Inactive" },
  { id: "expired", label: "Expired" },
  { id: "upcoming", label: "Upcoming" },
  { id: "percentage", label: "Percentage" },
  { id: "fixed", label: "Fixed" },
];

const sortOptions: Array<{ id: CouponSort; label: string }> = [
  { id: "newest", label: "Newest" },
  { id: "oldest", label: "Oldest" },
  { id: "highest-discount", label: "Highest Discount" },
  { id: "expiry", label: "Expiry Date" },
  { id: "usage", label: "Usage" },
];

export default function CouponFilters({ activeFilter, sortBy, onFilterChange, onSortChange }: CouponFiltersProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
      <div className="flex flex-wrap items-center gap-2">
        {filterOptions.map((option) => {
          const isActive = option.id === activeFilter;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onFilterChange(option.id)}
              className={`whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition sm:text-sm ${
                isActive
                  ? "border-[#FF6B00] bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-white"
                  : "border-white/20 bg-white/5 text-white/75 hover:border-white/35 hover:text-white"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-white/60">Sort</span>
        <select
          value={sortBy}
          onChange={(event) => onSortChange(event.target.value as CouponSort)}
          className="h-10 rounded-lg border border-white/20 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
        >
          {sortOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
