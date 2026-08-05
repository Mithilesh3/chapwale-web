import { type RestaurantSettingsErrors, type RestaurantSettingsValues } from "../../../lib/admin/settings";

type DeliverySettingsFormProps = {
  values: RestaurantSettingsValues;
  errors: RestaurantSettingsErrors;
  onChange: (updater: (current: RestaurantSettingsValues) => RestaurantSettingsValues) => void;
};

export default function DeliverySettingsForm({ values, errors, onChange }: DeliverySettingsFormProps) {
  const update = (field: keyof RestaurantSettingsValues, value: string) => {
    onChange((current) => ({
      ...current,
      [field]: value,
    }));
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">Delivery Settings</h3>

      <div className="mt-4 grid grid-cols-1 gap-3">
        <div>
          <label className="mb-1 block text-sm text-white/80">Delivery Charge *</label>
          <input
            type="number"
            min={0}
            value={values.deliveryCharge}
            onChange={(event) => update("deliveryCharge", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          />
          {errors.deliveryCharge ? <p className="mt-1 text-xs text-red-300">{errors.deliveryCharge}</p> : null}
        </div>

        <div>
          <label className="mb-1 block text-sm text-white/80">Free Delivery Above</label>
          <input
            type="number"
            min={0}
            value={values.freeDeliveryAbove}
            onChange={(event) => update("freeDeliveryAbove", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-white/80">Minimum Order Amount</label>
          <input
            type="number"
            min={0}
            value={values.minimumOrderAmount}
            onChange={(event) => update("minimumOrderAmount", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-white/80">Estimated Delivery Time (minutes)</label>
          <input
            type="number"
            min={0}
            value={values.estimatedDeliveryTime}
            onChange={(event) => update("estimatedDeliveryTime", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-white/80">Delivery Radius (km)</label>
          <input
            type="number"
            min={0}
            value={values.deliveryRadius}
            onChange={(event) => update("deliveryRadius", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          />
        </div>
      </div>
    </section>
  );
}
