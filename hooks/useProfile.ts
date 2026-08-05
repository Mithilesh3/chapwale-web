"use client";

import { useCallback, useMemo, useState } from "react";
import { useCustomerAuth } from "./use-customer-auth";
import { getProfileErrorMessage, saveCustomerProfile, uploadCustomerProfileImage } from "../lib/profile";
import { type ProfileFormValues, type ProfileViewModel } from "../types/profile";

type UseProfileResult = {
  profile: ProfileViewModel | null;
  photoURL: string;
  formValues: ProfileFormValues;
  loading: boolean;
  isAuthenticated: boolean;
  saving: boolean;
  uploadProgress: number;
  statusMessage: string | null;
  statusKind: "success" | "error" | null;
  updateField: (field: keyof ProfileFormValues, value: string) => void;
  uploadImage: (file: File) => Promise<void>;
  saveProfile: () => Promise<void>;
  clearStatus: () => void;
};

const fullNameMinLength = 2;
const fullNameMaxLength = 60;
const allowedImageTypes = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const maxImageSizeBytes = 5 * 1024 * 1024;

function normalizePhone(phone: string): string {
  return phone.replace(/^\+91/, "");
}

function isValidEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function useProfile(): UseProfileResult {
  const { user, profile: customerProfile, loading, isAuthenticated, refreshProfile } = useCustomerAuth();
  const [formDraft, setFormDraft] = useState<ProfileFormValues | null>(null);
  const [photoDraft, setPhotoDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<"success" | "error" | null>(null);

  const sourceValues = useMemo<ProfileFormValues>(
    () => ({
      fullName: customerProfile?.fullName ?? "",
      email: customerProfile?.email ?? user?.email ?? "",
    }),
    [customerProfile?.email, customerProfile?.fullName, user?.email]
  );

  const formValues = formDraft ?? sourceValues;
  const photoURL = photoDraft ?? customerProfile?.photoURL ?? "";

  const profile = useMemo<ProfileViewModel | null>(() => {
    if (!user || !customerProfile) {
      return null;
    }

    return {
      uid: user.uid,
      fullName: customerProfile.fullName,
      phone: normalizePhone(customerProfile.phone || user.phoneNumber || ""),
      email: customerProfile.email || user.email || "",
      photoURL: customerProfile.photoURL,
      authMethod: customerProfile.authMethod,
      createdAt: customerProfile.createdAt,
      lastLogin: customerProfile.lastLogin,
      updatedAt: customerProfile.updatedAt,
    };
  }, [customerProfile, user]);

  const clearStatus = useCallback(() => {
    setStatusMessage(null);
    setStatusKind(null);
  }, []);

  const updateField = useCallback((field: keyof ProfileFormValues, value: string) => {
    setFormDraft((previous) => {
      const base = previous ?? sourceValues;
      return { ...base, [field]: value };
    });
  }, [sourceValues]);

  const uploadImage = useCallback(
    async (file: File) => {
      if (!user || saving) {
        return;
      }

      if (!allowedImageTypes.has(file.type)) {
        setStatusKind("error");
        setStatusMessage("Please upload a JPG, PNG, or WEBP image.");
        return;
      }

      if (file.size > maxImageSizeBytes) {
        setStatusKind("error");
        setStatusMessage("Image size must be less than 5MB.");
        return;
      }

      try {
        clearStatus();
        setUploadProgress(1);
        const uploadedUrl = await uploadCustomerProfileImage(user.uid, file, setUploadProgress);
        setPhotoDraft(uploadedUrl);
        setStatusKind("success");
        setStatusMessage("Profile image uploaded. Save changes to apply.");
      } catch (error) {
        setStatusKind("error");
        setStatusMessage(getProfileErrorMessage(error));
      } finally {
        setUploadProgress(0);
      }
    },
    [clearStatus, saving, user]
  );

  const saveProfile = useCallback(async () => {
    if (!user || saving) {
      return;
    }

    const fullName = formValues.fullName.trim();
    const email = formValues.email.trim();

    if (fullName.length < fullNameMinLength || fullName.length > fullNameMaxLength) {
      setStatusKind("error");
      setStatusMessage("Full name must be between 2 and 60 characters.");
      return;
    }

    if (!isValidEmail(email)) {
      setStatusKind("error");
      setStatusMessage("Please enter a valid email address.");
      return;
    }

    try {
      clearStatus();
      setSaving(true);
      await saveCustomerProfile({ uid: user.uid, fullName, email, photoURL });
      await refreshProfile();
      setFormDraft(null);
      setPhotoDraft(null);
      setStatusKind("success");
      setStatusMessage("Profile updated successfully.");
    } catch (error) {
      setStatusKind("error");
      setStatusMessage(getProfileErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }, [clearStatus, formValues.email, formValues.fullName, photoURL, refreshProfile, saving, user]);

  return {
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
  };
}
