import { type KitchenOrder } from "../../../lib/admin/kitchen";
import KitchenOrderCard from "./KitchenOrderCard";

type KitchenColumnProps = {
  title: "Accepted" | "Preparing" | "Ready";
  orders: KitchenOrder[];
  updatingOrderId: string | null;
  onMoveNext: (order: KitchenOrder) => Promise<void>;
};

export default function KitchenColumn({
  title,
  orders,
  updatingOrderId,
  onMoveNext,
}: KitchenColumnProps) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4">
      <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white/70">
          {orders.length}
        </span>
      </div>

      <div className="space-y-3">
        {orders.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-center text-sm text-white/60">
            No orders
          </div>
        ) : (
          orders.map((order) => (
            <KitchenOrderCard
              key={order.id}
              order={order}
              updating={updatingOrderId === order.id}
              onMoveNext={onMoveNext}
            />
          ))
        )}
      </div>
    </section>
  );
}
