import { type RestaurantSettingsValues } from "../../../lib/admin/settings";

type PaymentSettingsProps = {
  values: RestaurantSettingsValues;
  razorpayConnected: boolean;
  onChange: (updater: (current: RestaurantSettingsValues) => RestaurantSettingsValues) => void;
};

export default function PaymentSettings({ values, razorpayConnected, onChange }: PaymentSettingsProps) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">Payment Settings</h3>

      <div className="mt-4 space-y-3">
        <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white/85">
          Razorpay Connected: {razorpayConnected ? "Yes" : "No"}
        </div>

        <div>
          <p className="mb-2 text-sm text-white/80">Payment Methods</p>

          <label className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
            <span>Enable Online Payment</span>
            <input
              type="checkbox"
              checked={values.onlinePaymentEnabled}
              disabled={!razorpayConnected}
              onChange={(event) =>
                onChange((current) => ({
                  ...current,
                  onlinePaymentEnabled: event.target.checked,
                }))
              }
            />
          </label>

          <label className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
            <span>Enable COD</span>
            <input
              type="checkbox"
              checked={values.codEnabled}
              onChange={(event) =>
                onChange((current) => ({
                  ...current,
                  codEnabled: event.target.checked,
                }))
              }
            />
          </label>
        </div>
      </div>
    </section>
  );
}
