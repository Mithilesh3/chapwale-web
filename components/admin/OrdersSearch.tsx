type OrdersSearchProps = {
  value: string;
  onChange: (value: string) => void;
};

export default function OrdersSearch({ value, onChange }: OrdersSearchProps) {
  return (
    <label className="block w-full md:max-w-sm">
      <span className="sr-only">Search orders</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search by order number, customer name, phone"
        className="h-11 w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
      />
    </label>
  );
}
