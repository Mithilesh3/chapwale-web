import { Check, PackageCheck, ThumbsUp } from "lucide-react";
import {
  getMilestoneTime,
  getProgressIndex,
  getProgressMilestones,
  type FulfilmentType,
  type OrderStatus,
  type ProgressMilestone,
} from "../../lib/order-status";
import { formatTime } from "../../lib/order-tracking";

type OrderProgressProps = {
  status: OrderStatus;
  fulfilment: FulfilmentType;
  statusTimes?: Partial<Record<OrderStatus, Date>>;
};

function milestoneIcon(key: ProgressMilestone["key"]) {
  return key === "accepted" ? ThumbsUp : PackageCheck;
}

/** Two-stage customer tracker (Accepted -> Delivered). Cancelled orders are shown by the parent. */
export default function OrderProgress({ status, fulfilment, statusTimes = {} }: OrderProgressProps) {
  const milestones = getProgressMilestones(fulfilment);
  const currentIndex = getProgressIndex(status, milestones);
  const isFinished = status === "Delivered";

  return (
    <ol
      className="grid"
      style={{ gridTemplateColumns: `repeat(${milestones.length}, minmax(0, 1fr))` }}
      aria-label="Order progress"
    >
      {milestones.map((milestone, index) => {
        const isCompleted = index < currentIndex || (isFinished && index === currentIndex);
        const isCurrent = index === currentIndex && !isFinished;
        const Icon = isCompleted ? Check : milestoneIcon(milestone.key);
        // Only real recorded times are shown; a step without one shows no time.
        const time = isCompleted || isCurrent ? getMilestoneTime(milestone, statusTimes) : null;

        return (
          <li
            key={milestone.key}
            className="relative flex flex-col items-center text-center"
            aria-current={isCurrent ? "step" : undefined}
          >
            {index > 0 ? (
              <span
                aria-hidden="true"
                className={`absolute right-1/2 top-[15px] h-0.5 w-full -translate-y-1/2 ${
                  index <= currentIndex ? "bg-emerald-400/70" : "bg-white/12"
                }`}
              />
            ) : null}

            <span
              className={`relative z-10 inline-flex h-[30px] w-[30px] items-center justify-center rounded-full border ${
                isCompleted
                  ? "border-emerald-400 bg-emerald-500 text-[#06210f]"
                  : isCurrent
                    ? "border-[#FF6B00] bg-gradient-to-br from-[#FF6B00] to-[#E53935] text-white shadow-[0_0_0_4px_rgba(255,107,0,0.22)]"
                    : "border-white/15 bg-[#161616] text-white/35"
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            </span>

            <span
              className={`mt-1.5 px-0.5 text-[10.5px] font-semibold leading-tight sm:text-xs ${
                isCurrent ? "text-white" : isCompleted ? "text-white/75" : "text-white/40"
              }`}
            >
              {milestone.label}
              <span className="sr-only">{isCompleted ? " (done)" : isCurrent ? " (current)" : " (upcoming)"}</span>
            </span>

            {time ? <span className="mt-0.5 text-[10px] text-white/40">{formatTime(time)}</span> : null}
          </li>
        );
      })}
    </ol>
  );
}
