// Indian mobile number helpers shared by the login and profile forms.

const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/**
 * Cleans what the user types or pastes into a 10-digit mobile field: keeps digits only and
 * drops a leading "+91"/"91" (12 digits) or "0" (11 digits) from pasted numbers. A number that
 * itself starts with 91 (e.g. 9123456789) is kept as typed.
 */
export function sanitizeIndianMobileInput(value: string): string {
  let digits = value.replace(/\D/g, "");

  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  return digits.slice(0, 10);
}

/** A valid 10-digit Indian mobile number (starts with 6-9). */
export function isValidIndianMobile(value: string): boolean {
  return INDIAN_MOBILE.test(value);
}
