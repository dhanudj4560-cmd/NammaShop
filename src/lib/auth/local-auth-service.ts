import { createTemporaryOtpCode, TEMP_OTP_TTL_MS } from "@/lib/auth/otp-config";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import type {
  AuthActionResult,
  AuthResult,
  AuthRole,
  AuthSession,
  AuthUser,
  CompletePasswordResetInput,
  CompleteRegistrationInput,
  LoginInput,
  NammaShopAuthService,
  OtpChallengeResponse,
  PasswordResetChallenge,
  RegistrationOtpChallenge,
  RequestPasswordResetInput,
  RequestRegistrationOtpInput,
  StoredAuthAccount,
} from "@/lib/auth/types";

/**
 * Isolated localStorage / sessionStorage keys for authentication.
 * Intentionally separate from `nammashop_workspace_v2` so existing shops,
 * buyer locations, products, carts, orders, and notifications are never modified.
 *
 * SECURITY NOTICE:
 * Temporary local authentication & local OTP are for pre-Supabase local use only
 * and are NOT production-secure.
 */
export const AUTH_ACCOUNTS_STORAGE_KEY = "nammashop_auth_accounts_v1";
export const AUTH_SESSION_STORAGE_KEY = "nammashop_auth_session_v1";
const AUTH_OTP_CHALLENGES_KEY = "nammashop_auth_otp_v1";

const REMEMBER_ME_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_ONLY_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

interface StoredOtpRecord {
  challengeId: string;
  purpose: "register" | "reset_password";
  accountId?: string;
  mobile: string;
  email: string;
  code: string;
  verified: boolean;
  attempts: number;
  expiresAt: string;
}

const authListeners = new Set<() => void>();

function emitAuthChange(): void {
  authListeners.forEach((listener) => listener());
}

export function subscribeAuthChanges(listener: () => void): () => void {
  authListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      authListeners.delete(listener);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (
      e.key === AUTH_ACCOUNTS_STORAGE_KEY ||
      e.key === AUTH_SESSION_STORAGE_KEY
    ) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    authListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function generateAuthId(prefix: string): string {
  if (
    typeof globalThis !== "undefined" &&
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function normalizeMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidMobile(raw: string): boolean {
  const normalized = normalizeMobile(raw);
  return /^\d{10}$/.test(normalized);
}

export function maskMobile(mobile: string): string {
  const normalized = normalizeMobile(mobile);
  if (normalized.length < 4) return "****";
  return `+91 ••••••${normalized.slice(-4)}`;
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Password must include at least one letter and one number.";
  }
  return null;
}

function stripSensitiveFields(account: StoredAuthAccount): AuthUser {
  const { passwordHash: _omitted, ...publicUser } = account;
  void _omitted;
  return publicUser;
}

function readStoredAccounts(): StoredAuthAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(AUTH_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAuthAccount[]) : [];
  } catch {
    return [];
  }
}

function writeStoredAccounts(accounts: StoredAuthAccount[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      AUTH_ACCOUNTS_STORAGE_KEY,
      JSON.stringify(accounts)
    );
  } catch {
    // Ignore storage quota issues gracefully
  }
}

function readStoredSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const persistentRaw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    const tabRaw = window.sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    const raw = persistentRaw ?? tabRaw;
    if (!raw) return null;

    const session = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof session.accountId !== "string" ||
      typeof session.expiresAt !== "string"
    ) {
      return null;
    }

    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      clearStoredSession();
      return null;
    }

    return {
      accountId: session.accountId,
      rememberMe: Boolean(session.rememberMe),
      activePortal:
        session.activePortal === "shopkeeper" ? "shopkeeper" : "buyer",
      issuedAt: session.issuedAt ?? new Date().toISOString(),
      expiresAt: session.expiresAt,
    };
  } catch {
    return null;
  }
}

function writeStoredSession(session: AuthSession): void {
  if (typeof window === "undefined") return;
  try {
    const payload = JSON.stringify(session);
    if (session.rememberMe) {
      window.localStorage.setItem(AUTH_SESSION_STORAGE_KEY, payload);
      window.sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, payload);
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write failures
  }
}

function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    window.sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage removal failures
  }
}

function readOtpRecords(): StoredOtpRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(AUTH_OTP_CHALLENGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return (parsed as StoredOtpRecord[]).filter(
      (item) => new Date(item.expiresAt).getTime() > now
    );
  } catch {
    return [];
  }
}

function writeOtpRecords(records: StoredOtpRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      AUTH_OTP_CHALLENGES_KEY,
      JSON.stringify(records)
    );
  } catch {
    // Ignore storage write failures
  }
}

function findAccountByIdentifier(
  accounts: StoredAuthAccount[],
  identifier: string
): StoredAuthAccount | undefined {
  const trimmed = identifier.trim();
  if (!trimmed) return undefined;

  if (trimmed.includes("@")) {
    const email = normalizeEmail(trimmed);
    return accounts.find((acc) => normalizeEmail(acc.email) === email);
  }

  const mobile = normalizeMobile(trimmed);
  if (/^\d{10}$/.test(mobile)) {
    return accounts.find((acc) => normalizeMobile(acc.mobile) === mobile);
  }

  const emailFallback = normalizeEmail(trimmed);
  return accounts.find((acc) => normalizeEmail(acc.email) === emailFallback);
}

class LocalAuthService implements NammaShopAuthService {
  getCurrentSession(): { user: AuthUser; session: AuthSession } | null {
    const session = readStoredSession();
    if (!session) return null;
    const accounts = readStoredAccounts();
    const account = accounts.find((acc) => acc.id === session.accountId);
    if (!account) {
      clearStoredSession();
      return null;
    }

    const user = stripSensitiveFields(account);
    const activePortal = user.roles.includes(session.activePortal)
      ? session.activePortal
      : user.primaryRole;

    return {
      user,
      session: {
        ...session,
        activePortal,
      },
    };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const trimmedIdentifier = input.identifier.trim();
    if (!trimmedIdentifier) {
      return { ok: false, message: "Enter your email address or mobile number." };
    }
    if (!input.password) {
      return { ok: false, message: "Enter your password." };
    }

    const accounts = readStoredAccounts();
    const account = findAccountByIdentifier(accounts, trimmedIdentifier);
    if (!account) {
      return {
        ok: false,
        message: "No account found for that email address or mobile number.",
      };
    }

    const passwordMatches = await verifyPassword(
      input.password,
      account.passwordHash
    );
    if (!passwordMatches) {
      return {
        ok: false,
        message: "Incorrect password. Please try again or reset your password.",
      };
    }

    const now = new Date();
    const ttlMs = input.rememberMe ? REMEMBER_ME_TTL_MS : SESSION_ONLY_TTL_MS;
    const session: AuthSession = {
      accountId: account.id,
      rememberMe: input.rememberMe,
      activePortal: account.primaryRole,
      issuedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + ttlMs).toISOString(),
    };

    writeStoredSession(session);
    emitAuthChange();

    const user = stripSensitiveFields(account);
    return {
      ok: true,
      user,
      session,
      redirectTo: user.primaryRole === "shopkeeper" ? "/shopkeeper" : "/buyer",
    };
  }

  async requestRegistrationOtp(
    input: RequestRegistrationOtpInput
  ): Promise<OtpChallengeResponse<RegistrationOtpChallenge>> {
    const fullName = input.fullName.trim();
    const email = normalizeEmail(input.email);
    const mobile = normalizeMobile(input.mobile);

    if (fullName.length < 2) {
      return { ok: false, message: "Enter your full name." };
    }
    if (!isValidMobile(mobile)) {
      return {
        ok: false,
        message: "Enter a valid 10-digit mobile number.",
      };
    }
    if (!isValidEmail(email)) {
      return { ok: false, message: "Enter a valid email address." };
    }

    const existingAccounts = readStoredAccounts();
    if (
      existingAccounts.some(
        (acc) =>
          normalizeEmail(acc.email) === email ||
          normalizeMobile(acc.mobile) === mobile
      )
    ) {
      return {
        ok: false,
        message:
          "An account with this email address or mobile number is already registered. Please sign in instead.",
      };
    }

    const code = createTemporaryOtpCode();
    const expiresAt = new Date(Date.now() + TEMP_OTP_TTL_MS).toISOString();
    const challengeId = generateAuthId("otp-reg");

    const records = readOtpRecords().filter(
      (r) => !(r.purpose === "register" && r.mobile === mobile)
    );
    records.push({
      challengeId,
      purpose: "register",
      mobile,
      email,
      code,
      verified: false,
      attempts: 0,
      expiresAt,
    });
    writeOtpRecords(records);

    return {
      ok: true,
      challenge: {
        challengeId,
        mobile,
        expiresAt,
        temporaryOtpPreview: code,
        smsDispatched: false,
      },
    };
  }

  async verifyRegistrationOtp(
    challengeId: string,
    otpCode: string
  ): Promise<AuthActionResult> {
    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return { ok: false, message: "Enter the 6-digit verification code." };
    }

    const records = readOtpRecords();
    const idx = records.findIndex(
      (r) => r.challengeId === challengeId && r.purpose === "register"
    );
    if (idx === -1) {
      return {
        ok: false,
        message: "Verification session expired. Request a new code.",
      };
    }

    const record = records[idx];
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      return {
        ok: false,
        message:
          "Too many incorrect verification attempts. Request a new code.",
      };
    }

    if (record.code !== cleanOtp) {
      records[idx] = { ...record, attempts: record.attempts + 1 };
      writeOtpRecords(records);
      return {
        ok: false,
        message: "Invalid verification code. Please check and try again.",
      };
    }

    records[idx] = { ...record, verified: true };
    writeOtpRecords(records);
    return { ok: true };
  }

  async completeRegistration(
    input: CompleteRegistrationInput
  ): Promise<AuthResult> {
    const fullName = input.fullName.trim();
    const email = normalizeEmail(input.email);
    const mobile = normalizeMobile(input.mobile);

    if (fullName.length < 2) {
      return { ok: false, message: "Full name is required." };
    }
    if (!isValidMobile(mobile) || !isValidEmail(email)) {
      return { ok: false, message: "Valid mobile number and email are required." };
    }

    const passwordIssue = validatePasswordStrength(input.password);
    if (passwordIssue) {
      return { ok: false, message: passwordIssue };
    }

    const records = readOtpRecords();
    const record = records.find(
      (r) =>
        r.challengeId === input.challengeId &&
        r.purpose === "register" &&
        r.mobile === mobile &&
        r.email === email
    );

    if (!record || !record.verified || record.code !== input.otpCode.trim()) {
      return {
        ok: false,
        message: "Mobile verification is incomplete or expired. Please verify again.",
      };
    }

    const existingAccounts = readStoredAccounts();
    if (
      existingAccounts.some(
        (acc) =>
          normalizeEmail(acc.email) === email ||
          normalizeMobile(acc.mobile) === mobile
      )
    ) {
      return {
        ok: false,
        message:
          "An account with this email or mobile number already exists. Please sign in.",
      };
    }

    const passwordHash = await hashPassword(input.password);
    const nowIso = new Date().toISOString();
    const roles: AuthRole[] = input.enableBothRoles
      ? input.accountType === "shopkeeper"
        ? ["shopkeeper", "buyer"]
        : ["buyer", "shopkeeper"]
      : [input.accountType];

    const newAccount: StoredAuthAccount = {
      id: generateAuthId("usr"),
      fullName,
      email,
      mobile,
      roles,
      primaryRole: input.accountType,
      businessLocationIds: [],
      shopIds: [],
      mobileVerified: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      passwordHash,
    };

    writeStoredAccounts([...existingAccounts, newAccount]);
    writeOtpRecords(records.filter((r) => r.challengeId !== record.challengeId));

    const session: AuthSession = {
      accountId: newAccount.id,
      rememberMe: true,
      activePortal: newAccount.primaryRole,
      issuedAt: nowIso,
      expiresAt: new Date(Date.now() + REMEMBER_ME_TTL_MS).toISOString(),
    };
    writeStoredSession(session);
    emitAuthChange();

    const user = stripSensitiveFields(newAccount);
    return {
      ok: true,
      user,
      session,
      redirectTo: user.primaryRole === "shopkeeper" ? "/shopkeeper" : "/buyer",
    };
  }

  async requestPasswordResetOtp(
    input: RequestPasswordResetInput
  ): Promise<OtpChallengeResponse<PasswordResetChallenge>> {
    const accounts = readStoredAccounts();
    const account = findAccountByIdentifier(accounts, input.identifier);
    if (!account) {
      return {
        ok: false,
        message: "No account found for that email address or mobile number.",
      };
    }

    const code = createTemporaryOtpCode();
    const expiresAt = new Date(Date.now() + TEMP_OTP_TTL_MS).toISOString();
    const challengeId = generateAuthId("otp-rst");

    const records = readOtpRecords().filter(
      (r) => !(r.purpose === "reset_password" && r.accountId === account.id)
    );
    records.push({
      challengeId,
      purpose: "reset_password",
      accountId: account.id,
      mobile: account.mobile,
      email: account.email,
      code,
      verified: false,
      attempts: 0,
      expiresAt,
    });
    writeOtpRecords(records);

    return {
      ok: true,
      challenge: {
        challengeId,
        accountId: account.id,
        maskedTarget: maskMobile(account.mobile),
        expiresAt,
        temporaryOtpPreview: code,
        smsDispatched: false,
      },
    };
  }

  async completePasswordReset(
    input: CompletePasswordResetInput
  ): Promise<AuthActionResult> {
    const cleanOtp = input.otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return { ok: false, message: "Enter the 6-digit verification code." };
    }
    const passwordIssue = validatePasswordStrength(input.newPassword);
    if (passwordIssue) {
      return { ok: false, message: passwordIssue };
    }

    const records = readOtpRecords();
    const idx = records.findIndex(
      (r) =>
        r.challengeId === input.challengeId &&
        r.purpose === "reset_password" &&
        Boolean(r.accountId)
    );
    if (idx === -1) {
      return {
        ok: false,
        message: "Recovery verification expired. Request a new code.",
      };
    }

    const record = records[idx];
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      return {
        ok: false,
        message: "Too many incorrect codes. Request a new recovery code.",
      };
    }

    if (record.code !== cleanOtp) {
      records[idx] = { ...record, attempts: record.attempts + 1 };
      writeOtpRecords(records);
      return { ok: false, message: "Invalid verification code." };
    }

    const accounts = readStoredAccounts();
    const nextHash = await hashPassword(input.newPassword);
    const updated = accounts.map((acc) =>
      acc.id === record.accountId
        ? { ...acc, passwordHash: nextHash, updatedAt: new Date().toISOString() }
        : acc
    );
    writeStoredAccounts(updated);
    writeOtpRecords(records.filter((r) => r.challengeId !== record.challengeId));
    emitAuthChange();

    return {
      ok: true,
      message: "Password updated successfully. You can now sign in.",
    };
  }

  async logout(): Promise<void> {
    clearStoredSession();
    emitAuthChange();
  }

  setActivePortal(portal: AuthRole): void {
    const session = readStoredSession();
    if (!session) return;
    const accounts = readStoredAccounts();
    const account = accounts.find((acc) => acc.id === session.accountId);
    if (!account || !account.roles.includes(portal)) return;
    if (session.activePortal === portal) return;
    writeStoredSession({ ...session, activePortal: portal });
    emitAuthChange();
  }
}

export const authService: NammaShopAuthService = new LocalAuthService();
