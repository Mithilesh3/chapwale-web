"use client";

type FeaturedToggleProps = {
  isFeatured: boolean;
  disabled?: boolean;
  onToggle: (nextValue: boolean) => void;
};

export default function FeaturedToggle({
  isFeatured,
  disabled = false,
  onToggle,
}: FeaturedToggleProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onToggle(!isFeatured)}
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
        isFeatured
          ? "border-amber-300/40 bg-amber-300/15 text-amber-100"
          : "border-white/20 bg-white/5 text-white/70"
      }`}
    >
      {isFeatured ? "Featured" : "Not Featured"}
    </button>
  );
}
