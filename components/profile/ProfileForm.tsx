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
  return (
    <form
      className="rounded-2xl border border-white/10 bg-[#121212] p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave();
      }}
    >
      <h2 className="text-sm font-semibold tracking-wide text-white/85">Personal Information</h2>

      <div className="mt-4 space-y-4">
        <label className="block space-y-2">
          <span className="text-sm font-medium text-white/80">Full Name</span>
          <input
            value={values.fullName}
            onChange={(event) => onFieldChange("fullName", event.target.value)}
            minLength={2}
            maxLength={60}
            required
            className="h-11 w-full rounded-xl border border-white/15 bg-[#131313] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
            placeholder="Enter your full name"
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium text-white/80">Email Address</span>
          <input
            value={values.email}
            onChange={(event) => onFieldChange("email", event.target.value)}
            type="email"
            required
            className="h-11 w-full rounded-xl border border-white/15 bg-[#131313] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
            placeholder="Enter your email"
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium text-white/80">Phone Number</span>
          <input
            value={phone}
            readOnly
            aria-readonly="true"
            className="h-11 w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white/70 outline-none"
          />
        </label>
      </div>

      {statusMessage ? (
        <p className={`mt-4 text-sm ${statusKind === "error" ? "text-[#FF8A80]" : "text-[#B9F6CA]"}`} aria-live="polite">
          {statusMessage}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={saving || uploadProgress > 0}
        className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] disabled:opacity-60"
      >
        {saving ? "Saving..." : "Save Changes"}
      </button>
    </form>
  );
}
