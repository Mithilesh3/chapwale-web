import { type RestaurantSettingsErrors, type RestaurantSettingsValues } from "../../../lib/admin/settings";

type BusinessHoursFormProps = {
  values: RestaurantSettingsValues;
  errors: RestaurantSettingsErrors;
  onChange: (updater: (current: RestaurantSettingsValues) => RestaurantSettingsValues) => void;
};

export default function BusinessHoursForm({ values, errors, onChange }: BusinessHoursFormProps) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">Business Hours</h3>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm text-white/80">Opening Time *</label>
          <input
            type="time"
            value={values.openingTime}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                openingTime: event.target.value,
              }))
            }
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          />
          {errors.openingTime ? <p className="mt-1 text-xs text-red-300">{errors.openingTime}</p> : null}
        </div>

        <div>
          <label className="mb-1 block text-sm text-white/80">Closing Time *</label>
          <input
            type="time"
            value={values.closingTime}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                closingTime: event.target.value,
              }))
            }
            className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
          />
          {errors.closingTime ? <p className="mt-1 text-xs text-red-300">{errors.closingTime}</p> : null}
        </div>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-sm text-white/80">Restaurant Status</p>
        <div className="flex flex-wrap gap-4">
          <label className="inline-flex items-center gap-2 text-sm text-white/85">
            <input
              type="radio"
              name="restaurantStatus"
              checked={values.restaurantStatus === "Open"}
              onChange={() =>
                onChange((current) => ({
                  ...current,
                  restaurantStatus: "Open",
                }))
              }
            />
            Open
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-white/85">
            <input
              type="radio"
              name="restaurantStatus"
              checked={values.restaurantStatus === "Closed"}
              onChange={() =>
                onChange((current) => ({
                  ...current,
                  restaurantStatus: "Closed",
                }))
              }
            />
            Closed
          </label>
        </div>
        <p className="mt-2 text-xs text-white/60">
          When closed, customer website should display &quot;Restaurant Closed&quot; and disable new orders.
        </p>
      </div>
    </section>
  );
}
