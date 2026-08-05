import { type RestaurantSettingsErrors, type RestaurantSettingsValues } from "../../../lib/restaurant-settings";

type RestaurantInfoFormProps = {
  values: RestaurantSettingsValues["general"];
  errors: RestaurantSettingsErrors;
  onChange: (next: RestaurantSettingsValues["general"]) => void;
};

function fieldError(errors: RestaurantSettingsErrors, key: string): string | undefined {
  return errors[key];
}

export default function RestaurantInfoForm({ values, errors, onChange }: RestaurantInfoFormProps) {
  const update = <K extends keyof RestaurantSettingsValues["general"]>(
    key: K,
    value: RestaurantSettingsValues["general"][K]
  ) => {
    onChange({
      ...values,
      [key]: value,
    });
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">General Information</h3>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="space-y-2">
          <span className="text-sm text-white/80">Restaurant Name</span>
          <input value={values.restaurantName} onChange={(event) => update("restaurantName", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError(errors, "general.restaurantName") ? <p className="text-xs text-red-300">{fieldError(errors, "general.restaurantName")}</p> : null}
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Support Email</span>
          <input value={values.supportEmail} onChange={(event) => update("supportEmail", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError(errors, "general.supportEmail") ? <p className="text-xs text-red-300">{fieldError(errors, "general.supportEmail")}</p> : null}
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Support Phone</span>
          <input value={values.supportPhone} onChange={(event) => update("supportPhone", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError(errors, "general.supportPhone") ? <p className="text-xs text-red-300">{fieldError(errors, "general.supportPhone")}</p> : null}
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">WhatsApp Number</span>
          <input value={values.whatsappNumber} onChange={(event) => update("whatsappNumber", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError(errors, "general.whatsappNumber") ? <p className="text-xs text-red-300">{fieldError(errors, "general.whatsappNumber")}</p> : null}
        </label>

        <label className="space-y-2 md:col-span-2">
          <span className="text-sm text-white/80">Short Description</span>
          <input value={values.shortDescription} onChange={(event) => update("shortDescription", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2 md:col-span-2">
          <span className="text-sm text-white/80">Full Description</span>
          <textarea value={values.fullDescription} onChange={(event) => update("fullDescription", event.target.value)} rows={4} className="w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">GST Number</span>
          <input value={values.gstNumber} onChange={(event) => update("gstNumber", event.target.value.toUpperCase())} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError(errors, "general.gstNumber") ? <p className="text-xs text-red-300">{fieldError(errors, "general.gstNumber")}</p> : null}
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">FSSAI License Number</span>
          <input value={values.fssaiLicenseNumber} onChange={(event) => update("fssaiLicenseNumber", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">PAN Number</span>
          <input value={values.panNumber} onChange={(event) => update("panNumber", event.target.value.toUpperCase())} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/80">Website URL</span>
          <input value={values.websiteUrl} onChange={(event) => update("websiteUrl", event.target.value)} className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none focus:border-[#FF6B00]" />
          {fieldError(errors, "general.websiteUrl") ? <p className="text-xs text-red-300">{fieldError(errors, "general.websiteUrl")}</p> : null}
        </label>
      </div>
    </section>
  );
}
