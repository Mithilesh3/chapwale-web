import { type RestaurantSettingsValues } from "../../../lib/admin/settings";

type SocialLinksSettingsProps = {
  values: RestaurantSettingsValues;
  onChange: (updater: (current: RestaurantSettingsValues) => RestaurantSettingsValues) => void;
};

export default function SocialLinksSettings({ values, onChange }: SocialLinksSettingsProps) {
  const update = (field: "instagram" | "facebook" | "whatsapp", value: string) => {
    onChange((current) => ({
      ...current,
      [field]: value,
    }));
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">Social Links</h3>

      <div className="mt-4 grid grid-cols-1 gap-3">
        <div>
          <label className="mb-1 block text-sm text-white/80">Instagram</label>
          <input
            type="url"
            value={values.instagram}
            onChange={(event) => update("instagram", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-white/80">Facebook</label>
          <input
            type="url"
            value={values.facebook}
            onChange={(event) => update("facebook", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-white/80">WhatsApp</label>
          <input
            type="text"
            value={values.whatsapp}
            onChange={(event) => update("whatsapp", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          />
        </div>
      </div>
    </section>
  );
}
