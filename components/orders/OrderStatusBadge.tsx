type OrderStatusBadgeProps = {
  label: string;
  variant: "success" | "warning" | "default";
};

export default function OrderStatusBadge({ label, variant }: OrderStatusBadgeProps) {
  const badgeClass =
    variant === "success"
      ? "border-emerald-300/45 bg-emerald-300/15 text-emerald-100"
      : variant === "warning"
        ? "border-orange-300/45 bg-orange-300/15 text-orange-100"
        : "border-white/20 bg-white/5 text-white/85";

  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${badgeClass}`}>{label}</span>;
}
