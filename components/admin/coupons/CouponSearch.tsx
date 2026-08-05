type CouponSearchProps = {
  value: string;
  onChange: (value: string) => void;
};

export default function CouponSearch({ value, onChange }: CouponSearchProps) {
  return (
    <label className="block w-full md:max-w-sm">
      <span className="sr-only">Search coupons</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search by coupon code or title"
        className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
      />
    </label>
  );
}
