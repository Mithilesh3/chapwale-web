import { type AddressFormErrors, type AddressFormValues, type AddressType } from "../../../types/address";

type AddressFormProps = {
  values: AddressFormValues;
  errors: AddressFormErrors;
  saving: boolean;
  isEditing: boolean;
  onChange: <K extends keyof AddressFormValues>(field: K, value: AddressFormValues[K]) => void;
  onCancel: () => void;
  onSubmit: () => Promise<void>;
};

const addressTypes: AddressType[] = ["Home", "Work", "Other"];

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="text-xs text-[#FF8A80]">{message}</p>;
}

export default function AddressForm({
  values,
  errors,
  saving,
  isEditing,
  onChange,
  onCancel,
  onSubmit,
}: AddressFormProps) {
  return (
    <form
      className="rounded-2xl border border-white/10 bg-[#121212] p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit();
      }}
    >
      <h2 className="text-base font-semibold text-white">{isEditing ? "Edit Address" : "Add New Address"}</h2>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="space-y-2 sm:col-span-2">
          <span className="text-sm text-white/85">Full Address</span>
          <textarea
            value={values.fullAddress}
            onChange={(event) => onChange("fullAddress", event.target.value)}
            rows={3}
            className="w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
          />
          <FieldError message={errors.fullAddress} />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/85">Landmark (optional)</span>
          <input
            value={values.landmark}
            onChange={(event) => onChange("landmark", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
          />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/85">City</span>
          <input
            value={values.city}
            onChange={(event) => onChange("city", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
          />
          <FieldError message={errors.city} />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/85">State</span>
          <input
            value={values.state}
            onChange={(event) => onChange("state", event.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
          />
          <FieldError message={errors.state} />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/85">Pincode</span>
          <input
            value={values.pincode}
            onChange={(event) => onChange("pincode", event.target.value)}
            inputMode="numeric"
            className="h-11 w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
          />
          <FieldError message={errors.pincode} />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/85">Latitude (optional)</span>
          <input
            value={values.latitude}
            onChange={(event) => onChange("latitude", event.target.value)}
            inputMode="decimal"
            className="h-11 w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
          />
          <FieldError message={errors.latitude} />
        </label>

        <label className="space-y-2">
          <span className="text-sm text-white/85">Longitude (optional)</span>
          <input
            value={values.longitude}
            onChange={(event) => onChange("longitude", event.target.value)}
            inputMode="decimal"
            className="h-11 w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
          />
          <FieldError message={errors.longitude} />
        </label>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <fieldset className="rounded-xl border border-white/15 bg-[#101010] p-3">
          <legend className="px-1 text-xs text-white/60">Address Type</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {addressTypes.map((type) => (
              <label key={type} className="inline-flex items-center gap-2 text-sm text-white">
                <input
                  type="radio"
                  name="addressType"
                  checked={values.label === type}
                  onChange={() => onChange("label", type)}
                />
                {type}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="inline-flex items-center gap-3 rounded-xl border border-white/15 bg-[#101010] px-4 py-3 text-sm text-white">
          <input
            type="checkbox"
            checked={values.isDefault}
            onChange={(event) => onChange("isDefault", event.target.checked)}
          />
          Set as Default Address
        </label>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] disabled:opacity-60"
        >
          {saving ? "Saving..." : isEditing ? "Update Address" : "Save Address"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-11 items-center justify-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
