type EmptyStateProps = {
  title: string;
  description?: string;
};

export default function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#141414]/90 px-6 py-14 text-center">
      <p className="text-lg font-semibold text-white/90">{title}</p>
      {description ? <p className="mt-2 text-sm text-white/65">{description}</p> : null}
    </div>
  );
}
