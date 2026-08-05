import Image from "next/image";
import { useEffect, useMemo } from "react";
import { type RestaurantSettingsErrors, type RestaurantSettingsValues } from "../../../lib/admin/settings";

type RestaurantInfoFormProps = {
  values: RestaurantSettingsValues;
  errors: RestaurantSettingsErrors;
  logoFile: File | null;
  onLogoFileChange: (file: File | null) => void;
  onChange: (updater: (current: RestaurantSettingsValues) => RestaurantSettingsValues) => void;
};

export default function RestaurantInfoForm({
  values,
  errors,
  logoFile,
  onLogoFileChange,
  onChange,
}: RestaurantInfoFormProps) {
  const logoPreview = useMemo(() => {
    if (!logoFile) {
      return values.logo;
    }

    return URL.createObjectURL(logoFile);
  }, [logoFile, values.logo]);

  useEffect(() => {
    if (!logoFile || !logoPreview.startsWith("blob:")) {
      return;
    }

    return () => URL.revokeObjectURL(logoPreview);
  }, [logoFile, logoPreview]);

  const update = (field: keyof RestaurantSettingsValues, value: string) => {
    onChange((current) => ({
      ...current,
      [field]: value,
    }));
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">Restaurant Information</h3>

      <div className="mt-4 space-y-4">
        <div>
          <p className="mb-2 text-sm text-white/80">Restaurant Logo</p>
          <div className="flex items-center gap-3">
            {logoPreview ? (
              <div className="relative h-16 w-16 overflow-hidden rounded-xl border border-white/15 bg-black/30">
                <Image src={logoPreview} alt="Restaurant logo" fill className="object-cover" unoptimized />
              </div>
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-white/15 bg-black/30 text-xs text-white/55">
                No Logo
              </div>
            )}

            <input
              type="file"
              accept="image/*"
              onChange={(event) => onLogoFileChange(event.target.files?.[0] ?? null)}
              className="block w-full max-w-xs text-sm text-white/80 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="mb-1 block text-sm text-white/80">Restaurant Name *</label>
            <input
              type="text"
              value={values.restaurantName}
              onChange={(event) => update("restaurantName", event.target.value)}
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
            />
            {errors.restaurantName ? <p className="mt-1 text-xs text-red-300">{errors.restaurantName}</p> : null}
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/80">Owner Name</label>
            <input
              type="text"
              value={values.ownerName}
              onChange={(event) => update("ownerName", event.target.value)}
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/80">Phone Number *</label>
            <input
              type="tel"
              value={values.phone}
              onChange={(event) => update("phone", event.target.value)}
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
            />
            {errors.phone ? <p className="mt-1 text-xs text-red-300">{errors.phone}</p> : null}
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/80">Support Email *</label>
            <input
              type="email"
              value={values.email}
              onChange={(event) => update("email", event.target.value)}
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
            />
            {errors.email ? <p className="mt-1 text-xs text-red-300">{errors.email}</p> : null}
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/80">Address *</label>
            <textarea
              value={values.address}
              onChange={(event) => update("address", event.target.value)}
              rows={3}
              className="w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 py-2.5 text-sm text-white outline-none focus:border-[#FF6B00]"
            />
            {errors.address ? <p className="mt-1 text-xs text-red-300">{errors.address}</p> : null}
          </div>

          <div>
            <label className="mb-1 block text-sm text-white/80">Google Maps URL</label>
            <input
              type="url"
              value={values.googleMapsUrl}
              onChange={(event) => update("googleMapsUrl", event.target.value)}
              className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
            />
            {errors.googleMapsUrl ? <p className="mt-1 text-xs text-red-300">{errors.googleMapsUrl}</p> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
