"use client";

import Image from "next/image";
import { BadgeCheck, PencilLine } from "lucide-react";

type ProfileAvatarProps = {
  fullName: string;
  email: string;
  phone: string;
  photoURL: string;
  onEditProfile?: () => void;
};

function getInitials(fullName: string): string {
  const tokens = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (tokens.length === 0) {
    return "CU";
  }

  return tokens.map((token) => token[0]?.toUpperCase() ?? "").join("") || "CU";
}

export default function ProfileAvatar({
  fullName,
  email,
  phone,
  photoURL,
  onEditProfile,
}: ProfileAvatarProps) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#171717] p-6 shadow-[0_16px_36px_rgba(0,0,0,0.34)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_46px_rgba(0,0,0,0.38)] sm:p-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(255,107,0,0.10),transparent_45%)]" />

      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-white/20 bg-[#1B1B1B] shadow-[0_10px_24px_rgba(0,0,0,0.35)] sm:h-28 sm:w-28">
          {photoURL ? (
            <Image src={photoURL} alt="Customer profile" fill className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-[#FFB07A]">{getInitials(fullName)}</div>
          )}
        </div>

          <div className="min-w-0 space-y-2.5">
            <p className="truncate text-2xl font-semibold tracking-tight text-white">{fullName || "Customer"}</p>
            <p className="truncate text-sm text-white/75">{phone || "Not provided"}</p>
            <p className="truncate text-sm text-white/70">{email || "Not provided"}</p>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/35 bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-100">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Verified Customer
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          {onEditProfile ? (
            <button
              type="button"
              onClick={onEditProfile}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white shadow-[0_12px_26px_rgba(255,107,0,0.30)] transition duration-300 hover:-translate-y-0.5 hover:scale-[1.02] hover:shadow-[0_16px_32px_rgba(255,107,0,0.36)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB07A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#171717]"
            >
              <PencilLine className="h-4 w-4" aria-hidden="true" />
              Edit Profile
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
