import { type ProfileViewModel } from "../../types/profile";

type ProfileCardProps = {
  profile: ProfileViewModel;
};

function formatDate(value: Date | null): string {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

function formatAuthMethod(authMethod: "phone" | "email"): string {
  return authMethod === "phone" ? "Phone OTP" : "Email & Password";
}

export default function ProfileCard({ profile }: ProfileCardProps) {
  return (
    <section className="rounded-3xl border border-white/10 bg-[#171717] p-6 shadow-[0_16px_36px_rgba(0,0,0,0.34)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_46px_rgba(0,0,0,0.38)] sm:p-8" aria-label="Account information">
      <h2 className="text-base font-semibold tracking-wide text-white/90">Account Details</h2>

      <dl className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
          <dt className="text-xs uppercase tracking-[0.12em] text-white/50">Email</dt>
          <dd className="mt-2 break-words text-sm font-medium text-white">{profile.email || "Not available"}</dd>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
          <dt className="text-xs uppercase tracking-[0.12em] text-white/50">Phone</dt>
          <dd className="mt-2 text-sm font-medium text-white">{profile.phone || "Not available"}</dd>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
          <dt className="text-xs uppercase tracking-[0.12em] text-white/50">Account Status</dt>
          <dd className="mt-2 inline-flex rounded-full border border-emerald-300/35 bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-100">
            Verified
          </dd>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
          <dt className="text-xs uppercase tracking-[0.12em] text-white/50">Member Since</dt>
          <dd className="mt-2 text-sm font-medium text-white">{formatDate(profile.createdAt)}</dd>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
          <dt className="text-xs uppercase tracking-[0.12em] text-white/50">Authentication</dt>
          <dd className="mt-2 text-sm font-medium text-white">{formatAuthMethod(profile.authMethod)}</dd>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
          <dt className="text-xs uppercase tracking-[0.12em] text-white/50">Last Login</dt>
          <dd className="mt-2 text-sm font-medium text-white">{formatDate(profile.lastLogin)}</dd>
        </div>
      </dl>
    </section>
  );
}
