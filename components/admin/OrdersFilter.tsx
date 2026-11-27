import { ORDER_STATUSES, adminStatusLabel, type OrderStatus } from "../../lib/order-status";
import { type OrderFilterStatus, type PaymentFilter, type SortDirection } from "../../lib/admin/orders";

type OrdersFilterProps = {
  statusFilter: OrderFilterStatus;
  paymentFilter: PaymentFilter;
  sortDirection: SortDirection;
  statusCounts: Partial<Record<OrderFilterStatus, number>>;
  onStatusFilterChange: (status: OrderFilterStatus) => void;
  onPaymentFilterChange: (payment: PaymentFilter) => void;
  onSortChange: (sort: SortDirection) => void;
};

const paymentFilterOptions: ReadonlyArray<{ label: string; value: PaymentFilter }> = [
  { label: "All payments", value: "all" },
  { label: "Online (Razorpay)", value: "online" },
  { label: "Cash on delivery", value: "cod" },
  { label: "COD – cash still due", value: "cod-due" },
];

function tabLabel(status: OrderFilterStatus): string {
  if (status === "All") {
    return "All";
  }

  return status === "Delivered" ? "Delivered / Picked up" : adminStatusLabel(status as OrderStatus);
}

export default function OrdersFilter({
  statusFilter,
  paymentFilter,
  sortDirection,
  statusCounts,
  onStatusFilterChange,
  onPaymentFilterChange,
  onSortChange,
}: OrdersFilterProps) {
  const tabs: OrderFilterStatus[] = ["All", ...ORDER_STATUSES];

  return (
    <div className="space-y-3">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Filter orders by status">
        {tabs.map((status) => {
          const isActive = statusFilter === status;
          const count = statusCounts[status] ?? 0;
          const highlight = status === "Pending" && count > 0;

          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onStatusFilterChange(status)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                isActive
                  ? "border-[#FF6B00]/75 bg-[#FF6B00]/20 text-white"
                  : "border-white/15 bg-white/5 text-white/70 hover:border-white/30"
              }`}
            >
              {tabLabel(status)}
              <span
                className={`min-w-5 rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                  highlight ? "bg-[#FF6B00] text-white" : "bg-white/10 text-white/75"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="text-xs uppercase tracking-[0.12em] text-white/55">Payment</span>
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

        <label className="space-y-1.5">
          <span className="text-xs uppercase tracking-[0.12em] text-white/55">Sort</span>
          <select
            value={sortDirection}
            onChange={(event) => onSortChange(event.target.value as SortDirection)}
            className="h-10 w-full rounded-xl border border-white/15 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>
      </div>
    </div>
  );
}
