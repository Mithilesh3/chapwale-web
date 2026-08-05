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
    <div className="rounded-2xl border border-white/10 bg-[#121212] p-5">
      <h2 className="text-sm font-semibold tracking-wide text-white/85">Account Details</h2>
      <dl className="mt-4 grid grid-cols-1 gap-4 text-sm text-white/80 sm:grid-cols-2">
        <div>
          <dt className="text-white/55">Member Since</dt>
          <dd className="mt-1 font-medium text-white">{formatDate(profile.createdAt)}</dd>
        </div>
        <div>
          <dt className="text-white/55">Authentication Method</dt>
          <dd className="mt-1 font-medium text-white">{formatAuthMethod(profile.authMethod)}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-white/55">Last Login</dt>
          <dd className="mt-1 font-medium text-white">{formatDate(profile.lastLogin)}</dd>
        </div>
      </dl>
    </div>
  );
}
