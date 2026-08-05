"use client";

type AvailabilityToggleProps = {
  isAvailable: boolean;
  disabled?: boolean;
  onToggle: (nextValue: boolean) => void;
};

export default function AvailabilityToggle({
  isAvailable,
  disabled = false,
  onToggle,
}: AvailabilityToggleProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onToggle(!isAvailable)}
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
        isAvailable
          ? "border-emerald-300/40 bg-emerald-300/15 text-emerald-100"
          : "border-red-300/40 bg-red-300/15 text-red-100"
      }`}
    >
      {isAvailable ? "Available" : "Out of Stock"}
    </button>
  );
}
