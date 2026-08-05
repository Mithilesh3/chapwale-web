"use client";

import {
  ORDER_STATUSES,
  canTransitionOrderStatus,
  type OrderStatus,
} from "../../../lib/order-status";

type StatusSelectorProps = {
  currentStatus: OrderStatus;
  selectedStatus: OrderStatus;
  disabled?: boolean;
  onChange: (nextStatus: OrderStatus) => void;
};

export default function StatusSelector({
  currentStatus,
  selectedStatus,
  disabled = false,
  onChange,
}: StatusSelectorProps) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-white/85">Update Order Status</span>
      <select
        value={selectedStatus}
        onChange={(event) => onChange(event.target.value as OrderStatus)}
        disabled={disabled}
        className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {ORDER_STATUSES.map((status) => {
          const canSelect = canTransitionOrderStatus(currentStatus, status);
          const optionLabel = status === "Cancelled" ? "Reject (Cancelled)" : status;
          return (
            <option key={status} value={status} disabled={!canSelect}>
              {optionLabel}
            </option>
          );
        })}
      </select>
    </label>
  );
}
