"use client";

import { useMemo, useState } from "react";
import BusinessHoursForm from "../../../../components/admin/settings/BusinessHoursForm";
import DeliverySettingsForm from "../../../../components/admin/settings/DeliverySettingsForm";
import GeneralSettings from "../../../../components/admin/settings/GeneralSettings";
import PaymentSettings from "../../../../components/admin/settings/PaymentSettings";
import RestaurantInfoForm from "../../../../components/admin/settings/RestaurantInfoForm";
import SocialLinksSettings from "../../../../components/admin/settings/SocialLinksSettings";
import TaxSettingsForm from "../../../../components/admin/settings/TaxSettingsForm";
import { useAdminAuth } from "../../../../hooks/use-admin-auth";
import { useRestaurantSettings } from "../../../../hooks/use-restaurant-settings";
import { getSafeErrorMessage } from "../../../../lib/auth-errors";

type SaveMessage = {
  kind: "success" | "error";
  text: string;
};

function SettingsSkeleton() {
  return (
    <section className="space-y-4">
      <div className="h-28 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {Array.from({ length: 7 }).map((_, index) => (
          <div key={`settings-skeleton-${index}`} className="h-72 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
        ))}
      </div>
    </section>
  );
}

export default function AdminSettingsPage() {
  const { user, adminProfile } = useAdminAuth();
  const {
    values,
    loading,
    error,
    isConfigured,
    saveState,
    isDirty,
    validationErrors,
    setValues,
    saveValues,
  } = useRestaurantSettings();

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [message, setMessage] = useState<SaveMessage | null>(null);

  const hasErrors = useMemo(() => Object.keys(validationErrors).length > 0, [validationErrors]);
  const isSaving = saveState === "saving";
  const hasUnsavedChanges = isDirty || logoFile !== null;
  const razorpayConnected = Boolean(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID);

  const handleSave = async () => {
    setMessage(null);

    if (hasErrors) {
      setMessage({
        kind: "error",
        text: "Please fix validation errors before saving.",
      });
      return;
    }

    try {
      const valuesToSave = razorpayConnected
        ? values
        : {
            ...values,
            onlinePaymentEnabled: false,
          };

      await saveValues({
        values: valuesToSave,
        logoFile,
        updatedBy: adminProfile?.name || user?.uid || "admin",
      });

      setLogoFile(null);
      setMessage({
        kind: "success",
        text: "Settings Saved Successfully.",
      });
    } catch (nextError) {
      setMessage({
        kind: "error",
        text: getSafeErrorMessage(nextError, "Unable to save settings."),
      });
    }
  };

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">
          Settings management requires NEXT_PUBLIC_FIREBASE_* environment variables.
        </p>
      </section>
    );
  }

  if (loading) {
    return <SettingsSkeleton />;
  }

  return (
    <section className="space-y-4">
      <header className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5 sm:p-6">
        <p className="text-xs uppercase tracking-[0.18em] text-white/50">Restaurant Settings</p>
        <h2 className="mt-2 text-2xl font-semibold text-white">Settings</h2>
        <p className="mt-2 text-sm text-white/65">
          Configure daily operations for your restaurant in one place.
        </p>
      </header>

      {error || message ? (
        <div
          className={`rounded-2xl p-4 text-sm ${
            message?.kind === "success"
              ? "border border-emerald-500/40 bg-emerald-500/10 text-emerald-100"
              : "border border-red-500/40 bg-red-500/10 text-red-100"
          }`}
        >
          {message?.text ?? error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RestaurantInfoForm
          values={values}
          errors={validationErrors}
          logoFile={logoFile}
          onLogoFileChange={setLogoFile}
          onChange={setValues}
        />

        <BusinessHoursForm values={values} errors={validationErrors} onChange={setValues} />

        <DeliverySettingsForm values={values} errors={validationErrors} onChange={setValues} />

        <TaxSettingsForm values={values} onChange={setValues} />

        <PaymentSettings
          values={values}
          razorpayConnected={razorpayConnected}
          onChange={(updater) =>
            setValues((current) => {
              const next = updater(current);

              if (!razorpayConnected) {
                return {
                  ...next,
                  onlinePaymentEnabled: false,
                };
              }

              return next;
            })
          }
        />

        <GeneralSettings values={values} onChange={setValues} />

        <SocialLinksSettings values={values} onChange={setValues} />
      </div>

      <div className="sticky bottom-0 z-20 rounded-2xl border border-white/10 bg-[#101010]/95 p-4 backdrop-blur">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-white/75">
            {hasUnsavedChanges
              ? "You have unsaved changes."
              : saveState === "saved"
                ? "Settings Saved Successfully."
                : "All settings are up to date."}
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving || !hasUnsavedChanges}
              className="rounded-lg bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 py-2 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
