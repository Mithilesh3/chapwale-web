"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "../../../hooks/use-admin-auth";
import AuthLoadingSpinner from "../../../components/admin/auth-loading-spinner";

type LoginFormState = {
  email: string;
  password: string;
};

const initialFormState: LoginFormState = {
  email: "",
  password: "",
};

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, loading, isAuthenticated, isConfigured, error } = useAdminAuth();
  const [formState, setFormState] = useState<LoginFormState>(initialFormState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && isAuthenticated) {
      router.replace("/admin/dashboard");
    }
  }, [isAuthenticated, loading, router]);

  const updateField = (field: keyof LoginFormState, value: string) => {
    setFormState((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    try {
      setIsSubmitting(true);
      await login(formState.email, formState.password);
      router.replace("/admin/dashboard");
    } catch (nextError) {
      const message = nextError instanceof Error ? nextError.message : "Unable to sign in.";
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading && !isAuthenticated) {
    return <AuthLoadingSpinner label="Preparing admin login..." />;
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_15%_20%,rgba(255,107,0,0.2),transparent_35%),radial-gradient(circle_at_85%_80%,rgba(229,57,53,0.18),transparent_40%),#0a0a0a] px-4 py-10 text-white">
      <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(300deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:42px_42px] opacity-30" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/10 bg-[#121212]/95 p-7 shadow-[0_24px_70px_rgba(0,0,0,0.45)] sm:p-9">
        <div className="mb-7 text-center">
          <p className="text-xs uppercase tracking-[0.22em] text-white/55">ChaapWale</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Admin Login</h1>
          <p className="mt-2 text-sm text-white/65">Sign in to access the protected admin area.</p>
        </div>

        {!isConfigured ? (
          <div className="rounded-xl border border-red-500/45 bg-red-500/12 px-4 py-3 text-sm text-red-100">
            Firebase Authentication is not configured. Add the required NEXT_PUBLIC_FIREBASE_* environment variables.
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="block space-y-2">
              <span className="text-sm font-medium text-white/85">Email</span>
              <input
                type="email"
                autoComplete="email"
                required
                value={formState.email}
                onChange={(event) => updateField("email", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
                placeholder="admin@chaapwale.in"
              />
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-white/85">Password</span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={formState.password}
                onChange={(event) => updateField("password", event.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
                placeholder="Enter your password"
              />
            </label>

            {submitError || error ? (
              <div className="rounded-xl border border-red-500/45 bg-red-500/12 px-4 py-3 text-sm text-red-100">{submitError ?? error}</div>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
