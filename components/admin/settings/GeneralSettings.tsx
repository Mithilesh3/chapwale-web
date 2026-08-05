import { type RestaurantSettingsValues } from "../../../lib/admin/settings";

type GeneralSettingsProps = {
  values: RestaurantSettingsValues;
  onChange: (updater: (current: RestaurantSettingsValues) => RestaurantSettingsValues) => void;
};

export default function GeneralSettings({ values, onChange }: GeneralSettingsProps) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">General Settings</h3>

      <div className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm text-white/80">Currency</label>
            <select
              value={values.currency}
              onChange={(event) =>
                onChange((current) => ({
                  ...current,
                  currency: event.target.value === "USD" ? "USD" : "INR",
                }))
              }
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
            >
              <option value="INR">INR</option>
              <option value="USD">USD</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/80">Time Zone</label>
            <select
              value={values.timezone}
              onChange={(event) =>
                onChange((current) => ({
                  ...current,
                  timezone: event.target.value,
                }))
              }
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
            >
              <option value="Asia/Kolkata">Asia/Kolkata</option>
              <option value="Asia/Dubai">Asia/Dubai</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm text-white/80">Theme</p>
          <div className="flex gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-white/85">
              <input
                type="radio"
                name="theme"
                checked={values.theme === "Light"}
                onChange={() =>
                  onChange((current) => ({
                    ...current,
                    theme: "Light",
                  }))
                }
              />
              Light
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-white/85">
              <input
                type="radio"
                name="theme"
                checked={values.theme === "Dark"}
                onChange={() =>
                  onChange((current) => ({
                    ...current,
                    theme: "Dark",
                  }))
                }
              />
              Dark
            </label>
          </div>
        </div>

        <label className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85">
          <span>Notification Sound</span>
          <input
            type="checkbox"
            checked={values.notificationSound}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                notificationSound: event.target.checked,
              }))
            }
          />
        </label>
      </div>
    </section>
  );
}
