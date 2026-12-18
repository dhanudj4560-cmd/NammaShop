"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  NammaShopLogo,
  ShieldCheckIcon,
} from "@/components/icons";
import { Modal } from "@/components/ui/modal";
import type { AuthRole, PasswordResetChallenge } from "@/lib/auth/types";
import { validatePasswordStrength } from "@/lib/auth/local-auth-service";

function isSafeRedirectPath(
  candidate: string | null,
  roles: AuthRole[]
): string | null {
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return null;
  }
  if (candidate.startsWith("/buyer") && !roles.includes("buyer")) {
    return null;
  }
  if (candidate.startsWith("/shopkeeper") && !roles.includes("shopkeeper")) {
    return null;
  }
  if (candidate === "/login" || candidate === "/register") {
    return null;
  }
  return candidate;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");

  const {
    user,
    isAuthenticated,
    isHydrated,
    login,
    requestPasswordResetOtp,
    completePasswordReset,
  } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetChallenge, setResetChallenge] =
    useState<PasswordResetChallenge | null>(null);
  const [resetOtp, setResetOtp] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  useEffect(() => {
    if (!isHydrated || !isAuthenticated || !user) return;
    const safeNext = isSafeRedirectPath(nextParam, user.roles);
    const defaultDestination =
      user.primaryRole === "shopkeeper" ? "/shopkeeper" : "/buyer";
    router.replace(safeNext ?? defaultDestination);
  }, [isHydrated, isAuthenticated, user, nextParam, router]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!identifier.trim()) {
      setErrorMessage("Enter your email address or 10-digit mobile number.");
      return;
    }
    if (!password) {
      setErrorMessage("Enter your password to continue.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login({
        identifier,
        password,
        rememberMe,
      });
      if (!res.ok || !res.user) {
        setErrorMessage(res.message ?? "Unable to sign in. Please try again.");
        return;
      }
      const safeNext = isSafeRedirectPath(nextParam, res.user.roles);
      router.replace(
        safeNext ??
          res.redirectTo ??
          (res.user.primaryRole === "shopkeeper" ? "/shopkeeper" : "/buyer")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const openForgotModal = () => {
    setResetIdentifier(identifier);
    setResetChallenge(null);
    setResetOtp("");
    setResetPassword("");
    setResetConfirmPassword("");
    setShowResetPassword(false);
    setResetError(null);
    setForgotOpen(true);
  };

  const handleRequestResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (!resetIdentifier.trim()) {
      setResetError("Enter your registered email address or mobile number.");
      return;
    }
    setResetLoading(true);
    try {
      const res = await requestPasswordResetOtp({
        identifier: resetIdentifier,
      });
      if (!res.ok || !res.challenge) {
        setResetError(res.message ?? "Account not found.");
        return;
      }
      setResetChallenge(res.challenge);
    } finally {
      setResetLoading(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetChallenge) return;
    setResetError(null);

    if (!/^\d{6}$/.test(resetOtp.trim())) {
      setResetError("Enter the 6-digit verification code.");
      return;
    }
    const strengthIssue = validatePasswordStrength(resetPassword);
    if (strengthIssue) {
      setResetError(strengthIssue);
      return;
    }
    if (resetPassword !== resetConfirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetLoading(true);
    try {
      const res = await completePasswordReset({
        challengeId: resetChallenge.challengeId,
        otpCode: resetOtp,
        newPassword: resetPassword,
      });
      if (!res.ok) {
        setResetError(res.message ?? "Unable to update password.");
        return;
      }
      setForgotOpen(false);
      setIdentifier(resetIdentifier.trim());
      setPassword("");
      setStatusMessage(
        "Your password has been updated. Sign in with your new password."
      );
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#f8fafc] px-4 py-6 sm:px-6">
      {/* Minimal Header */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <Link href="/" className="min-w-0 shrink transition-opacity hover:opacity-85">
          <div className="sm:hidden">
            <NammaShopLogo showSubtitle={false} />
          </div>
          <div className="hidden sm:block">
            <NammaShopLogo />
          </div>
        </Link>
        <Link
          href="/"
          className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50"
        >
          Back to Overview
        </Link>
      </header>

      {/* Center Auth Card */}
      <main className="mx-auto my-8 w-full max-w-md">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_4px_20px_rgba(15,23,42,0.05)] sm:p-8">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              <span>Account Sign In</span>
            </div>
            <h1 className="pt-1 text-xl font-semibold tracking-tight text-slate-900">
              Welcome back to NammaShop
            </h1>
            <p className="text-xs leading-relaxed text-slate-500">
              Sign in with your registered email address or mobile number to
              access your portal.
            </p>
          </div>

          {statusMessage && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900"
            >
              <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
            >
              <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Email address or mobile number *
              </label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="name@company.com or 9876543210"
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Password *
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOffIcon className="h-4 w-4" />
                  ) : (
                    <EyeIcon className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                />
                <span>Remember me</span>
              </label>

              <button
                type="button"
                onClick={openForgotModal}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LockIcon className="h-4 w-4" />
              <span>{isSubmitting ? "Signing in..." : "Login"}</span>
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center">
            <p className="text-xs text-slate-600">
              Don&apos;t have an account yet?{" "}
              <Link
                href={
                  nextParam
                    ? `/register?next=${encodeURIComponent(nextParam)}`
                    : "/register"
                }
                className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-emerald-900"
              >
                <span>Create a new account</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </p>
          </div>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-[11px] text-slate-400">
        NammaShop Local &amp; Business Provisions Platform
      </footer>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Account Password"
        subtitle="Verify your registered account to set a new password."
      >
        {!resetChallenge ? (
          <form onSubmit={handleRequestResetOtp} noValidate className="space-y-4">
            {resetError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {resetError}
              </div>
            )}
            <div>
              <label
                htmlFor="reset-identifier"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Registered email address or mobile number *
              </label>
              <input
                id="reset-identifier"
                type="text"
                value={resetIdentifier}
                onChange={(e) => {
                  setResetIdentifier(e.target.value);
                  if (resetError) setResetError(null);
                }}
                placeholder="name@company.com or 9876543210"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetLoading}
                className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {resetLoading ? "Preparing..." : "Continue"}
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={handleCompletePasswordReset}
            noValidate
            className="space-y-4"
          >
            {resetError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {resetError}
              </div>
            )}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">
                Verification for {resetChallenge.maskedTarget}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                No external SMS was dispatched in local mode. Enter this
                temporary 6-digit verification code to reset your password:{" "}
                <span className="font-mono font-semibold text-emerald-900">
                  {resetChallenge.temporaryOtpPreview}
                </span>
              </p>
            </div>

            <div>
              <label
                htmlFor="reset-otp"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                6-digit verification code *
              </label>
              <input
                id="reset-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="Enter 6-digit code"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tracking-widest text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="reset-new-password"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                New password *
              </label>
              <div className="relative">
                <input
                  id="reset-new-password"
                  type={showResetPassword ? "text" : "password"}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="At least 8 characters with letters & numbers"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-10 pl-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword((p) => !p)}
                  aria-label={
                    showResetPassword ? "Hide password" : "Show password"
                  }
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
                >
                  {showResetPassword ? (
                    <EyeOffIcon className="h-4 w-4" />
                  ) : (
                    <EyeIcon className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Confirm new password *
              </label>
              <input
                id="reset-confirm-password"
                type={showResetPassword ? "text" : "password"}
                value={resetConfirmPassword}
                onChange={(e) => setResetConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setResetChallenge(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={resetLoading}
                className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {resetLoading ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
