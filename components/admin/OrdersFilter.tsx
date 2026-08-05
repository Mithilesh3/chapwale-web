import { ORDER_STATUSES, type OrderStatus } from "../../lib/order-status";
import { type OrderFilterStatus, type PaymentFilter, type SortDirection } from "../../lib/admin/orders";

type OrdersFilterProps = {
  statusFilter: OrderFilterStatus;
  paymentFilter: PaymentFilter;
  sortDirection: SortDirection;
  onStatusFilterChange: (status: OrderFilterStatus) => void;
  onPaymentFilterChange: (payment: PaymentFilter) => void;
  onSortChange: (sort: SortDirection) => void;
};

const paymentFilterOptions: ReadonlyArray<{ label: string; value: PaymentFilter }> = [
  { label: "All Payments", value: "all" },
  { label: "Online Payment", value: "online" },
  { label: "COD", value: "cod" },
];

export default function OrdersFilter({
  statusFilter,
  paymentFilter,
  sortDirection,
  onStatusFilterChange,
  onPaymentFilterChange,
  onSortChange,
}: OrdersFilterProps) {
  return (
    <div className="space-y-3">
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => onStatusFilterChange("All")}
          className={`rounded-xl border px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition ${
            statusFilter === "All"
              ? "border-[#FF6B00]/75 bg-[#FF6B00]/20 text-white"
              : "border-white/15 bg-white/5 text-white/70 hover:border-white/30"
          }`}
        >
          All
        </button>
        {ORDER_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => onStatusFilterChange(status as OrderStatus)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition ${
              statusFilter === status
                ? "border-[#FF6B00]/75 bg-[#FF6B00]/20 text-white"
                : "border-white/15 bg-white/5 text-white/70 hover:border-white/30"
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-2">
          <span className="text-xs uppercase tracking-[0.12em] text-white/55">Payment Filter</span>
          <select
            value={paymentFilter}
            onChange={(event) => onPaymentFilterChange(event.target.value as PaymentFilter)}
            className="h-10 w-full rounded-xl border border-white/15 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          >
            {paymentFilterOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="text-xs uppercase tracking-[0.12em] text-white/55">Sort</span>
          <select
            value={sortDirection}
            onChange={(event) => onSortChange(event.target.value as SortDirection)}
            className="h-10 w-full rounded-xl border border-white/15 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </label>
      </div>
    </div>
  );
}
