type PriceInputProps = {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  error?: string;
  min?: number;
};

export default function PriceInput({
  label,
  value,
  onChange,
  error,
  min = 0,
}: PriceInputProps) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-white/85">{label}</span>
      <input
        type="number"
        min={min}
        step="0.01"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
      />
      {error ? <p className="text-xs text-red-300">{error}</p> : null}
    </label>
  );
}
