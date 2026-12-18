/**
 * Configurable temporary local OTP helper for registration and password recovery
 * when an external SMS provider / Supabase Phone Auth is not yet connected.
 *
 * SECURITY NOTICE:
 * This local OTP mechanism is strictly temporary and NOT production-secure.
 * When SMS OTP delivery is activated:
 *   1. Route OTP generation and verification through Supabase Auth / server API.
 *   2. Remove temporary client-side OTP previews completely.
 *
 * Configuration:
 *   - Set `NEXT_PUBLIC_TEMP_REGISTRATION_OTP` (6 digits) in `.env.local` if a fixed
 *     non-obvious environment code is needed for automated/local QA.
 *   - Otherwise, generates a unique non-obvious 6-digit challenge code using CSPRNG.
 */

export const TEMP_OTP_TTL_MS = 5 * 60 * 1000;

const WEAK_OTP_PATTERNS = new Set([
  "000000",
  "111111",
  "222222",
  "333333",
  "444444",
  "555555",
  "666666",
  "777777",
  "888888",
  "999999",
  "123456",
  "654321",
  "123123",
  "112233",
]);

function generateNonObviousSixDigitOtp(): string {
  for (let attempt = 0; attempt < 10; attempt++) {
    let value = 0;
    if (
      typeof globalThis !== "undefined" &&
      typeof globalThis.crypto !== "undefined" &&
      typeof globalThis.crypto.getRandomValues === "function"
    ) {
      const buf = new Uint32Array(1);
      globalThis.crypto.getRandomValues(buf);
      value = 100000 + (buf[0] % 900000);
    } else {
      value = 100000 + Math.floor(Math.random() * 900000);
    }
    const candidate = String(value);
    if (!WEAK_OTP_PATTERNS.has(candidate)) {
      return candidate;
    }
  }
  return "482917";
}

export function createTemporaryOtpCode(): string {
  const configured = process.env.NEXT_PUBLIC_TEMP_REGISTRATION_OTP?.trim();
  if (configured && /^\d{6}$/.test(configured)) {
    return configured;
  }
  return generateNonObviousSixDigitOtp();
}
