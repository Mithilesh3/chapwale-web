export default function LoadingSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={`card-skeleton-${index}`}
            className="h-28 animate-pulse rounded-2xl border border-white/10 bg-white/10"
          />
        ))}
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#141414]/90 p-4">
        <div className="h-8 w-52 animate-pulse rounded-lg bg-white/10" />
        <div className="mt-4 space-y-2">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={`table-row-skeleton-${index}`} className="h-10 animate-pulse rounded-lg bg-white/10" />
          ))}
        </div>
      </div>
    </div>
  );
}
