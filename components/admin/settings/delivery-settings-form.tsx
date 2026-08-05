import { type RestaurantSettingsValues } from "../../../lib/restaurant-settings";

type DeliverySettingsFormProps = {
  orderSettings: RestaurantSettingsValues["orderSettings"];
  deliverySettings: RestaurantSettingsValues["deliverySettings"];
  onOrderSettingsChange: (next: RestaurantSettingsValues["orderSettings"]) => void;
  onDeliverySettingsChange: (next: RestaurantSettingsValues["deliverySettings"]) => void;
};

export default function DeliverySettingsForm({
  orderSettings,
  deliverySettings,
  onOrderSettingsChange,
  onDeliverySettingsChange,
}: DeliverySettingsFormProps) {
  const updateOrder = <K extends keyof RestaurantSettingsValues["orderSettings"]>(
    key: K,
    value: RestaurantSettingsValues["orderSettings"][K]
  ) => {
    onOrderSettingsChange({
      ...orderSettings,
      [key]: value,
    });
  };

  const updateDelivery = <K extends keyof RestaurantSettingsValues["deliverySettings"]>(
    key: K,
    value: RestaurantSettingsValues["deliverySettings"][K]
  ) => {
    onDeliverySettingsChange({
      ...deliverySettings,
      [key]: value,
    });
  };

  return (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
        <h3 className="text-lg font-semibold text-white">Order Settings</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
            <input type="checkbox" checked={orderSettings.enablePickup} onChange={(event) => updateOrder("enablePickup", event.target.checked)} />
            Enable Pickup
          </label>

          <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
            <input type="checkbox" checked={orderSettings.enableDelivery} onChange={(event) => updateOrder("enableDelivery", event.target.checked)} />
            Enable Delivery
          </label>

          <label className="space-y-2">
            <span className="text-sm text-white/80">Minimum Order Value</span>
            <input type="number" min={0} value={orderSettings.minimumOrderValue} onChange={(event) => updateOrder("minimumOrderValue", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
          </label>

          <label className="space-y-2">
            <span className="text-sm text-white/80">Maximum Order Value</span>
            <input type="number" min={0} value={orderSettings.maximumOrderValue} onChange={(event) => updateOrder("maximumOrderValue", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
          </label>

          <label className="space-y-2">
            <span className="text-sm text-white/80">Estimated Preparation Time</span>
            <input type="number" min={1} value={orderSettings.estimatedPreparationTime} onChange={(event) => updateOrder("estimatedPreparationTime", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
          </label>

          <label className="space-y-2">
            <span className="text-sm text-white/80">Estimated Delivery Time</span>
            <input type="number" min={1} value={orderSettings.estimatedDeliveryTime} onChange={(event) => updateOrder("estimatedDeliveryTime", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
          </label>

          <label className="space-y-2 sm:col-span-2">
            <span className="text-sm text-white/80">Maximum Orders Per Hour</span>
            <input type="number" min={1} value={orderSettings.maximumOrdersPerHour} onChange={(event) => updateOrder("maximumOrdersPerHour", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
          </label>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
        <h3 className="text-lg font-semibold text-white">Delivery Settings</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-sm text-white/80">Base Delivery Charge</span>
            <input type="number" min={0} value={deliverySettings.baseDeliveryCharge} onChange={(event) => updateDelivery("baseDeliveryCharge", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
          </label>

          <label className="space-y-2">
            <span className="text-sm text-white/80">Free Delivery Above</span>
            <input type="number" min={0} value={deliverySettings.freeDeliveryAbove} onChange={(event) => updateDelivery("freeDeliveryAbove", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
          </label>

          <label className="space-y-2">
            <span className="text-sm text-white/80">Delivery Radius (KM)</span>
            <input type="number" min={0} value={deliverySettings.deliveryRadiusKm} onChange={(event) => updateDelivery("deliveryRadiusKm", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
          </label>

          <label className="space-y-2">
            <span className="text-sm text-white/80">Extra Charge Per KM</span>
            <input type="number" min={0} value={deliverySettings.extraChargePerKm} onChange={(event) => updateDelivery("extraChargePerKm", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]" />
          </label>

          <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
            <input type="checkbox" checked={deliverySettings.allowCashOnDelivery} onChange={(event) => updateDelivery("allowCashOnDelivery", event.target.checked)} />
            Allow Cash on Delivery
          </label>

          <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
            <input type="checkbox" checked={deliverySettings.allowOnlinePayment} onChange={(event) => updateDelivery("allowOnlinePayment", event.target.checked)} />
            Allow Online Payment
          </label>
        </div>
      </div>
    </section>
  );
}
