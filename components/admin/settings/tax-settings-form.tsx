import { type RestaurantSettingsValues } from "../../../lib/restaurant-settings";

type TaxSettingsFormProps = {
  values: RestaurantSettingsValues["taxSettings"];
  onChange: (next: RestaurantSettingsValues["taxSettings"]) => void;
};

export default function TaxSettingsForm({ values, onChange }: TaxSettingsFormProps) {
  const update = <K extends keyof RestaurantSettingsValues["taxSettings"]>(
    key: K,
    value: RestaurantSettingsValues["taxSettings"][K]
  ) => {
    onChange({
      ...values,
      [key]: value,
    });
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">Tax Settings</h3>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-2">
          <span className="text-sm text-white/80">GST Percentage</span>
          <input type="number" min={0} value={values.gstPercentage} onChange={(event) => update("gstPercentage", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Service Charge %</span>
          <input type="number" min={0} value={values.serviceChargePercentage} onChange={(event) => update("serviceChargePercentage", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Packing Charge</span>
          <input type="number" min={0} value={values.packingCharge} onChange={(event) => update("packingCharge", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
          <input type="checkbox" checked={values.enableTax} onChange={(event) => update("enableTax", event.target.checked)} />
          Enable Tax
        </label>
      </div>
    </section>
  );
}
