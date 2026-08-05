import { canTransitionOrderStatus, type OrderStatus } from "../../lib/order-status";

const actions: ReadonlyArray<OrderStatus> = [
  "Accepted",
  "Preparing",
  "Ready",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

function actionLabel(status: OrderStatus): string {
  if (status === "Accepted") {
    return "Accept";
  }

  if (status === "Out for Delivery") {
    return "Out For Delivery";
  }

  return status;
}

type OrderStatusButtonsProps = {
  currentStatus: OrderStatus;
  disabled: boolean;
  onAction: (nextStatus: OrderStatus) => Promise<void>;
};

export default function OrderStatusButtons({
  currentStatus,
  disabled,
  onAction,
}: OrderStatusButtonsProps) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {actions.map((action) => {
        const canApply = canTransitionOrderStatus(currentStatus, action);

        return (
          <button
            key={action}
            type="button"
            disabled={disabled || !canApply}
            onClick={() => {
              void onAction(action);
            }}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 bg-white/5 px-3 text-xs font-semibold uppercase tracking-[0.08em] text-white transition hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {actionLabel(action)}
          </button>
        );
      })}
    </div>
  );
}
