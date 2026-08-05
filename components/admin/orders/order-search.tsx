"use client";

type OrderSearchProps = {
  value: string;
  onChange: (nextValue: string) => void;
};

export default function OrderSearch({ value, onChange }: OrderSearchProps) {
  return (
    <label className="block w-full md:max-w-sm">
      <span className="sr-only">Search orders</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search order number, customer name, phone"
        className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
      />
    </label>
  );
}
