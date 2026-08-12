import {
  customerStatusLabel,
  resolveCurrentStepIndex,
  TRACKING_STEPS,
  type CustomerTrackedOrder,
} from "../../lib/order-tracking";
import { CheckCircle2, CircleDot, Dot, PackageX } from "lucide-react";

type OrderTimelineProps = {
  order: CustomerTrackedOrder;
};

export default function OrderTimeline({ order }: OrderTimelineProps) {
  if (order.orderStatus === "Cancelled") {
    return (
      <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-red-100">
          <PackageX className="h-4 w-4" aria-hidden="true" />
          Order Cancelled
        </p>
        <p className="mt-1 text-xs text-red-100/80">Timeline progression has been stopped.</p>
      </div>
    );
  }

  const currentStepIndex = resolveCurrentStepIndex(order.orderStatus);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-white/50">Tracking Timeline</p>
      <ol className="mt-4 space-y-2">
        {TRACKING_STEPS.map((step, index) => {
          const isCompleted = index < currentStepIndex;
          const isCurrent = index === currentStepIndex;

          return (
            <li
              key={step.key}
              className={`relative flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                isCurrent
                  ? "border-[#FF6B00] bg-[#FF6B00]/14 text-white"
                  : isCompleted
                    ? "border-emerald-300/35 bg-emerald-300/10 text-emerald-100"
                    : "border-white/15 bg-[#151515] text-white/60"
              }`}
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-current text-xs font-semibold">
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : isCurrent ? (
                  <CircleDot className="h-4 w-4 animate-pulse" aria-hidden="true" />
                ) : (
                  <Dot className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <span className="text-sm font-semibold">{step.label}</span>
              {isCurrent ? (
                <span className="ml-auto rounded-full border border-[#FFB07A]/45 bg-[#FFB07A]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[#FFD7B8]">
                  Live
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-white/60">Current: {customerStatusLabel(order.orderStatus)}</p>
    </div>
  );
}
