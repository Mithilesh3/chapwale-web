"use client";

import { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Camera,
  LogOut,
  Trash2,
} from "lucide-react";
import Navbar from "../../components/layout/navbar";
import Footer from "../../components/layout/footer";
import { NAVBAR_TOTAL_OFFSET_PX } from "../../components/layout/navbar-constants";
import NotificationToast from "../../components/notifications/NotificationToast";
import { useCustomerAuth } from "../../hooks/use-customer-auth";
import { useProfile } from "../../hooks/useProfile";
import ProfileAvatar from "../../components/profile/ProfileAvatar";
import ProfileForm from "../../components/profile/ProfileForm";
import ProfileMenu from "../../components/profile/ProfileMenu";
import ProfileSkeleton from "../../components/profile/ProfileSkeleton";

function normalizeIndianPhone(value: string): string {
  const digits = value.replace(/\D/g, "");

  if (digits.startsWith("91") && digits.length === 12) {
    return digits.slice(2);
  }

  return digits;
}

function getMembershipLevel(points: number): string {
  if (points >= 1000) {
    return "Gold";
  }

  if (points >= 400) {
    return "Silver";
  }

  return "Bronze";
}

export default function CustomerProfilePage() {
  const router = useRouter();
  const { user, profile: authProfile, logout, openAuthDrawer } = useCustomerAuth();
  const {
    profile,
    photoURL,
    formValues,
    loading,
    isAuthenticated,
    saving,
    uploadProgress,
    statusMessage,
    statusKind,
    updateField,
    uploadImage,
    saveProfile,
    clearStatus,
  } = useProfile();
  const hasTriggeredLoginRedirect = useRef(false);
  const profileFormAnchorRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rewardsPoints = useMemo(() => {
    const spent = Number(authProfile?.totalSpent ?? 0);
    return Math.max(0, Math.floor(spent / 10));
  }, [authProfile?.totalSpent]);
  const membershipLevel = useMemo(() => getMembershipLevel(rewardsPoints), [rewardsPoints]);

  useEffect(() => {
    if (loading || isAuthenticated || hasTriggeredLoginRedirect.current) {
      return;
    }

    hasTriggeredLoginRedirect.current = true;
    openAuthDrawer({ preferredMethod: "phone", postLoginRedirect: "/profile" });
    router.replace("/");
  }, [isAuthenticated, loading, openAuthDrawer, router]);

  useEffect(() => {
    if (statusKind !== "success" || statusMessage !== "Profile updated successfully.") {
      return;
    }

    const timeout = window.setTimeout(() => {
      clearStatus();
    }, 2200);

    return () => window.clearTimeout(timeout);
  }, [clearStatus, statusKind, statusMessage]);

  const doLogout = async () => {
    await logout();
    router.push("/");
  };

  const resolvedPhone = useMemo(
    () => normalizeIndianPhone(profile?.phone ?? user?.phoneNumber ?? "") || "Not provided",
    [profile?.phone, user?.phoneNumber]
  );
  const resolvedEmail = useMemo(() => {
    const candidate = formValues.email.trim();
    return candidate.length > 0 ? candidate : "Not provided";
  }, [formValues.email]);

  const scrollToProfileForm = () => {
    profileFormAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <Navbar />
      <section
        className="relative min-h-[70vh] overflow-x-hidden bg-[#090909] px-4 pb-12 sm:px-6 lg:px-8"
        style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX}px` }}
      >
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute right-[-12%] top-[-10%] h-[420px] w-[420px] rounded-full bg-[#FF6B00] opacity-[0.07] blur-[140px]" />
          <div className="absolute bottom-[-18%] left-[-8%] h-[380px] w-[380px] rounded-full bg-[#FF8A3D] opacity-[0.06] blur-[150px]" />
        </div>

        <div className="relative mx-auto w-full max-w-[1200px] py-6 sm:py-8">
          <article className="rounded-3xl border border-[rgba(255,255,255,0.08)] bg-[#171717] p-5 shadow-[0_16px_34px_rgba(0,0,0,0.30)] sm:p-7 lg:p-8">
            <div className="mb-5 flex flex-col gap-3 sm:mb-6 md:flex-row md:items-start md:justify-between">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">My Profile</h1>
                <p className="mt-1.5 text-sm text-white/70">Manage your account details and rewards in one place.</p>
              </div>
              <p className="text-xs font-medium text-white/55 md:pt-1">
                <Link href="/" className="text-white/70 transition hover:text-white">Home</Link>
                <span className="mx-2 text-white/35">&gt;</span>
                <span className="text-white">Profile</span>
              </p>
            </div>

            <div className="mt-2">
              {loading || !isAuthenticated || !profile ? (
                <>
                  <p className="mb-4 text-sm text-white/70" aria-live="polite">Checking authentication and loading your profile...</p>
                  <ProfileSkeleton />
                </>
              ) : (
                <div className="space-y-6">
                  <ProfileMenu />

                  <ProfileAvatar
                    fullName={formValues.fullName}
                    email={resolvedEmail}
                    phone={resolvedPhone}
                    photoURL={photoURL}
                    onEditProfile={scrollToProfileForm}
                  />

                  <section ref={profileFormAnchorRef} className="grid grid-cols-1 gap-6" aria-label="Personal information">
                    <div id="profile-information-form">
                      <ProfileForm
                        values={formValues}
                        phone={resolvedPhone}
                        saving={saving}
                        uploadProgress={uploadProgress}
                        statusMessage={statusMessage}
                        statusKind={statusKind}
                        onFieldChange={updateField}
                        onSave={saveProfile}
                      />
                    </div>
                  </section>

                  <section id="rewards" aria-label="Rewards" className="rounded-3xl border border-white/10 bg-[#171717] p-5 shadow-[0_14px_30px_rgba(0,0,0,0.30)] sm:p-6">
                    <h2 className="text-base font-semibold text-white">Rewards</h2>
                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
                        <p className="text-xs uppercase tracking-[0.12em] text-white/55">Current Points</p>
                        <p className="mt-1.5 text-2xl font-semibold text-white">{rewardsPoints}</p>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
                        <p className="text-xs uppercase tracking-[0.12em] text-white/55">Membership Level</p>
                        <p className="mt-1.5 text-2xl font-semibold text-white">{membershipLevel}</p>
                      </div>
                    </div>
                    <p className="mt-3 text-sm text-white/70">Earn more points with every order.</p>
                  </section>

                  <section aria-label="Bottom actions" className="rounded-3xl border border-white/10 bg-[#171717] p-5 shadow-[0_14px_30px_rgba(0,0,0,0.30)] sm:p-6">
                    <h2 className="text-base font-semibold text-white">Account Actions</h2>

                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={saving || uploadProgress > 0}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-blue-300/35 bg-blue-500/12 px-4 text-sm font-semibold text-blue-100 transition duration-300 hover:border-blue-200 disabled:opacity-60"
                      >
                        <Camera className="h-4 w-4" aria-hidden="true" />
                        {uploadProgress > 0 ? "Uploading..." : "Change Profile Photo"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          void doLogout();
                        }}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-amber-300/35 bg-amber-500/12 px-4 text-sm font-semibold text-amber-100 transition duration-300 hover:border-amber-200"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Logout
                      </button>

                      <a
                        href="mailto:chaapwale.comjaunpur@gmail.com?subject=Delete%20Account%20Request"
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-rose-300/35 bg-rose-400/10 px-4 text-sm font-semibold text-rose-100 transition duration-300 hover:border-rose-200"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Delete Account
                      </a>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) {
                          return;
                        }

                        void uploadImage(file);
                        event.currentTarget.value = "";
                      }}
                      disabled={saving || uploadProgress > 0}
                      className="sr-only"
                      aria-label="Upload profile photo"
                    />

                    {uploadProgress > 0 ? (
                      <div className="mt-4" aria-live="polite">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#FF6B00] to-[#E53935] transition-[width] duration-300"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-white/70">Uploading image: {uploadProgress}%</p>
                      </div>
                    ) : null}

                    {statusKind === "error" && statusMessage ? (
                      <p className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-100">{statusMessage}</p>
                    ) : null}
                  </section>
                </div>
              )}
            </div>
          </article>
        </div>
      </section>

      {statusKind === "success" && statusMessage === "Profile updated successfully." ? (
        <NotificationToast message="Profile updated successfully" onClose={clearStatus} />
      ) : null}
      <Footer />
    </>
  );
}
