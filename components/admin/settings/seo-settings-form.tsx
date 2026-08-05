import { type RestaurantSettingsValues } from "../../../lib/restaurant-settings";

type SeoSettingsFormProps = {
  values: RestaurantSettingsValues["seo"];
  onChange: (next: RestaurantSettingsValues["seo"]) => void;
};

export default function SeoSettingsForm({ values, onChange }: SeoSettingsFormProps) {
  const update = <K extends keyof RestaurantSettingsValues["seo"]>(
    key: K,
    value: RestaurantSettingsValues["seo"][K]
  ) => {
    onChange({
      ...values,
      [key]: value,
    });
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">SEO Settings</h3>

      <div className="mt-4 grid grid-cols-1 gap-4">
        <label className="space-y-2">
          <span className="text-sm text-white/80">Meta Title</span>
          <input value={values.metaTitle} onChange={(event) => update("metaTitle", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Meta Description</span>
          <textarea value={values.metaDescription} onChange={(event) => update("metaDescription", event.target.value)} rows={3} className="w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Keywords</span>
          <input value={values.keywords} onChange={(event) => update("keywords", event.target.value)} placeholder="chaap, vegetarian, tandoor" className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#FF6B00]" />
        </label>
      </div>
    </section>
  );
}
