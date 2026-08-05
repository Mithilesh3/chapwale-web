"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../../components/layout/navbar";
import Footer from "../../components/layout/footer";
import { NAVBAR_TOTAL_OFFSET_PX } from "../../components/layout/navbar-constants";
import { useCustomerAuth } from "../../hooks/use-customer-auth";
import { useProfile } from "../../hooks/useProfile";
import ProfileAvatar from "../../components/profile/ProfileAvatar";
import ProfileCard from "../../components/profile/ProfileCard";
import ProfileForm from "../../components/profile/ProfileForm";
import ProfileMenu from "../../components/profile/ProfileMenu";
import ProfileSkeleton from "../../components/profile/ProfileSkeleton";

export default function CustomerProfilePage() {
  const router = useRouter();
  const { logout, openAuthDrawer } = useCustomerAuth();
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
  } = useProfile();
  const hasTriggeredLoginRedirect = useRef(false);

  useEffect(() => {
    if (loading || isAuthenticated || hasTriggeredLoginRedirect.current) {
      return;
    }

    hasTriggeredLoginRedirect.current = true;
    openAuthDrawer({ preferredMethod: "phone", postLoginRedirect: "/profile" });
    router.replace("/");
  }, [isAuthenticated, loading, openAuthDrawer, router]);

  const doLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <>
      <Navbar />
      <section className="relative min-h-[70vh] bg-[#090909] px-4 pb-16 sm:px-6 lg:px-8" style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX}px` }}>
        <div className="mx-auto w-full max-w-3xl py-10">
          <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-8">
            <h1 className="text-3xl font-bold text-white">My Profile</h1>
            <p className="mt-2 text-sm text-white/70">Manage your personal account details.</p>

            <div className="mt-6">
              {loading || !isAuthenticated || !profile ? (
                <>
                  <p className="mb-4 text-sm text-white/70" aria-live="polite">Checking authentication and loading your profile...</p>
                  <ProfileSkeleton />
                </>
              ) : (
                <div className="space-y-4">
                  <ProfileMenu />
                  <ProfileAvatar
                    fullName={formValues.fullName}
                    photoURL={photoURL}
                    uploadProgress={uploadProgress}
                    disabled={saving}
                    onUpload={uploadImage}
                  />
                  <ProfileForm
                    values={formValues}
                    phone={profile.phone}
                    saving={saving}
                    uploadProgress={uploadProgress}
                    statusMessage={statusMessage}
                    statusKind={statusKind}
                    onFieldChange={updateField}
                    onSave={saveProfile}
                  />
                  <ProfileCard profile={profile} />
                  <button
                    type="button"
                    onClick={() => void doLogout()}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </article>
        </div>
      </section>
      <Footer />
    </>
  );
}
