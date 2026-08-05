"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  updateProfile,
  type ConfirmationResult,
  type User,
} from "firebase/auth";
import { getCustomerAuthInstance } from "../../lib/customer-auth";
import { getFirebaseAuthErrorMessage } from "../../lib/auth-errors";
import { findCustomerProfileByPhone, getCustomerProfile } from "../../lib/customer-profile";
import { type CustomerProfile } from "../../types/customer";

type DrawerStep = "phone" | "otp" | "profile";

type ProfileFormState = {
  fullName: string;
  email: string;
  phone: string;
};

type CustomerAuthDrawerProps = {
  open: boolean;
  preferredMethod: "phone";
  currentUser: User | null;
  existingProfile: CustomerProfile | null;
  onClose: () => void;
  onAuthenticated: (payload: {
    uid: string;
    fullName: string;
    phone: string;
    email: string;
    authMethod: "phone" | "email";
  }) => Promise<void>;
};

const indianMobileRegex = /^[6-9]\d{9}$/;

function normalizeIndianPhone(value: string): string {
  const digits = value.replace(/\D/g, "");

  if (digits.startsWith("91") && digits.length === 12) {
    return digits.slice(2);
  }

  return digits;
}

function deriveInitialStep(props: {
  preferredMethod: "phone";
  currentUser: User | null;
  existingProfile: CustomerProfile | null;
}): DrawerStep {
  if (props.currentUser && !props.existingProfile?.isProfileComplete) {
    return "profile";
  }

  return "phone";
}

export default function CustomerAuthDrawer({
  open,
  preferredMethod,
  currentUser,
  existingProfile,
  onClose,
  onAuthenticated,
}: CustomerAuthDrawerProps) {
  const [step, setStep] = useState<DrawerStep>(
    deriveInitialStep({ preferredMethod, currentUser, existingProfile })
  );
  const [phoneNumber, setPhoneNumber] = useState(existingProfile?.phone ?? "");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [resendSeconds, setResendSeconds] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [profileForm, setProfileForm] = useState<ProfileFormState>({
    fullName: existingProfile?.fullName ?? currentUser?.displayName ?? "",
    email: existingProfile?.email ?? currentUser?.email ?? "",
    phone: existingProfile?.phone ?? normalizeIndianPhone(currentUser?.phoneNumber ?? ""),
  });

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const clearRecaptchaVerifier = useCallback(() => {
    if (!recaptchaVerifierRef.current) {
      return;
    }

    recaptchaVerifierRef.current.clear();
    recaptchaVerifierRef.current = null;
  }, []);

  useEffect(() => {
    if (open) {
      return;
    }

    clearRecaptchaVerifier();
  }, [clearRecaptchaVerifier, open]);

  useEffect(() => {
    return () => {
      clearRecaptchaVerifier();
    };
  }, [clearRecaptchaVerifier]);

  const lastAutoSubmittedCodeRef = useRef<string>("");
  const matchedCustomerByPhoneRef = useRef<CustomerProfile | null>(null);

  useEffect(() => {
    if (!open || step !== "otp" || resendSeconds <= 0) {
      return;
    }

    const interval = window.setInterval(() => {
      setResendSeconds((previous) => (previous > 0 ? previous - 1 : 0));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [open, resendSeconds, step]);

  const isOtpFilled = useMemo(() => otpDigits.every((digit) => digit.length === 1), [otpDigits]);

  useEffect(() => {
    if (step !== "otp") {
      return;
    }

    otpInputRefs.current[0]?.focus();
  }, [step]);

  const closeDrawer = () => {
    clearRecaptchaVerifier();
    setError(null);
    setInfoMessage(null);
    onClose();
  };

  const switchToStep = (nextStep: DrawerStep) => {
    setStep(nextStep);
    setError(null);
    setInfoMessage(null);
  };

  const ensureRecaptchaVerifier = async () => {
    if (recaptchaVerifierRef.current) {
      return recaptchaVerifierRef.current;
    }

    const auth = getCustomerAuthInstance();
    auth.tenantId = null;
    const container = recaptchaContainerRef.current;

    if (!container) {
      throw new Error("Unable to initialize OTP verification.");
    }

    recaptchaVerifierRef.current = new RecaptchaVerifier(auth, container, {
      size: "invisible",
    });

    await recaptchaVerifierRef.current.render();

    return recaptchaVerifierRef.current;
  };

  const requestOtp = async () => {
    const normalizedPhone = normalizeIndianPhone(phoneNumber);

    if (!indianMobileRegex.test(normalizedPhone)) {
      setError("Please enter a valid Indian mobile number.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setInfoMessage(null);

      matchedCustomerByPhoneRef.current = await findCustomerProfileByPhone(normalizedPhone);

      const auth = getCustomerAuthInstance();
      const verifier = await ensureRecaptchaVerifier();
      const result = await signInWithPhoneNumber(auth, `+91${normalizedPhone}`, verifier);

      setPhoneNumber(normalizedPhone);
      setConfirmationResult(result);
      setOtpDigits(["", "", "", "", "", ""]);
      lastAutoSubmittedCodeRef.current = "";
      setResendSeconds(30);
      setStep("otp");
      setInfoMessage("OTP sent to your phone.");
    } catch (nextError) {
      setError(getFirebaseAuthErrorMessage(nextError));
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = useCallback(async () => {
    const code = otpDigits.join("");

    if (code.length !== 6 || !confirmationResult) {
      setError("Please enter the 6 digit OTP.");
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const credential = await confirmationResult.confirm(code);
      const authUser = credential.user;
      const customerProfile = await getCustomerProfile(authUser.uid);

      if (customerProfile?.isProfileComplete) {
        await onAuthenticated({
          uid: authUser.uid,
          fullName: customerProfile.fullName,
          phone: customerProfile.phone,
          email: customerProfile.email,
          authMethod: "phone",
        });
        return;
      }

      const profileFromPhone =
        matchedCustomerByPhoneRef.current ??
        (await findCustomerProfileByPhone(
          normalizeIndianPhone(authUser.phoneNumber || customerProfile?.phone || phoneNumber)
        ));

      setProfileForm({
        fullName:
          customerProfile?.fullName || profileFromPhone?.fullName || authUser.displayName || "",
        email: customerProfile?.email || profileFromPhone?.email || authUser.email || "",
        phone: normalizeIndianPhone(authUser.phoneNumber || customerProfile?.phone || phoneNumber),
      });
      setStep("profile");
    } catch (nextError) {
      setError(getFirebaseAuthErrorMessage(nextError));
      lastAutoSubmittedCodeRef.current = "";
    } finally {
      setLoading(false);
    }
  }, [confirmationResult, onAuthenticated, otpDigits, phoneNumber]);

  useEffect(() => {
    if (step !== "otp" || !isOtpFilled || loading || !confirmationResult) {
      return;
    }

    const code = otpDigits.join("");
    if (code.length !== 6 || lastAutoSubmittedCodeRef.current === code) {
      return;
    }

    lastAutoSubmittedCodeRef.current = code;
    void verifyOtp();
  }, [confirmationResult, isOtpFilled, loading, otpDigits, step, verifyOtp]);

  const resendOtp = async () => {
    if (resendSeconds > 0) {
      return;
    }

    await requestOtp();
  };

  const handleOtpDigitChange = (index: number, value: string) => {
    const cleanValue = value.replace(/\D/g, "").slice(0, 1);

    setOtpDigits((previous) => {
      const next = [...previous];
      next[index] = cleanValue;
      return next;
    });

    if (cleanValue && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);

    if (!pasted) {
      return;
    }

    const nextDigits = ["", "", "", "", "", ""];
    pasted.split("").forEach((digit, index) => {
      nextDigits[index] = digit;
    });

    setOtpDigits(nextDigits);

    const nextFocus = Math.min(pasted.length, 5);
    otpInputRefs.current[nextFocus]?.focus();
  };

  const submitProfile = async () => {
    const auth = getCustomerAuthInstance();
    const authUser = auth.currentUser;

    if (!authUser) {
      setError("Session expired. Please login again.");
      setStep("phone");
      return;
    }

    if (!profileForm.fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    try {
      setLoading(true);
      setError(null);

      await updateProfile(authUser, { displayName: profileForm.fullName.trim() });

      await onAuthenticated({
        uid: authUser.uid,
        fullName: profileForm.fullName.trim(),
        phone: normalizeIndianPhone(profileForm.phone),
        email: profileForm.email.trim(),
        authMethod: "phone",
      });
    } catch (nextError) {
      setError(getFirebaseAuthErrorMessage(nextError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[110]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            aria-label="Close authentication drawer"
            className="absolute inset-0 bg-black/72 backdrop-blur-sm"
            onClick={closeDrawer}
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Customer authentication"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 250, damping: 30 }}
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0f0f0f] shadow-[-20px_0_48px_rgba(0,0,0,0.52)]"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <p className="text-base font-semibold text-white">ChaapWale</p>
              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white transition hover:border-[#FF6B00]"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">
              {step === "phone" ? (
                <div>
                  <h2 className="text-2xl font-bold text-white">Welcome to ChaapWale</h2>
                  <p className="mt-2 text-sm text-white/70">Continue with your phone number</p>

                  <div className="mt-6 flex items-center gap-2 rounded-xl border border-white/15 bg-[#131313] px-3 py-2.5">
                    <span className="text-sm font-medium text-white/80">+91</span>
                    <input
                      value={phoneNumber}
                      onChange={(event) => setPhoneNumber(event.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="Phone Number"
                      inputMode="numeric"
                      className="h-8 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/35"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void requestOtp()}
                    className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? "Sending OTP..." : "Continue"}
                  </button>
                </div>
              ) : null}

              {step === "otp" ? (
                <div>
                  <h2 className="text-2xl font-bold text-white">Verify OTP</h2>
                  <p className="mt-2 text-sm text-white/70">Enter 6 digit code sent to +91 {phoneNumber}</p>

                  <div className="mt-6 grid grid-cols-6 gap-2">
                    {otpDigits.map((digit, index) => (
                      <input
                        key={`otp-${index}`}
                        ref={(node) => {
                          otpInputRefs.current[index] = node;
                        }}
                        value={digit}
                        onChange={(event) => handleOtpDigitChange(index, event.target.value)}
                        onKeyDown={(event) => handleOtpKeyDown(index, event)}
                        onPaste={handleOtpPaste}
                        inputMode="numeric"
                        maxLength={1}
                        className="h-12 rounded-xl border border-white/15 bg-[#131313] text-center text-lg font-semibold text-white outline-none transition focus:border-[#FF6B00]"
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={loading || !isOtpFilled}
                    onClick={() => void verifyOtp()}
                    className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? "Verifying..." : "Verify OTP"}
                  </button>

                  <div className="mt-3 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => switchToStep("phone")}
                      className="text-sm font-semibold text-[#FFB07A] transition hover:text-[#FF6B00]"
                    >
                      Change phone number
                    </button>
                    <button
                      type="button"
                      disabled={resendSeconds > 0 || loading}
                      onClick={() => void resendOtp()}
                      className="text-sm font-semibold text-[#FFB07A] transition hover:text-[#FF6B00] disabled:opacity-50"
                    >
                      {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : "Resend OTP"}
                    </button>
                  </div>
                </div>
              ) : null}

              {step === "profile" ? (
                <div>
                  <h2 className="text-2xl font-bold text-white">Complete Your Profile</h2>
                  <p className="mt-2 text-sm text-white/70">Set up your account to continue.</p>

                  <label className="mt-6 block space-y-2">
                    <span className="text-sm text-white/85">Full Name</span>
                    <input
                      value={profileForm.fullName}
                      onChange={(event) => setProfileForm((previous) => ({ ...previous, fullName: event.target.value }))}
                      placeholder="Enter your full name"
                      className="h-11 w-full rounded-xl border border-white/15 bg-[#131313] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
                    />
                  </label>

                  <label className="mt-3 block space-y-2">
                    <span className="text-sm text-white/85">Email (optional)</span>
                    <input
                      value={profileForm.email}
                      onChange={(event) => setProfileForm((previous) => ({ ...previous, email: event.target.value }))}
                      placeholder="Enter your email (optional)"
                      className="h-11 w-full rounded-xl border border-white/15 bg-[#131313] px-3.5 text-sm text-white outline-none transition focus:border-[#FF6B00]"
                    />
                  </label>

                  <label className="mt-3 block space-y-2">
                    <span className="text-sm text-white/85">Phone</span>
                    <input
                      value={profileForm.phone}
                      readOnly
                      className="h-11 w-full rounded-xl border border-white/15 bg-[#111111] px-3.5 text-sm text-white/70 outline-none"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void submitProfile()}
                    className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? "Saving..." : "Continue"}
                  </button>
                </div>
              ) : null}

              {error ? (
                <div className="mt-5 rounded-xl border border-red-500/45 bg-red-500/12 px-4 py-3 text-sm text-red-100">
                  {error}
                </div>
              ) : null}

              {infoMessage ? (
                <div className="mt-5 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-3 text-sm text-emerald-100">
                  {infoMessage}
                </div>
              ) : null}
            </div>

            <div ref={recaptchaContainerRef} className="h-0 w-0 overflow-hidden" aria-hidden="true" />
          </motion.aside>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
