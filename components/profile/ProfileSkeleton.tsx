export default function ProfileSkeleton() {
  return (
    <div className="space-y-8" aria-hidden="true">
      <div className="h-44 animate-pulse rounded-3xl border border-white/10 bg-white/[0.06]" />
      <div className="h-72 animate-pulse rounded-3xl border border-white/10 bg-white/[0.06]" />
      <div className="h-64 animate-pulse rounded-3xl border border-white/10 bg-white/[0.06]" />
    </div>
  );
}
