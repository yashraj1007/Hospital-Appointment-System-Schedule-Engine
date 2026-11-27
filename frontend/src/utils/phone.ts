export const INDIAN_PHONE_PREFIX = '+91 ';

/**
 * Normalizes any phone input so the `+91 ` country code prefix is frozen
 * and only up to 10 numeric digits can follow it.
 */
export function formatIndianPhoneInput(raw: string): string {
  const withoutPrefix = raw.replace(/^\+?91\s*/, '');
  const digitsOnly = withoutPrefix.replace(/\D/g, '');
  const tenDigits = digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly;
  return `${INDIAN_PHONE_PREFIX}${tenDigits}`;
}

export function isValidIndianPhone(value: string): boolean {
  return /^\+91 \d{10}$/.test(value.trim());
}
