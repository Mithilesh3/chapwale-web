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
import { getCustomerProfile } from "../../lib/customer-profile";
import { isValidIndianMobile, sanitizeIndianMobileInput } from "../../lib/phone";
import { type CustomerProfile } from "../../types/customer";

type DrawerStep = "phone" | "otp" | "profile";

type ProfileFormState = {
  fullName: string;
  phone: string;
};

type ProfileFieldErrors = Partial<Record<keyof ProfileFormState, string>>;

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
    /** Not collected by this drawer; an existing stored email is left unchanged. */
    email?: string;
    authMethod: "phone" | "email";
  }) => Promise<void>;
};
const isPhoneAuthDebugEnabled = process.env.NEXT_PUBLIC_AUTH_DEBUG === "1";

function getFirebaseErrorCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error) {
    return String((error as { code: unknown }).code);
  }

  return null;
}

function debugPhoneAuth(event: string, details?: Record<string, unknown>) {
  if (!isPhoneAuthDebugEnabled) {
    return;
  }

  console.info("[auth:phone]", {
    event,
    ...details,
  });
}

function extractFirebaseErrorDetails(error: unknown): {
  code: string | null;
  message: string | null;
  customData: unknown;
  stack: string | null;
} {
  if (typeof error !== "object" || error === null) {
    return {
      code: null,
      message: null,
      customData: null,
      stack: null,
    };
  }

  const nextError = error as {
    code?: unknown;
    message?: unknown;
    customData?: unknown;
    stack?: unknown;
  };

  return {
    code: typeof nextError.code === "string" ? nextError.code : null,
    message: typeof nextError.message === "string" ? nextError.message : null,
    customData: "customData" in nextError ? nextError.customData : null,
    stack: typeof nextError.stack === "string" ? nextError.stack : null,
  };
}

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
    phone: sanitizeIndianMobileInput(existingProfile?.phone || currentUser?.phoneNumber || ""),
  });
  const [profileErrors, setProfileErrors] = useState<ProfileFieldErrors>({});

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaWidgetIdRef = useRef<number | null>(null);
  const recaptchaRenderPromiseRef = useRef<Promise<number> | null>(null);
  const otpRequestInFlightRef = useRef(false);
  const otpVerifyInFlightRef = useRef(false);
  const clearRecaptchaVerifier = useCallback(() => {
    const container = recaptchaContainerRef.current;
    const verifier = recaptchaVerifierRef.current;

    // Detach the ref first so a failing clear() can never leave a destroyed verifier behind.
    recaptchaVerifierRef.current = null;
    recaptchaWidgetIdRef.current = null;
    recaptchaRenderPromiseRef.current = null;

    if (verifier) {
      debugPhoneAuth("recaptcha.clear");
      try {
        verifier.clear();
      } catch (clearError) {
        // clear() throws if the verifier was already destroyed; it is safe to ignore here.
        debugPhoneAuth("recaptcha.clear.ignored", {
          code: getFirebaseErrorCode(clearError),
        });
      }
    }

    // Firebase's invisible verifier renders straight into the element it is given and its
    // clear() does not unregister that element from grecaptcha. Each verifier therefore gets
    // its own throwaway child element (see ensureRecaptchaVerifier); dropping it here
    // guarantees the next verifier never renders into an element grecaptcha already used.
    if (container) {
      container.replaceChildren();
    }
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
    setConfirmationResult(null);
    setOtpDigits(["", "", "", "", "", ""]);
    otpRequestInFlightRef.current = false;
    otpVerifyInFlightRef.current = false;
    setError(null);
    setInfoMessage(null);
    onClose();
  };

  const switchToStep = (nextStep: DrawerStep) => {
    if (nextStep === "phone") {
      setConfirmationResult(null);
      setOtpDigits(["", "", "", "", "", ""]);
      lastAutoSubmittedCodeRef.current = "";
      otpVerifyInFlightRef.current = false;
    }

    setStep(nextStep);
    setError(null);
    setInfoMessage(null);
  };

  const ensureRecaptchaVerifier = async () => {
    const container = recaptchaContainerRef.current;

    if (!container || !container.isConnected) {
      throw new Error("Unable to initialize OTP verification.");
    }

    if (recaptchaVerifierRef.current) {
      if (recaptchaWidgetIdRef.current !== null) {
        debugPhoneAuth("recaptcha.reuse");
        return recaptchaVerifierRef.current;
      }

      if (recaptchaRenderPromiseRef.current) {
        await recaptchaRenderPromiseRef.current;
        debugPhoneAuth("recaptcha.reuse.afterRender");
        return recaptchaVerifierRef.current;
      }

      recaptchaRenderPromiseRef.current = recaptchaVerifierRef.current
        .render()
        .then((widgetId) => {
          recaptchaWidgetIdRef.current = widgetId;
          debugPhoneAuth("recaptcha.render.success", {
            widgetId,
          });
          return widgetId;
        })
        .catch((renderError) => {
          clearRecaptchaVerifier();
          throw renderError;
        })
        .finally(() => {
          recaptchaRenderPromiseRef.current = null;
        });

      await recaptchaRenderPromiseRef.current;
      return recaptchaVerifierRef.current;
    }

    const auth = getCustomerAuthInstance();
    auth.tenantId = null;

    // Render every verifier into a brand-new element. grecaptcha refuses to render twice into
    // the same element ("reCAPTCHA has already been rendered in this element"), and the
    // container itself stays mounted for the whole drawer session.
    const recaptchaHost = document.createElement("div");
    container.replaceChildren(recaptchaHost);

    debugPhoneAuth("recaptcha.create.start");
    const verifier = new RecaptchaVerifier(auth, recaptchaHost, {
      size: "invisible",
    });
    recaptchaVerifierRef.current = verifier;

    recaptchaRenderPromiseRef.current = verifier
      .render()
      .then((widgetId) => {
        recaptchaWidgetIdRef.current = widgetId;
        debugPhoneAuth("recaptcha.create.success", {
          widgetId,
        });
        return widgetId;
      })
      .catch((renderError) => {
        clearRecaptchaVerifier();
        throw renderError;
      })
      .finally(() => {
        recaptchaRenderPromiseRef.current = null;
      });

    await recaptchaRenderPromiseRef.current;

    return verifier;
  };

  const requestOtp = async (options?: { forceFreshRecaptcha?: boolean }) => {
    if (otpRequestInFlightRef.current || loading) {
      debugPhoneAuth("otp.send.skip.inflight");
      return;
    }

    const normalizedPhone = normalizeIndianPhone(phoneNumber);

    if (!isValidIndianMobile(normalizedPhone)) {
      setError("Please enter a valid Indian mobile number.");
      return;
    }

    const mustUseFreshRecaptcha = options?.forceFreshRecaptcha ?? true;
    if (mustUseFreshRecaptcha) {
      clearRecaptchaVerifier();
    }

    otpRequestInFlightRef.current = true;

    try {
      setLoading(true);
      setError(null);
      setInfoMessage(null);
      debugPhoneAuth("otp.send.start", {
        step,
        hasExistingVerifier: Boolean(recaptchaVerifierRef.current),
        forceFreshRecaptcha: Boolean(options?.forceFreshRecaptcha),
      });

      const auth = getCustomerAuthInstance();
      debugPhoneAuth("auth.instance", {
        appName: auth.app.name,
      });
      const verifier = await ensureRecaptchaVerifier();
      debugPhoneAuth("otp.send.signInWithPhoneNumber.call", {
        verifierReady: Boolean(verifier),
        verifierType: verifier.constructor.name,
      });

      let result: ConfirmationResult;
      try {
        result = await signInWithPhoneNumber(auth, `+91${normalizedPhone}`, verifier);
      } catch (signInError) {
        const details = extractFirebaseErrorDetails(signInError);
        console.error("[auth:phone] signInWithPhoneNumber threw", {
          code: details.code,
          message: details.message,
          customData: details.customData,
          stack: details.stack,
          throwSite: "components/auth/customer-auth-drawer.tsx::requestOtp::signInWithPhoneNumber",
        });

        throw signInError;
      }

      setPhoneNumber(normalizedPhone);
      setConfirmationResult(result);
      setOtpDigits(["", "", "", "", "", ""]);
      lastAutoSubmittedCodeRef.current = "";
      setResendSeconds(30);
      setStep("otp");
      setInfoMessage("OTP sent to your phone.");
      debugPhoneAuth("otp.send.success", {
        confirmationReady: true,
      });
    } catch (nextError) {
      const errorCode = getFirebaseErrorCode(nextError);
      const details = extractFirebaseErrorDetails(nextError);
      debugPhoneAuth("otp.send.error", {
        code: errorCode,
      });

      console.error("[auth:phone] OTP send failed", {
        code: details.code,
        message: details.message,
        customData: details.customData,
        stack: details.stack,
      });

      clearRecaptchaVerifier();
      if (details.code || details.message) {
        console.error("========== FIREBASE PHONE AUTH ERROR ==========");
        console.error("Firebase Error Code:", details.code);
        console.error("Firebase Error Message:", details.message);
        console.error("Firebase Error Object:", nextError);
        console.error("Firebase Error Details:", details);
        console.error("==============================================");
        setError(`${details.code ?? "auth/unknown"}: ${details.message ?? "Unknown Firebase Auth error"}`);
      } else {
        setError(getFirebaseAuthErrorMessage(nextError));
      }
    } finally {
      otpRequestInFlightRef.current = false;
      setLoading(false);
    }
  };

  const verifyOtp = useCallback(async () => {
    if (otpVerifyInFlightRef.current || loading) {
      debugPhoneAuth("otp.verify.skip.inflight");
      return;
    }

    const code = otpDigits.join("");

    if (code.length !== 6 || !confirmationResult) {
      setError("Please enter the 6 digit OTP.");
      return;
    }

    otpVerifyInFlightRef.current = true;

    try {
      setLoading(true);
      setError(null);
      debugPhoneAuth("otp.verify.start", {
        confirmationReady: Boolean(confirmationResult),
      });

      const credential = await confirmationResult.confirm(code);
      const authUser = credential.user;
      const customerProfile = await getCustomerProfile(authUser.uid);
      debugPhoneAuth("otp.verify.success", {
        isProfileComplete: Boolean(customerProfile?.isProfileComplete),
      });

      if (customerProfile?.isProfileComplete) {
        const resolvedPhone = normalizeIndianPhone(
          authUser.phoneNumber || customerProfile.phone || phoneNumber
        );

        await onAuthenticated({
          uid: authUser.uid,
          fullName: customerProfile.fullName,
          phone: resolvedPhone,
          authMethod: "phone",
        });
        return;
      }

      setProfileForm({
        fullName: customerProfile?.fullName || authUser.displayName || "",
        phone: sanitizeIndianMobileInput(authUser.phoneNumber || customerProfile?.phone || phoneNumber),
      });
      setProfileErrors({});
      setStep("profile");
    } catch (nextError) {
      const errorCode = getFirebaseErrorCode(nextError);
      const details = extractFirebaseErrorDetails(nextError);
      debugPhoneAuth("otp.verify.error", {
        code: errorCode,
      });

      console.error("[auth:phone] OTP verify failed", {
        code: details.code,
        message: details.message,
        customData: details.customData,
        stack: details.stack,
        throwSite: "components/auth/customer-auth-drawer.tsx::verifyOtp::confirmationResult.confirm",
      });

      if (details.code || details.message) {
        setError(`${details.code ?? "auth/unknown"}: ${details.message ?? "Unknown Firebase Auth error"}`);
      } else {
        setError(getFirebaseAuthErrorMessage(nextError));
      }
      lastAutoSubmittedCodeRef.current = "";
    } finally {
      otpVerifyInFlightRef.current = false;
      setLoading(false);
    }
  }, [confirmationResult, loading, onAuthenticated, otpDigits, phoneNumber]);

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
    if (resendSeconds > 0 || otpRequestInFlightRef.current || loading) {
      return;
    }

    debugPhoneAuth("otp.resend.start");
    await requestOtp({ forceFreshRecaptcha: true });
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
    const fullName = profileForm.fullName.trim().replace(/\s+/g, " ");
    const phone = sanitizeIndianMobileInput(profileForm.phone);
    const nextErrors: ProfileFieldErrors = {};

    if (fullName.length < 2) {
      nextErrors.fullName = "Please enter your full name.";
    }

    if (!isValidIndianMobile(phone)) {
      nextErrors.phone = "Enter a valid 10-digit mobile number starting with 6, 7, 8 or 9.";
    }

    setProfileErrors(nextErrors);

    if (nextErrors.fullName || nextErrors.phone) {
      setError(null);
      return;
    }

    if (loading) {
      return;
    }

    const authUser = getCustomerAuthInstance().currentUser;

    if (!authUser) {
      setError("Session expired. Please login again.");
      setStep("phone");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      debugPhoneAuth("profile.submit.start");

      await updateProfile(authUser, { displayName: fullName });

      await onAuthenticated({
        uid: authUser.uid,
        fullName,
        phone,
        authMethod: "phone",
      });
      debugPhoneAuth("profile.submit.success");
    } catch (nextError) {
      const errorCode = getFirebaseErrorCode(nextError);
      debugPhoneAuth("profile.submit.error", {
        code: errorCode,
      });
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
                      type="tel"
                      value={phoneNumber}
                      onChange={(event) => setPhoneNumber(sanitizeIndianMobileInput(event.target.value))}
                      placeholder="Phone Number"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      aria-label="Phone number"
                      className="h-8 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/35"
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
                <form
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submitProfile();
                  }}
                >
                  <h2 className="text-2xl font-bold text-white">Complete Your Profile</h2>
                  <p className="mt-2 text-sm text-white/70">Just your name and mobile number to continue.</p>

                  <div className="mt-6 space-y-2">
                    <label htmlFor="profile-full-name" className="block text-sm text-white/85">
                      Full Name
                    </label>
                    <input
                      id="profile-full-name"
                      type="text"
                      value={profileForm.fullName}
                      onChange={(event) => {
                        const fullName = event.target.value.slice(0, 60);
                        setProfileForm((previous) => ({ ...previous, fullName }));
                        setProfileErrors((previous) => ({ ...previous, fullName: undefined }));
                      }}
                      placeholder="Enter your full name"
                      autoComplete="name"
                      enterKeyHint="next"
                      aria-invalid={Boolean(profileErrors.fullName)}
                      aria-describedby={profileErrors.fullName ? "profile-full-name-error" : undefined}
                      className={`h-12 w-full rounded-xl border bg-[#131313] px-3.5 text-base text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00] sm:text-sm ${
                        profileErrors.fullName ? "border-red-400/70" : "border-white/15"
                      }`}
                    />
                    {profileErrors.fullName ? (
                      <p id="profile-full-name-error" className="text-xs text-red-200">
                        {profileErrors.fullName}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-4 space-y-2">
                    <label htmlFor="profile-phone" className="block text-sm text-white/85">
                      Phone Number
                    </label>
                    <div
                      className={`flex h-12 items-center gap-2 rounded-xl border bg-[#131313] px-3.5 transition focus-within:border-[#FF6B00] ${
                        profileErrors.phone ? "border-red-400/70" : "border-white/15"
                      }`}
                    >
                      <span className="shrink-0 text-sm font-medium text-white/70">+91</span>
                      <input
                        id="profile-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        enterKeyHint="done"
                        value={profileForm.phone}
                        onChange={(event) => {
                          const phone = sanitizeIndianMobileInput(event.target.value);
                          setProfileForm((previous) => ({ ...previous, phone }));
                          setProfileErrors((previous) => ({ ...previous, phone: undefined }));
                        }}
                        placeholder="10-digit mobile number"
                        aria-invalid={Boolean(profileErrors.phone)}
                        aria-describedby={profileErrors.phone ? "profile-phone-error" : "profile-phone-hint"}
                        className="h-full min-w-0 flex-1 bg-transparent text-base tracking-wide text-white outline-none placeholder:tracking-normal placeholder:text-white/35 sm:text-sm"
                      />
                    </div>
                    {profileErrors.phone ? (
                      <p id="profile-phone-error" className="text-xs text-red-200">
                        {profileErrors.phone}
                      </p>
                    ) : (
                      <p id="profile-phone-hint" className="text-xs text-white/45">
                        Used for order updates and delivery.
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? "Saving..." : "Continue"}
                  </button>
                </form>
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
