type CustomerStatusBadgeProps = {
  blocked: boolean;
  isVip: boolean;
};

export default function CustomerStatusBadge({ blocked, isVip }: CustomerStatusBadgeProps) {
  if (blocked) {
    return (
      <span className="inline-flex rounded-full border border-rose-300/45 bg-rose-300/15 px-2.5 py-1 text-xs font-semibold text-rose-100">
        Blocked
      </span>
    );
  }

  if (isVip) {
    return (
      <span className="inline-flex rounded-full border border-amber-300/45 bg-amber-300/15 px-2.5 py-1 text-xs font-semibold text-amber-100">
        VIP
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full border border-emerald-300/45 bg-emerald-300/15 px-2.5 py-1 text-xs font-semibold text-emerald-100">
      Active
    </span>
  );
}
