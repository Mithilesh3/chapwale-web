"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "../../hooks/use-admin-auth";
import AuthLoadingSpinner from "./auth-loading-spinner";

type AdminAuthGuardProps = {
  children: React.ReactNode;
};

export default function AdminAuthGuard({ children }: AdminAuthGuardProps) {
  const router = useRouter();
  const { loading, isAuthenticated, isConfigured, sessionCheckFailed, error, retrySessionCheck } = useAdminAuth();

  useEffect(() => {
    // A failed check (network/timeout) shows Retry below instead of bouncing to the login page.
    if (!loading && !isAuthenticated && !sessionCheckFailed) {
      router.replace("/admin/login");
    }
  }, [isAuthenticated, loading, router, sessionCheckFailed]);

  if (!isConfigured) {
    return <AuthLoadingSpinner label="Firebase Authentication is not configured." />;
  }

  if (sessionCheckFailed) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-6 py-16">
        <div
          role="alert"
          className="flex max-w-sm flex-col items-center gap-4 rounded-2xl border border-amber-400/30 bg-[#121212] px-7 py-7 text-center shadow-[0_18px_50px_rgba(0,0,0,0.4)]"
        >
          <p className="text-base font-semibold text-white">Admin session not verified</p>
          <p className="text-sm text-white/70">{error}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={retrySessionCheck}
              className="inline-flex h-10 items-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white"
            >
              Retry
            </button>
            <Link
              href="/admin/login"
              className="inline-flex h-10 items-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white/85 hover:border-[#FF6B00]"
            >
              Go to login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !isAuthenticated) {
    return <AuthLoadingSpinner />;
  }

  return <>{children}</>;
}
