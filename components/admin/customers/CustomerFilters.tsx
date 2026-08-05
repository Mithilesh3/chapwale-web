import {
  type CustomerListFilter,
  type CustomerSort,
} from "../../../lib/admin/customers";

type CustomerFiltersProps = {
  filter: CustomerListFilter;
  sort: CustomerSort;
  vipThreshold: number;
  onFilterChange: (value: CustomerListFilter) => void;
  onSortChange: (value: CustomerSort) => void;
  onVipThresholdChange: (value: number) => void;
};

export default function CustomerFilters({
  filter,
  sort,
  vipThreshold,
  onFilterChange,
  onSortChange,
  onVipThresholdChange,
}: CustomerFiltersProps) {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <label className="space-y-2">
        <span className="text-xs uppercase tracking-[0.12em] text-white/55">Filter</span>
        <select
          value={filter}
          onChange={(event) => onFilterChange(event.target.value as CustomerListFilter)}
          className="h-10 w-full rounded-xl border border-white/15 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
        >
          <option value="all">All Customers</option>
          <option value="active">Active Customers</option>
          <option value="active-orders">Active Orders</option>
          <option value="vip">VIP Customers</option>
        </select>
      </label>

      <label className="space-y-2">
        <span className="text-xs uppercase tracking-[0.12em] text-white/55">Sort</span>
        <select
          value={sort}
          onChange={(event) => onSortChange(event.target.value as CustomerSort)}
          className="h-10 w-full rounded-xl border border-white/15 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
        >
          <option value="recent-activity">Recent Activity</option>
          <option value="highest-spent">Highest Spend</option>
          <option value="most-orders">Most Orders</option>
          <option value="name-asc">Name A-Z</option>
        </select>
      </label>

      <label className="space-y-2">
        <span className="text-xs uppercase tracking-[0.12em] text-white/55">VIP Threshold (INR)</span>
        <input
          type="number"
          min={0}
          step={500}
          value={vipThreshold}
          onChange={(event) => onVipThresholdChange(Number(event.target.value) || 0)}
          className="h-10 w-full rounded-xl border border-white/15 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
        />
      </label>
    </div>
  );
}
