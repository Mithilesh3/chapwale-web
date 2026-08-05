import { type RestaurantSettingsValues } from "../../../lib/admin/settings";

type TaxSettingsFormProps = {
  values: RestaurantSettingsValues;
  onChange: (updater: (current: RestaurantSettingsValues) => RestaurantSettingsValues) => void;
};

export default function TaxSettingsForm({ values, onChange }: TaxSettingsFormProps) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">GST Settings</h3>

      <div className="mt-4 space-y-3">
        <label className="inline-flex items-center gap-2 text-sm text-white/85">
          <input
            type="checkbox"
            checked={values.gstEnabled}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                gstEnabled: event.target.checked,
              }))
            }
          />
          Enable GST
        </label>

        <div>
          <label className="mb-1 block text-sm text-white/80">GST Percentage</label>
          <input
            type="number"
            min={0}
            value={values.gstPercentage}
            disabled={!values.gstEnabled}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                gstPercentage: event.target.value,
              }))
            }
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00] disabled:opacity-60"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-white/80">GST Number</label>
          <input
            type="text"
            value={values.gstNumber}
            disabled={!values.gstEnabled}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                gstNumber: event.target.value,
              }))
            }
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00] disabled:opacity-60"
          />
        </div>

        <p className="text-xs text-white/60">Customer billing should use these GST values automatically.</p>
      </div>
    </section>
  );
}
