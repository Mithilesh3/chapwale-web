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

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Authentication failed. Please try again.";
}
