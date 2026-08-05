import {
  customerStatusLabel,
  resolveCurrentStepIndex,
  TRACKING_STEPS,
  type CustomerTrackedOrder,
} from "../../lib/order-tracking";

type OrderTimelineProps = {
  order: CustomerTrackedOrder;
};

export default function OrderTimeline({ order }: OrderTimelineProps) {
  if (order.orderStatus === "Cancelled") {
    return (
      <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4">
        <p className="text-sm font-semibold text-red-100">❌ Order Cancelled</p>
        <p className="mt-1 text-xs text-red-100/80">Timeline progression has been stopped.</p>
      </div>
    );
  }

  const currentStepIndex = resolveCurrentStepIndex(order.orderStatus);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-white/50">Tracking Timeline</p>
      <ol className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-1">
        {TRACKING_STEPS.map((step, index) => {
          const isCompleted = index < currentStepIndex;
          const isCurrent = index === currentStepIndex;

          return (
            <li
              key={step.key}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                isCurrent
                  ? "border-[#FF6B00] bg-[#FF6B00]/14 text-white"
                  : isCompleted
                    ? "border-emerald-300/35 bg-emerald-300/10 text-emerald-100"
                    : "border-white/15 bg-[#151515] text-white/60"
              }`}
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-current text-xs font-semibold">
                {isCompleted ? "✓" : isCurrent ? "●" : "○"}
              </span>
              <span className="text-sm font-medium">{step.label}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-white/60">Current: {customerStatusLabel(order.orderStatus)}</p>
    </div>
  );
}
