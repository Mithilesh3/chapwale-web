import { type RestaurantSettingsErrors, type RestaurantSettingsValues } from "../../../lib/restaurant-settings";

type AddressFormProps = {
  values: RestaurantSettingsValues["address"];
  errors: RestaurantSettingsErrors;
  onChange: (next: RestaurantSettingsValues["address"]) => void;
};

export default function AddressForm({ values, errors, onChange }: AddressFormProps) {
  const update = <K extends keyof RestaurantSettingsValues["address"]>(
    key: K,
    value: RestaurantSettingsValues["address"][K]
  ) => {
    onChange({
      ...values,
      [key]: value,
    });
  };

  const fieldError = (key: string) => errors[key];

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">Address</h3>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="space-y-2 md:col-span-2">
          <span className="text-sm text-white/80">Complete Address</span>
          <textarea value={values.completeAddress} onChange={(event) => update("completeAddress", event.target.value)} rows={3} className="w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError("address.completeAddress") ? <p className="text-xs text-red-300">{fieldError("address.completeAddress")}</p> : null}
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">City</span>
          <input value={values.city} onChange={(event) => update("city", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError("address.city") ? <p className="text-xs text-red-300">{fieldError("address.city")}</p> : null}
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">State</span>
          <input value={values.state} onChange={(event) => update("state", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError("address.state") ? <p className="text-xs text-red-300">{fieldError("address.state")}</p> : null}
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Country</span>
          <input value={values.country} onChange={(event) => update("country", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError("address.country") ? <p className="text-xs text-red-300">{fieldError("address.country")}</p> : null}
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Pincode</span>
          <input value={values.pincode} onChange={(event) => update("pincode", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError("address.pincode") ? <p className="text-xs text-red-300">{fieldError("address.pincode")}</p> : null}
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Latitude</span>
          <input value={values.latitude} onChange={(event) => update("latitude", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError("address.latitude") ? <p className="text-xs text-red-300">{fieldError("address.latitude")}</p> : null}
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Longitude</span>
          <input value={values.longitude} onChange={(event) => update("longitude", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError("address.longitude") ? <p className="text-xs text-red-300">{fieldError("address.longitude")}</p> : null}
        </label>

        <label className="space-y-2 md:col-span-2">
          <span className="text-sm text-white/80">Google Maps Link</span>
          <input value={values.googleMapsLink} onChange={(event) => update("googleMapsLink", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError("address.googleMapsLink") ? <p className="text-xs text-red-300">{fieldError("address.googleMapsLink")}</p> : null}
        </label>
      </div>
    </section>
  );
}
