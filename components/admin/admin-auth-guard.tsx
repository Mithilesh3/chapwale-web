"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "../../hooks/use-admin-auth";
import AuthLoadingSpinner from "./auth-loading-spinner";

type AdminAuthGuardProps = {
  children: React.ReactNode;
};

export default function AdminAuthGuard({ children }: AdminAuthGuardProps) {
  const router = useRouter();
  const { loading, isAuthenticated, isConfigured } = useAdminAuth();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace("/admin/login");
    }
  }, [isAuthenticated, loading, router]);

  if (!isConfigured) {
    return <AuthLoadingSpinner label="Firebase Authentication is not configured." />;
  }

  if (loading) {
    return <AuthLoadingSpinner />;
  }

  if (!isAuthenticated) {
    return <AuthLoadingSpinner label="Redirecting to admin login..." />;
  }

  return <>{children}</>;
}
