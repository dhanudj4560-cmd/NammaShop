"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BuildingIcon,
  CheckCircleIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  NammaShopLogo,
  PhoneIcon,
  ShieldCheckIcon,
  StoreIcon,
} from "@/components/icons";
import {
  isValidEmail,
  isValidMobile,
  normalizeMobile,
  validatePasswordStrength,
} from "@/lib/auth/local-auth-service";
import type { AuthRole, RegistrationOtpChallenge } from "@/lib/auth/types";

type RegisterStep = "details" | "otp" | "password";

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");

  const {
    user,
    isAuthenticated,
    isHydrated,
    requestRegistrationOtp,
    verifyRegistrationOtp,
    completeRegistration,
  } = useAuth();

  const [step, setStep] = useState<RegisterStep>("details");
  const [accountType, setAccountType] = useState<AuthRole>("buyer");
  const [enableBothRoles, setEnableBothRoles] = useState(false);
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");

  const [challenge, setChallenge] = useState<RegistrationOtpChallenge | null>(
    null
  );
  const [otpInput, setOtpInput] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isHydrated || !isAuthenticated || !user) return;
    router.replace(
      user.primaryRole === "shopkeeper" ? "/shopkeeper" : "/buyer"
    );
  }, [isHydrated, isAuthenticated, user, router]);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (fullName.trim().length < 2) {
      setErrorMessage("Enter your full name (at least 2 characters).");
      return;
    }
    if (!isValidMobile(mobile)) {
      setErrorMessage("Enter a valid 10-digit mobile number.");
      return;
    }
    if (!isValidEmail(email)) {
      setErrorMessage("Enter a valid email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await requestRegistrationOtp({
        fullName,
        mobile,
        email,
        accountType,
        enableBothRoles,
      });
      if (!res.ok || !res.challenge) {
        setErrorMessage(
          res.message ?? "Unable to prepare mobile verification."
        );
        return;
      }
      setChallenge(res.challenge);
      setOtpInput("");
      setStep("otp");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegenerateOtp = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const res = await requestRegistrationOtp({
        fullName,
        mobile,
        email,
        accountType,
        enableBothRoles,
      });
      if (!res.ok || !res.challenge) {
        setErrorMessage(res.message ?? "Unable to issue a new code.");
        return;
      }
      setChallenge(res.challenge);
      setOtpInput("");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setErrorMessage(null);

    if (!/^\d{6}$/.test(otpInput.trim())) {
      setErrorMessage("Enter the 6-digit verification code.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await verifyRegistrationOtp(
        challenge.challengeId,
        otpInput.trim()
      );
      if (!res.ok) {
        setErrorMessage(
          res.message ?? "Verification code did not match. Please try again."
        );
        return;
      }
      setStep("password");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setErrorMessage(null);

    const passwordIssue = validatePasswordStrength(password);
    if (passwordIssue) {
      setErrorMessage(passwordIssue);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Password and confirm password do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await completeRegistration({
        challengeId: challenge.challengeId,
        otpCode: otpInput.trim(),
        fullName,
        mobile,
        email,
        password,
        accountType,
        enableBothRoles,
      });
      if (!res.ok || !res.user) {
        setErrorMessage(
          res.message ?? "Unable to complete registration. Please try again."
        );
        return;
      }
      const target =
        res.redirectTo ??
        (res.user.primaryRole === "shopkeeper" ? "/shopkeeper" : "/buyer");
      router.replace(target);
    } finally {
      setIsSubmitting(false);
    }
  };

  const normalizedMobile = normalizeMobile(mobile);

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#f8fafc] px-4 py-6 sm:px-6">
      {/* Header */}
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
          href={
            nextParam
              ? `/login?next=${encodeURIComponent(nextParam)}`
              : "/login"
          }
          className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50"
        >
          <span className="hidden sm:inline">Already registered? </span>
          <span>Sign In</span>
        </Link>
      </header>

      {/* Main Registration Card */}
      <main className="mx-auto my-8 w-full max-w-lg">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_4px_20px_rgba(15,23,42,0.05)] sm:p-8">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              <span>Create NammaShop Account</span>
            </div>
            <h1 className="pt-1 text-xl font-semibold tracking-tight text-slate-900">
              Register for NammaShop
            </h1>
            <p className="text-xs leading-relaxed text-slate-500">
              Set up your Buyer or Shopkeeper account with verified mobile
              credentials.
            </p>
          </div>

          {/* Step Indicator */}
          <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2 text-[11px] font-medium">
            <div
              className={`rounded-lg px-2 py-1.5 text-center transition-colors ${
                step === "details"
                  ? "bg-white font-semibold text-emerald-900 shadow-xs"
                  : "text-emerald-700"
              }`}
            >
              1. Account Details
            </div>
            <div
              className={`rounded-lg px-2 py-1.5 text-center transition-colors ${
                step === "otp"
                  ? "bg-white font-semibold text-emerald-900 shadow-xs"
                  : step === "password"
                  ? "text-emerald-700"
                  : "text-slate-400"
              }`}
            >
              2. Verify Mobile
            </div>
            <div
              className={`rounded-lg px-2 py-1.5 text-center transition-colors ${
                step === "password"
                  ? "bg-white font-semibold text-emerald-900 shadow-xs"
                  : "text-slate-400"
              }`}
            >
              3. Set Password
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
            >
              <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* STEP 1: Account Information */}
          {step === "details" && (
            <form
              onSubmit={handleRequestOtp}
              noValidate
              className="mt-5 space-y-4"
            >
              <div>
                <span className="mb-2 block text-xs font-medium text-slate-700">
                  Account type *
                </span>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setAccountType("buyer")}
                    aria-pressed={accountType === "buyer"}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                      accountType === "buyer"
                        ? "border-emerald-700 bg-emerald-50/60 ring-1 ring-emerald-700"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <BuildingIcon
                        className={`h-4 w-4 ${
                          accountType === "buyer"
                            ? "text-emerald-700"
                            : "text-slate-500"
                        }`}
                      />
                      <span className="text-sm font-semibold text-slate-900">
                        Buyer
                      </span>
                    </div>
                    <span className="mt-1 text-[11px] leading-relaxed text-slate-500">
                      Households, PGs, offices &amp; local businesses ordering
                      provisions.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAccountType("shopkeeper")}
                    aria-pressed={accountType === "shopkeeper"}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                      accountType === "shopkeeper"
                        ? "border-emerald-700 bg-emerald-50/60 ring-1 ring-emerald-700"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <StoreIcon
                        className={`h-4 w-4 ${
                          accountType === "shopkeeper"
                            ? "text-emerald-700"
                            : "text-slate-500"
                        }`}
                      />
                      <span className="text-sm font-semibold text-slate-900">
                        Shopkeeper
                      </span>
                    </div>
                    <span className="mt-1 text-[11px] leading-relaxed text-slate-500">
                      Provision &amp; grocery stores managing branches, stock
                      &amp; orders.
                    </span>
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200/90 bg-slate-50/60 px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={enableBothRoles}
                  onChange={(e) => setEnableBothRoles(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                />
                <span className="text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">
                    Enable dual-portal access
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    Allow switching between Buyer and Shopkeeper portals on the
                    same account.
                  </span>
                </span>
              </label>

              <div>
                <label
                  htmlFor="reg-fullname"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Full name *
                </label>
                <input
                  id="reg-fullname"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Enter your full name"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-mobile"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Mobile number *
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3 text-xs font-medium text-slate-500">
                      +91
                    </span>
                    <input
                      id="reg-mobile"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      value={mobile}
                      onChange={(e) => {
                        setMobile(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="9876543210"
                      className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3.5 pl-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Email address *
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="name@company.com"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PhoneIcon className="h-4 w-4" />
                <span>
                  {isSubmitting
                    ? "Preparing verification..."
                    : "Continue to Mobile Verification"}
                </span>
              </button>
            </form>
          )}

          {/* STEP 2: OTP Verification */}
          {step === "otp" && challenge && (
            <form
              onSubmit={handleVerifyOtp}
              noValidate
              className="mt-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <div>
                  <p className="text-slate-500">Verifying mobile number</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    +91 {normalizedMobile}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep("details");
                    setErrorMessage(null);
                  }}
                  className="font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  Change number
                </button>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950">
                <p className="font-semibold">Local Verification Active</p>
                <p className="mt-1 leading-relaxed text-amber-900">
                  No SMS gateway is connected yet, so no SMS was sent to your
                  phone. Enter the temporary 6-digit verification code below to
                  verify your number:
                </p>
                {challenge.temporaryOtpPreview && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-amber-300/80 bg-white px-3 py-2">
                    <span className="text-[11px] font-medium text-slate-600">
                      Verification code:
                    </span>
                    <span
                      data-testid="temporary-otp-code"
                      className="font-mono text-base font-bold tracking-widest text-emerald-900"
                    >
                      {challenge.temporaryOtpPreview}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="reg-otp"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Enter 6-digit verification code *
                  </label>
                  <button
                    type="button"
                    onClick={handleRegenerateOtp}
                    disabled={isSubmitting}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 disabled:opacity-50"
                  >
                    Generate new code
                  </button>
                </div>
                <input
                  id="reg-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => {
                    setOtpInput(e.target.value.replace(/\D/g, ""));
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Enter 6-digit code"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-center font-mono text-base font-semibold tracking-[0.35em] text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircleIcon className="h-4 w-4" />
                <span>
                  {isSubmitting ? "Verifying..." : "Verify Mobile Number"}
                </span>
              </button>
            </form>
          )}

          {/* STEP 3: Password Creation */}
          {step === "password" && challenge && (
            <form
              onSubmit={handleCompleteRegistration}
              noValidate
              className="mt-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950">
                <div className="flex items-center gap-2">
                  <CheckCircleIcon className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    Mobile verified:{" "}
                    <span className="font-semibold">
                      +91 {normalizedMobile}
                    </span>
                  </span>
                </div>
                <span className="font-medium capitalize text-emerald-800">
                  {accountType}
                </span>
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Create password *
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Minimum 8 characters with letters & numbers"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOffIcon className="h-4 w-4" />
                    ) : (
                      <EyeIcon className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Use at least 8 characters including both letters and numbers.
                </p>
              </div>

              <div>
                <label
                  htmlFor="reg-confirm-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Confirm password *
                </label>
                <div className="relative">
                  <input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Re-enter your password"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? "Hide password" : "Show password"
                    }
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
                  >
                    {showConfirmPassword ? (
                      <EyeOffIcon className="h-4 w-4" />
                    ) : (
                      <EyeIcon className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LockIcon className="h-4 w-4" />
                <span>
                  {isSubmitting
                    ? "Creating account..."
                    : "Complete Registration"}
                </span>
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-slate-100 pt-5 text-center">
            <p className="text-xs text-slate-600">
              Already have an account?{" "}
              <Link
                href={
                  nextParam
                    ? `/login?next=${encodeURIComponent(nextParam)}`
                    : "/login"
                }
                className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-emerald-900"
              >
                <span>Sign in</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </p>
          </div>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-[11px] text-slate-400">
        NammaShop Local &amp; Business Provisions Platform
      </footer>
    </div>
  );
}
