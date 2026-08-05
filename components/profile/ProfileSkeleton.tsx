export default function ProfileSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
      <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
      <div className="h-32 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
    </div>
  );
}
