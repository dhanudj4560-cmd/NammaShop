import type { UserRole } from "@/types/nammashop";

export type AuthRole = UserRole;

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  roles: AuthRole[];
  primaryRole: AuthRole;
  businessLocationIds: string[];
  shopIds: string[];
  mobileVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAuthAccount extends AuthUser {
  /** Salted PBKDF2-SHA256 hash (`pbkdf2_sha256$<iterations>$<saltHex>$<hashHex>`). Never plaintext. */
  passwordHash: string;
}

export interface AuthSession {
  accountId: string;
  rememberMe: boolean;
  activePortal: AuthRole;
  issuedAt: string;
  expiresAt: string;
}

export interface LoginInput {
  identifier: string;
  password: string;
  rememberMe: boolean;
}

export interface RequestRegistrationOtpInput {
  fullName: string;
  mobile: string;
  email: string;
  accountType: AuthRole;
  enableBothRoles?: boolean;
}

export interface RegistrationOtpChallenge {
  challengeId: string;
  mobile: string;
  expiresAt: string;
  /** Temporary local OTP when SMS delivery is not yet connected. Undefined once SMS gateway is active. */
  temporaryOtpPreview?: string;
  smsDispatched: false;
}

export interface CompleteRegistrationInput {
  challengeId: string;
  otpCode: string;
  fullName: string;
  mobile: string;
  email: string;
  password: string;
  accountType: AuthRole;
  enableBothRoles?: boolean;
}

export interface RequestPasswordResetInput {
  identifier: string;
}

export interface PasswordResetChallenge {
  challengeId: string;
  accountId: string;
  maskedTarget: string;
  expiresAt: string;
  temporaryOtpPreview?: string;
  smsDispatched: false;
}

export interface CompletePasswordResetInput {
  challengeId: string;
  otpCode: string;
  newPassword: string;
}

export interface AuthResult {
  ok: boolean;
  message?: string;
  user?: AuthUser;
  session?: AuthSession;
  redirectTo?: string;
}

export interface AuthActionResult {
  ok: boolean;
  message?: string;
}

export interface OtpChallengeResponse<TChallenge> {
  ok: boolean;
  message?: string;
  challenge?: TChallenge;
}

/**
 * Abstract authentication interface designed so the temporary local implementation
 * can be swapped cleanly for Supabase Auth + Phone OTP later without rewriting UI pages.
 */
export interface NammaShopAuthService {
  getCurrentSession(): { user: AuthUser; session: AuthSession } | null;
  login(input: LoginInput): Promise<AuthResult>;
  requestRegistrationOtp(
    input: RequestRegistrationOtpInput
  ): Promise<OtpChallengeResponse<RegistrationOtpChallenge>>;
  verifyRegistrationOtp(
    challengeId: string,
    otpCode: string
  ): Promise<AuthActionResult>;
  completeRegistration(input: CompleteRegistrationInput): Promise<AuthResult>;
  requestPasswordResetOtp(
    input: RequestPasswordResetInput
  ): Promise<OtpChallengeResponse<PasswordResetChallenge>>;
  completePasswordReset(
    input: CompletePasswordResetInput
  ): Promise<AuthActionResult>;
  logout(): Promise<void>;
  setActivePortal(portal: AuthRole): void;
}
