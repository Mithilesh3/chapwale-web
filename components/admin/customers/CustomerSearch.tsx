type CustomerSearchProps = {
  value: string;
  onChange: (value: string) => void;
};

export default function CustomerSearch({ value, onChange }: CustomerSearchProps) {
  return (
    <label className="block w-full md:max-w-sm">
      <span className="sr-only">Search customers</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search by customer name, phone, email"
        className="h-11 w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
      />
    </label>
  );
}
