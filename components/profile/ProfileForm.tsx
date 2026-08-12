import { CheckCircle2, LoaderCircle } from "lucide-react";
import { type ProfileFormValues } from "../../types/profile";

type ProfileFormProps = {
  values: ProfileFormValues;
  phone: string;
  saving: boolean;
  uploadProgress: number;
  statusMessage: string | null;
  statusKind: "success" | "error" | null;
  onFieldChange: (field: keyof ProfileFormValues, value: string) => void;
  onSave: () => Promise<void>;
};

export default function ProfileForm({
  values,
  phone,
  saving,
  uploadProgress,
  statusMessage,
  statusKind,
  onFieldChange,
  onSave,
}: ProfileFormProps) {
  const showSavedState = statusKind === "success" && statusMessage === "Profile updated successfully.";

  return (
    <form
      className="rounded-3xl border border-white/10 bg-[#171717] p-6 shadow-[0_16px_36px_rgba(0,0,0,0.34)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_46px_rgba(0,0,0,0.38)] sm:p-8"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave();
      }}
    >
      <h2 className="text-base font-semibold tracking-wide text-white/90">Personal Information</h2>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        <label className="block space-y-2">
          <span className="text-sm font-medium text-white/65">Full Name</span>
          <input
            value={values.fullName}
            onChange={(event) => onFieldChange("fullName", event.target.value)}
            minLength={2}
            maxLength={60}
            required
            className="h-12 w-full rounded-[12px] border border-white/15 bg-[#121212] px-4 text-sm text-white outline-none transition duration-300 placeholder:text-white/35 focus:border-[#FF6B00] focus:shadow-[0_0_0_3px_rgba(255,107,0,0.20)]"
            placeholder="Enter your full name"
            aria-label="Full name"
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium text-white/65">Email Address</span>
          <input
            value={values.email}
            onChange={(event) => onFieldChange("email", event.target.value)}
            type="email"
            className="h-12 w-full rounded-[12px] border border-white/15 bg-[#121212] px-4 text-sm text-white outline-none transition duration-300 placeholder:text-white/35 focus:border-[#FF6B00] focus:shadow-[0_0_0_3px_rgba(255,107,0,0.20)]"
            placeholder="Not provided"
            aria-label="Email address"
          />
        </label>

        <label className="block space-y-2 md:col-span-2">
          <span className="text-sm font-medium text-white/65">Phone Number</span>
          <input
            value={phone}
            readOnly
            aria-readonly="true"
            className="h-12 w-full rounded-[12px] border border-white/15 bg-[#101010] px-4 text-sm text-white/70 outline-none"
            aria-label="Phone number"
          />
        </label>
      </div>

      {statusKind === "error" && statusMessage ? (
        <p className={`mt-4 text-sm ${statusKind === "error" ? "text-[#FF8A80]" : "text-[#B9F6CA]"}`} aria-live="polite">
          {statusMessage}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={saving || uploadProgress > 0}
        className="mt-6 inline-flex h-12 min-w-[220px] items-center justify-center gap-2 rounded-[12px] bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-6 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(255,107,0,0.30)] transition duration-300 hover:-translate-y-0.5 hover:scale-[1.02] hover:shadow-[0_16px_34px_rgba(255,107,0,0.34)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB07A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#171717] disabled:opacity-60"
      >
        {saving ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {!saving && showSavedState ? <CheckCircle2 className="h-4 w-4 animate-[pulse_1.1s_ease-in-out_1]" aria-hidden="true" /> : null}
        {saving ? "Saving..." : showSavedState ? "Saved" : "Save Changes"}
      </button>
    </form>
  );
}
