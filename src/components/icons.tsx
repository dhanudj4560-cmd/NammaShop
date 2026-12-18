import React from "react";

interface IconProps {
  className?: string;
}

export function NammaShopLogo({
  showSubtitle = true,
}: {
  showSubtitle?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 sm:gap-2.5">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-800 text-white shadow-[0_1px_2px_rgba(6,78,59,0.25)] sm:h-8 sm:w-8">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-3.5 w-3.5 sm:h-4 sm:w-4"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 7.5L12 3l8 4.5v9L12 21l-8-4.5v-9z" />
          <path d="M12 12l8-4.5" />
          <path d="M12 12v9" />
          <path d="M12 12L4 7.5" />
        </svg>
      </div>
      <div className="leading-none">
        <span className="block whitespace-nowrap text-[14px] font-semibold tracking-tight text-slate-900 sm:text-[15px]">
          NammaShop
        </span>
        {showSubtitle && (
          <span className="mt-1 block whitespace-nowrap text-[11px] font-medium text-emerald-700">
            Grocery &amp; Provisions Network
          </span>
        )}
      </div>
    </div>
  );
}

export function HomeIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 10.5L12 3l9 7.5" />
      <path d="M5 9.5V20h14V9.5" />
      <path d="M9.5 20v-5.5h5V20" />
    </svg>
  );
}

export function BuildingIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 21h18" />
      <path d="M5 21V5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 15 5v16" />
      <path d="M15 9.5h2.5A1.5 1.5 0 0 1 19 11v10" />
      <path d="M8.5 8h3" />
      <path d="M8.5 12h3" />
      <path d="M8.5 16h3" />
    </svg>
  );
}

export function StoreIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3.5 9l1.4-4.8A1 1 0 0 1 5.85 3.5h12.3a1 1 0 0 1 .95.7L20.5 9" />
      <path d="M3.5 9a2.8 2.8 0 0 0 5.6 0 2.8 2.8 0 0 0 5.8 0 2.8 2.8 0 0 0 5.6 0" />
      <path d="M5 12v8.5h14V12" />
      <path d="M9.5 20.5v-5h5v5" />
    </svg>
  );
}

export function PackageIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2.5l8.2 4.4v10.2L12 21.5l-8.2-4.4V6.9L12 2.5z" />
      <path d="M12 12l8.2-5.1" />
      <path d="M12 12v9.5" />
      <path d="M12 12L3.8 6.9" />
    </svg>
  );
}

export function BoxesIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="13" width="7.5" height="7.5" rx="1.2" />
      <rect x="13.5" y="13" width="7.5" height="7.5" rx="1.2" />
      <rect x="8.25" y="3.5" width="7.5" height="7.5" rx="1.2" />
    </svg>
  );
}

export function MapPinIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 21s6.5-5.3 6.5-11a6.5 6.5 0 1 0-13 0C5.5 15.7 12 21 12 21z" />
      <circle cx="12" cy="10" r="2.2" />
    </svg>
  );
}

export function LedgerIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v18H6.5A1.5 1.5 0 0 1 5 19.5v-15z" />
      <path d="M5 17.5h14" />
      <path d="M9 7.5h6" />
      <path d="M9 11.5h6" />
    </svg>
  );
}

export function SearchIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6.8" />
      <path d="M19.5 19.5l-3.4-3.4" />
    </svg>
  );
}

export function PlusIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function MenuIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 6.5h16" />
      <path d="M4 12h16" />
      <path d="M4 17.5h16" />
    </svg>
  );
}

export function CloseIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </svg>
  );
}

export function ArrowRightIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  );
}

export function SwitchIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M16 3l4 4-4 4" />
      <path d="M20 7H4" />
      <path d="M8 21l-4-4 4-4" />
      <path d="M4 17h16" />
    </svg>
  );
}

export function LinkIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

export function UsersIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="3.5" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a3.5 3.5 0 0 1 0 6.74" />
    </svg>
  );
}

export function EditIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

export function TrashIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

export function CheckCircleIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M9 12.5l2 2 4-4.5" />
    </svg>
  );
}

export function AlertCircleIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4.5" />
      <path d="M12 16h.01" />
    </svg>
  );
}

export function ResetIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function CartIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="9" cy="19.5" r="1.5" />
      <circle cx="17.5" cy="19.5" r="1.5" />
      <path d="M3 4.5h2.2l2.1 10.2a1 1 0 0 0 1 .8h9.4a1 1 0 0 0 .97-.76L20.2 8H6.2" />
    </svg>
  );
}

export function OrdersIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 4.5h6" />
      <rect x="5" y="4.5" width="14" height="16" rx="2" />
      <path d="M9 10h6" />
      <path d="M9 14h6" />
      <path d="M9 18h3.5" />
    </svg>
  );
}

export function BellIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4.5 1.8 6 2.5 6.8H4c.7-.8 2.5-2.3 2.5-6.8z" />
      <path d="M9.8 18.5a2.4 2.4 0 0 0 4.4 0" />
    </svg>
  );
}

/* Minimal B2B SaaS Empty-State Illustrations */

export function EmptyLocationIllustration() {
  return (
    <svg
      viewBox="0 0 80 64"
      fill="none"
      className="h-14 w-16"
      aria-hidden="true"
    >
      <rect
        x="10"
        y="14"
        width="36"
        height="42"
        rx="4"
        className="fill-slate-100 stroke-slate-300"
        strokeWidth="1.5"
      />
      <rect
        x="46"
        y="24"
        width="24"
        height="32"
        rx="4"
        className="fill-white stroke-slate-300"
        strokeWidth="1.5"
      />
      <path
        d="M18 24h8M18 32h8M18 40h8M53 33h10M53 41h10"
        className="stroke-slate-300"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle
        cx="58"
        cy="17"
        r="10"
        className="fill-emerald-50 stroke-emerald-700"
        strokeWidth="1.5"
      />
      <path
        d="M58 13v8M54 17h8"
        className="stroke-emerald-700"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EmptyShopIllustration() {
  return (
    <svg
      viewBox="0 0 80 64"
      fill="none"
      className="h-14 w-16"
      aria-hidden="true"
    >
      <rect
        x="12"
        y="24"
        width="56"
        height="32"
        rx="4"
        className="fill-white stroke-slate-300"
        strokeWidth="1.5"
      />
      <path
        d="M8 24l5-12h54l5 12"
        className="fill-emerald-50 stroke-emerald-700"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x="32"
        y="36"
        width="16"
        height="20"
        rx="2"
        className="fill-slate-100 stroke-slate-300"
        strokeWidth="1.5"
      />
      <circle
        cx="58"
        cy="42"
        r="7"
        className="fill-emerald-50 stroke-emerald-700"
        strokeWidth="1.5"
      />
      <path
        d="M58 39v6M55 42h6"
        className="stroke-emerald-700"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EmptyCatalogueIllustration() {
  return (
    <svg
      viewBox="0 0 80 64"
      fill="none"
      className="h-14 w-16"
      aria-hidden="true"
    >
      <rect
        x="14"
        y="10"
        width="52"
        height="44"
        rx="5"
        className="fill-white stroke-slate-300"
        strokeWidth="1.5"
      />
      <path
        d="M24 22h32M24 31h24M24 40h18"
        className="stroke-slate-300"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle
        cx="56"
        cy="42"
        r="10"
        className="fill-emerald-50 stroke-emerald-700"
        strokeWidth="1.5"
      />
      <path
        d="M52.5 42l2.5 2.5 4.5-5"
        className="stroke-emerald-700"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EmptyInventoryIllustration() {
  return (
    <svg
      viewBox="0 0 80 64"
      fill="none"
      className="h-14 w-16"
      aria-hidden="true"
    >
      <rect
        x="12"
        y="32"
        width="24"
        height="22"
        rx="3"
        className="fill-slate-100 stroke-slate-300"
        strokeWidth="1.5"
      />
      <rect
        x="44"
        y="32"
        width="24"
        height="22"
        rx="3"
        className="fill-white stroke-slate-300"
        strokeWidth="1.5"
      />
      <rect
        x="28"
        y="10"
        width="24"
        height="22"
        rx="3"
        className="fill-emerald-50 stroke-emerald-700"
        strokeWidth="1.5"
      />
      <path
        d="M40 17v8M36 21h8"
        className="stroke-emerald-700"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EmptyConnectionsIllustration() {
  return (
    <svg
      viewBox="0 0 80 64"
      fill="none"
      className="h-14 w-16"
      aria-hidden="true"
    >
      <circle
        cx="22"
        cy="32"
        r="11"
        className="fill-slate-100 stroke-slate-300"
        strokeWidth="1.5"
      />
      <circle
        cx="58"
        cy="32"
        r="11"
        className="fill-emerald-50 stroke-emerald-700"
        strokeWidth="1.5"
      />
      <path
        d="M33 32h14"
        className="stroke-slate-300"
        strokeWidth="1.6"
        strokeDasharray="3 3"
        strokeLinecap="round"
      />
      <circle cx="22" cy="30" r="3" className="fill-slate-300" />
      <path
        d="M17 38a6 6 0 0 1 10 0"
        className="stroke-slate-300"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M54 32h8M58 28v8"
        className="stroke-emerald-700"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EyeIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

export function EyeOffIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M10.6 5.6A11.4 11.4 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a17.5 17.5 0 0 1-3.3 4.2" />
      <path d="M6.4 7.7C3.7 9.5 2 12 2 12s3.8 6.5 10 6.5c1.5 0 2.9-.3 4.1-.8" />
      <path d="M14.1 14.1a2.8 2.8 0 0 1-4.2-3.9" />
      <path d="M3 3l18 18" />
    </svg>
  );
}

export function LockIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function LogoutIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export function ShieldCheckIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3l7.5 3v5.5c0 5-3.2 8.7-7.5 10-4.3-1.3-7.5-5-7.5-10V6L12 3z" />
      <path d="M9 12l2.1 2.1 4-4.2" />
    </svg>
  );
}

export function PhoneIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="6.5" y="2.5" width="11" height="19" rx="2" />
      <path d="M11 18.5h2" />
    </svg>
  );
}

export function MailIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M4 7l8 6 8-6" />
    </svg>
  );
}
