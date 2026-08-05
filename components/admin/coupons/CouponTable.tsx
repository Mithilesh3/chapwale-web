import CouponStatusBadge from "./CouponStatusBadge";
import { type Coupon } from "../../../lib/coupon";

type CouponTableProps = {
  coupons: Coupon[];
  busyId: string | null;
  onEdit: (coupon: Coupon) => void;
  onDuplicate: (coupon: Coupon) => void;
  onToggleActive: (coupon: Coupon) => void;
  onDelete: (coupon: Coupon) => void;
  onView: (coupon: Coupon) => void;
};

function formatDate(value: Date | null): string {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(value);
}

function discountLabel(coupon: Coupon): string {
  return coupon.discountType === "percentage" ? `${coupon.discountValue}%` : `Rs ${coupon.discountValue}`;
}

function formatUsage(coupon: Coupon): string {
  if (coupon.maximumUses > 0) {
    return `${coupon.usedCount}/${coupon.maximumUses}`;
  }

  return `${coupon.usedCount}`;
}

function ActionButtons({
  coupon,
  busyId,
  onEdit,
  onDuplicate,
  onToggleActive,
  onDelete,
  onView,
}: {
  coupon: Coupon;
  busyId: string | null;
  onEdit: (coupon: Coupon) => void;
  onDuplicate: (coupon: Coupon) => void;
  onToggleActive: (coupon: Coupon) => void;
  onDelete: (coupon: Coupon) => void;
  onView: (coupon: Coupon) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => onView(coupon)} className="rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-white/35">View</button>
      <button type="button" onClick={() => onEdit(coupon)} className="rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00]">Edit</button>
      <button type="button" onClick={() => onDuplicate(coupon)} className="rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00]">Duplicate</button>
      <button
        type="button"
        disabled={busyId === coupon.id}
        onClick={() => onToggleActive(coupon)}
        className="rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
      >
        {coupon.isActive ? "Disable" : "Enable"}
      </button>
      <button
        type="button"
        disabled={busyId === coupon.id}
        onClick={() => onDelete(coupon)}
        className="rounded-lg border border-red-400/60 bg-red-500/20 px-2.5 py-1.5 text-xs font-semibold text-red-100 transition hover:bg-red-500/30 disabled:opacity-60"
      >
        Delete
      </button>
    </div>
  );
}

export default function CouponTable({
  coupons,
  busyId,
  onEdit,
  onDuplicate,
  onToggleActive,
  onDelete,
  onView,
}: CouponTableProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#141414]/92 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
      <div className="hidden overflow-x-auto lg:block">
        <table className="min-w-full divide-y divide-white/10 text-sm">
          <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-[0.12em] text-white/55">
            <tr>
              <th className="px-4 py-3 font-medium">Coupon Code</th>
              <th className="px-4 py-3 font-medium">Title</th>
              <th className="px-4 py-3 font-medium">Discount Type</th>
              <th className="px-4 py-3 font-medium">Discount Value</th>
              <th className="px-4 py-3 font-medium">Minimum Order</th>
              <th className="px-4 py-3 font-medium">Maximum Discount</th>
              <th className="px-4 py-3 font-medium">Start Date</th>
              <th className="px-4 py-3 font-medium">End Date</th>
              <th className="px-4 py-3 font-medium">Usage</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10 text-white/80">
            {coupons.map((coupon) => (
              <tr key={coupon.id} className="transition hover:bg-white/[0.03]">
                <td className="px-4 py-3 font-semibold text-white">{coupon.code}</td>
                <td className="px-4 py-3 text-white">{coupon.title}</td>
                <td className="px-4 py-3">{coupon.discountType === "percentage" ? "Percentage" : "Fixed"}</td>
                <td className="px-4 py-3">{discountLabel(coupon)}</td>
                <td className="px-4 py-3">Rs {coupon.minimumOrderAmount}</td>
                <td className="px-4 py-3">{coupon.discountType === "percentage" ? `Rs ${coupon.maximumDiscount}` : "-"}</td>
                <td className="px-4 py-3">{formatDate(coupon.validFrom)}</td>
                <td className="px-4 py-3">{formatDate(coupon.validUntil)}</td>
                <td className="px-4 py-3">{formatUsage(coupon)}</td>
                <td className="px-4 py-3"><CouponStatusBadge coupon={coupon} /></td>
                <td className="px-4 py-3">
                  <ActionButtons
                    coupon={coupon}
                    busyId={busyId}
                    onEdit={onEdit}
                    onDuplicate={onDuplicate}
                    onToggleActive={onToggleActive}
                    onDelete={onDelete}
                    onView={onView}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 p-3 lg:hidden">
        {coupons.map((coupon) => (
          <article key={coupon.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">{coupon.code}</p>
                <p className="text-xs text-white/65">{coupon.title}</p>
              </div>
              <CouponStatusBadge coupon={coupon} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-white/75 sm:text-sm">
              <p>Type: {coupon.discountType === "percentage" ? "Percentage" : "Fixed"}</p>
              <p>Discount: {discountLabel(coupon)}</p>
              <p>Minimum: Rs {coupon.minimumOrderAmount}</p>
              <p>Max Discount: {coupon.discountType === "percentage" ? `Rs ${coupon.maximumDiscount}` : "-"}</p>
              <p>Start: {formatDate(coupon.validFrom)}</p>
              <p>End: {formatDate(coupon.validUntil)}</p>
              <p>Usage: {formatUsage(coupon)}</p>
              <p>Priority: {coupon.priority}</p>
            </div>
            <div className="mt-3">
              <ActionButtons
                coupon={coupon}
                busyId={busyId}
                onEdit={onEdit}
                onDuplicate={onDuplicate}
                onToggleActive={onToggleActive}
                onDelete={onDelete}
                onView={onView}
              />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
