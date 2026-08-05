import {
  WEEK_DAYS,
  getCurrentOpenStatus,
  type BusinessHours,
  type DayHours,
  type WeekDay,
} from "../../../lib/restaurant-settings";

type BusinessHoursFormProps = {
  values: BusinessHours;
  onChange: (next: BusinessHours) => void;
};

export default function BusinessHoursForm({ values, onChange }: BusinessHoursFormProps) {
  const updateDay = (day: WeekDay, next: DayHours) => {
    onChange({
      ...values,
      [day]: next,
    });
  };

  const status = getCurrentOpenStatus(values);

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-white">Business Hours</h3>
        <span
          className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${
            status === "Open Now"
              ? "border-emerald-300/40 bg-emerald-300/15 text-emerald-100"
              : "border-red-300/40 bg-red-300/15 text-red-100"
          }`}
        >
          {status}
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {WEEK_DAYS.map((day) => {
          const dayHours = values[day];
          return (
            <div key={day} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="flex flex-wrap items-center gap-3">
                <p className="w-24 text-sm font-medium text-white">{day}</p>

                <label className="inline-flex items-center gap-2 text-xs text-white/70">
                  <input
                    type="checkbox"
                    checked={dayHours.isClosed}
                    onChange={(event) => updateDay(day, { ...dayHours, isClosed: event.target.checked })}
                  />
                  Closed
                </label>

                <input
                  type="time"
                  value={dayHours.openTime}
                  disabled={dayHours.isClosed}
                  onChange={(event) => updateDay(day, { ...dayHours, openTime: event.target.value })}
                  className="h-10 rounded-lg border border-white/15 bg-[#1a1a1a] px-2 text-xs text-white outline-none focus:border-[#FF6B00] disabled:opacity-50"
                />

                <input
                  type="time"
                  value={dayHours.closeTime}
                  disabled={dayHours.isClosed}
                  onChange={(event) => updateDay(day, { ...dayHours, closeTime: event.target.value })}
                  className="h-10 rounded-lg border border-white/15 bg-[#1a1a1a] px-2 text-xs text-white outline-none focus:border-[#FF6B00] disabled:opacity-50"
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
