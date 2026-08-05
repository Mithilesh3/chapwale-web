import { type RestaurantSettingsValues } from "../../../lib/restaurant-settings";

type SocialLinksFormProps = {
  values: RestaurantSettingsValues["socialMedia"];
  onChange: (next: RestaurantSettingsValues["socialMedia"]) => void;
};

export default function SocialLinksForm({ values, onChange }: SocialLinksFormProps) {
  const update = <K extends keyof RestaurantSettingsValues["socialMedia"]>(
    key: K,
    value: RestaurantSettingsValues["socialMedia"][K]
  ) => {
    onChange({
      ...values,
      [key]: value,
    });
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">Social Media</h3>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="space-y-2">
          <span className="text-sm text-white/80">Facebook</span>
          <input value={values.facebook} onChange={(event) => update("facebook", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Instagram</span>
          <input value={values.instagram} onChange={(event) => update("instagram", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">YouTube</span>
          <input value={values.youtube} onChange={(event) => update("youtube", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Twitter / X</span>
          <input value={values.twitterX} onChange={(event) => update("twitterX", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2 md:col-span-2">
          <span className="text-sm text-white/80">LinkedIn</span>
          <input value={values.linkedIn} onChange={(event) => update("linkedIn", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>
      </div>
    </section>
  );
}
