export default function OrdersSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
      <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
      <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
      <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
    </div>
  );
}
