"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  authService,
  subscribeAuthChanges,
} from "@/lib/auth/local-auth-service";
import type {
  AuthActionResult,
  AuthResult,
  AuthRole,
  AuthSession,
  AuthUser,
  CompletePasswordResetInput,
  CompleteRegistrationInput,
  LoginInput,
  OtpChallengeResponse,
  PasswordResetChallenge,
  RegistrationOtpChallenge,
  RequestPasswordResetInput,
  RequestRegistrationOtpInput,
} from "@/lib/auth/types";

interface AuthSnapshot {
  user: AuthUser | null;
  session: AuthSession | null;
}

const SERVER_SNAPSHOT: AuthSnapshot = { user: null, session: null };
let cachedClientKey = "__uninitialized__";
let cachedClientSnapshot: AuthSnapshot = SERVER_SNAPSHOT;

function getClientAuthSnapshot(): AuthSnapshot {
  const current = authService.getCurrentSession();
  const nextKey = current
    ? `${current.user.id}|${current.user.updatedAt}|${current.session.issuedAt}|${current.session.activePortal}`
    : "__signed_out__";

  if (nextKey !== cachedClientKey) {
    cachedClientKey = nextKey;
    cachedClientSnapshot = current
      ? { user: current.user, session: current.session }
      : SERVER_SNAPSHOT;
  }
  return cachedClientSnapshot;
}

function getServerAuthSnapshot(): AuthSnapshot {
  return SERVER_SNAPSHOT;
}

const noopSubscribe = () => () => {};

interface AuthContextValue {
  user: AuthUser | null;
  session: AuthSession | null;
  isHydrated: boolean;
  isAuthenticated: boolean;
  hasDualRoles: boolean;
  hasRole: (role: AuthRole) => boolean;
  login: (input: LoginInput) => Promise<AuthResult>;
  requestRegistrationOtp: (
    input: RequestRegistrationOtpInput
  ) => Promise<OtpChallengeResponse<RegistrationOtpChallenge>>;
  verifyRegistrationOtp: (
    challengeId: string,
    otpCode: string
  ) => Promise<AuthActionResult>;
  completeRegistration: (
    input: CompleteRegistrationInput
  ) => Promise<AuthResult>;
  requestPasswordResetOtp: (
    input: RequestPasswordResetInput
  ) => Promise<OtpChallengeResponse<PasswordResetChallenge>>;
  completePasswordReset: (
    input: CompletePasswordResetInput
  ) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  setActivePortal: (portal: AuthRole) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const snapshot = useSyncExternalStore(
    subscribeAuthChanges,
    getClientAuthSnapshot,
    getServerAuthSnapshot
  );

  const isHydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );

  const login = useCallback((input: LoginInput) => {
    return authService.login(input);
  }, []);

  const requestRegistrationOtp = useCallback(
    (input: RequestRegistrationOtpInput) => {
      return authService.requestRegistrationOtp(input);
    },
    []
  );

  const verifyRegistrationOtp = useCallback(
    (challengeId: string, otpCode: string) => {
      return authService.verifyRegistrationOtp(challengeId, otpCode);
    },
    []
  );

  const completeRegistration = useCallback(
    (input: CompleteRegistrationInput) => {
      return authService.completeRegistration(input);
    },
    []
  );

  const requestPasswordResetOtp = useCallback(
    (input: RequestPasswordResetInput) => {
      return authService.requestPasswordResetOtp(input);
    },
    []
  );

  const completePasswordReset = useCallback(
    (input: CompletePasswordResetInput) => {
      return authService.completePasswordReset(input);
    },
    []
  );

  const logout = useCallback(() => {
    return authService.logout();
  }, []);

  const setActivePortal = useCallback((portal: AuthRole) => {
    authService.setActivePortal(portal);
  }, []);

  const hasRole = useCallback(
    (role: AuthRole) => Boolean(snapshot.user?.roles.includes(role)),
    [snapshot.user]
  );

  const hasDualRoles = Boolean(
    snapshot.user?.roles.includes("buyer") &&
      snapshot.user?.roles.includes("shopkeeper")
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: snapshot.user,
      session: snapshot.session,
      isHydrated,
      isAuthenticated: Boolean(snapshot.user && snapshot.session),
      hasDualRoles,
      hasRole,
      login,
      requestRegistrationOtp,
      verifyRegistrationOtp,
      completeRegistration,
      requestPasswordResetOtp,
      completePasswordReset,
      logout,
      setActivePortal,
    }),
    [
      snapshot.user,
      snapshot.session,
      isHydrated,
      hasDualRoles,
      hasRole,
      login,
      requestRegistrationOtp,
      verifyRegistrationOtp,
      completeRegistration,
      requestPasswordResetOtp,
      completePasswordReset,
      logout,
      setActivePortal,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
