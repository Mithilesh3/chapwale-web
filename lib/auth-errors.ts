export function getFirebaseAuthErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: unknown }).code);

    if (code.includes("auth/invalid-verification-code")) {
      return "The OTP you entered is invalid. Please try again.";
    }

    if (code.includes("auth/code-expired")) {
      return "OTP expired. Please request a new OTP.";
    }

    if (code.includes("auth/too-many-requests")) {
      return "Too many attempts. Please wait and try again.";
    }

    if (code.includes("auth/network-request-failed")) {
      return "Network issue detected. Check your internet and retry.";
    }

    if (code.includes("auth/invalid-phone-number")) {
      return "Please enter a valid Indian mobile number.";
    }

    if (code.includes("auth/invalid-app-credential") || code.includes("auth/captcha-check-failed")) {
      return "Security verification failed. Please retry once. If it continues, refresh the page and try again.";
    }

    if (code.includes("auth/missing-app-credential")) {
      return "Security verification is missing. Please refresh and try again.";
    }

    if (code.includes("auth/quota-exceeded")) {
      return "SMS quota exceeded for now. Please try again later.";
    }

    if (code.includes("auth/app-not-authorized")) {
      return "This domain is not authorized for phone authentication in Firebase.";
    }

    if (code.includes("auth/operation-not-allowed")) {
      return "SMS sending is blocked by Firebase Phone Auth settings for this region. Enable the target region in Firebase Console > Authentication > Phone.";
    }

    if (code.includes("auth/missing-verification-code")) {
      return "Please enter the 6 digit OTP.";
    }

    if (code.includes("auth/wrong-password")) {
      return "Wrong password. Please try again.";
    }

    if (code.includes("auth/user-not-found")) {
      return "No account found with this email.";
    }

    if (code.includes("auth/invalid-credential")) {
      return "Invalid credentials. Please check and try again.";
    }

    if (code.includes("auth/email-already-in-use")) {
      return "An account with this email already exists.";
    }

    if (code.includes("auth/weak-password")) {
      return "Password must be at least 6 characters.";
    }

    if (code.includes("auth/invalid-email")) {
      return "Please enter a valid email address.";
    }
  }

  return "Authentication failed. Please try again.";
}

export function getSafeErrorMessage(error: unknown, fallbackMessage: string): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: unknown }).code);

    if (code.includes("permission-denied")) {
      return "You do not have permission to perform this action.";
    }

    if (code.includes("not-found")) {
      return "The requested data was not found.";
    }

    if (code.includes("already-exists")) {
      return "This item already exists.";
    }

    if (code.includes("network-request-failed") || code.includes("unavailable")) {
      return "Network issue detected. Please check your connection and try again.";
    }

    if (code.includes("deadline-exceeded")) {
      return "Request timed out. Please try again.";
    }

    if (code.includes("invalid-argument")) {
      return "Some input values are invalid. Please review and retry.";
    }
  }

  return fallbackMessage;
}
