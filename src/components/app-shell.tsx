"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useNammaShop } from "@/context/nammashop-context";
import { useAuth } from "@/context/auth-context";
import {
  AlertCircleIcon,
  BellIcon,
  BoxesIcon,
  BuildingIcon,
  CartIcon,
  CheckCircleIcon,
  CloseIcon,
  HomeIcon,
  LedgerIcon,
  LockIcon,
  LogoutIcon,
  MapPinIcon,
  MenuIcon,
  NammaShopLogo,
  OrdersIcon,
  PackageIcon,
  ShieldCheckIcon,
  StoreIcon,
  SwitchIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { AppNotification, UserRole } from "@/types/nammashop";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  section: "platform" | "buyer" | "shopkeeper";
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/",
    icon: <HomeIcon className="h-4 w-4" />,
    section: "platform",
  },
  {
    label: "Notifications",
    href: "/notifications",
    icon: <BellIcon className="h-4 w-4" />,
    section: "platform",
  },
  {
    label: "Buyer Portal",
    href: "/buyer",
    icon: <BuildingIcon className="h-4 w-4" />,
    section: "buyer",
  },
  {
    label: "Nearby Shops",
    href: "/buyer/nearby-shops",
    icon: <MapPinIcon className="h-4 w-4" />,
    section: "buyer",
  },
  {
    label: "Product Catalogue",
    href: "/buyer/catalogue",
    icon: <PackageIcon className="h-4 w-4" />,
    section: "buyer",
  },
  {
    label: "Branch Carts",
    href: "/buyer/cart",
    icon: <CartIcon className="h-4 w-4" />,
    section: "buyer",
  },
  {
    label: "Orders",
    href: "/buyer/orders",
    icon: <OrdersIcon className="h-4 w-4" />,
    section: "buyer",
  },
  {
    label: "Shopkeeper Portal",
    href: "/shopkeeper",
    icon: <StoreIcon className="h-4 w-4" />,
    section: "shopkeeper",
  },
  {
    label: "Product Management",
    href: "/shopkeeper/products",
    icon: <PackageIcon className="h-4 w-4" />,
    section: "shopkeeper",
  },
  {
    label: "Inventory Overview",
    href: "/shopkeeper/inventory",
    icon: <BoxesIcon className="h-4 w-4" />,
    section: "shopkeeper",
  },
  {
    label: "Orders",
    href: "/shopkeeper/orders",
    icon: <OrdersIcon className="h-4 w-4" />,
    section: "shopkeeper",
  },
  {
    label: "Monthly Ledger",
    href: "/shopkeeper/ledger",
    icon: <LedgerIcon className="h-4 w-4" />,
    section: "shopkeeper",
  },
];

function getPageMeta(pathname: string): { title: string; subtitle: string } {
  switch (pathname) {
    case "/notifications":
      return {
        title: "Notifications",
        subtitle:
          "In-app updates for branch orders, pickup readiness, cancellations, and product requests",
      };
    case "/buyer":
      return {
        title: "Buyer Portal",
        subtitle:
          "Manage business locations, connect with trusted shops and browse products",
      };
    case "/buyer/nearby-shops":
      return {
        title: "Nearby Shops",
        subtitle:
          "Discover registered NammaShop branches near you on an interactive map",
      };
    case "/buyer/catalogue":
      return {
        title: "Product Catalogue",
        subtitle:
          "Browse shop-specific wholesale pricing and branch availability",
      };
    case "/buyer/cart":
      return {
        title: "Branch Carts",
        subtitle:
          "Review branch-specific carts, stock availability, and place pickup orders",
      };
    case "/buyer/orders":
      return {
        title: "Buyer Order History",
        subtitle:
          "Track branch pickup orders, pickup codes, and completed history",
      };
    case "/shopkeeper":
      return {
        title: "Shopkeeper Portal",
        subtitle: "Manage shops, products, prices and inventory",
      };
    case "/shopkeeper/products":
      return {
        title: "Product Management",
        subtitle:
          "Create and maintain branch-level SKUs, prices and pack sizes",
      };
    case "/shopkeeper/inventory":
      return {
        title: "Inventory Overview",
        subtitle: "Monitor branch stock quantities and reorder thresholds",
      };
    case "/shopkeeper/orders":
      return {
        title: "Shopkeeper Orders",
        subtitle:
          "Confirm incoming branch orders, manage readiness, and verify pickups",
      };
    case "/shopkeeper/ledger":
      return {
        title: "Monthly Ledger",
        subtitle:
          "Accept completed buyer orders into your monthly credit ledger and track settlements",
      };
    default:
      return {
        title: "NammaShop Overview",
        subtitle:
          "Connecting local buyers and businesses with trusted grocery and provision shops",
      };
  }
}

function formatRelativeTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function NotificationBellMenu({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const {
    activeRole,
    setActiveRole,
    locations,
    selectedLocationId,
    setSelectedLocationId,
    shops,
    activeShopId,
    setActiveShopId,
    activeNotifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    setFocusedOrderId,
    setFocusedLedgerEntryId,
    setFocusedRequestId,
  } = useNammaShop();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const activeLocation =
    locations.find((l) => l.id === selectedLocationId) ?? locations[0] ?? null;
  const activeShop =
    shops.find((s) => s.id === activeShopId) ?? shops[0] ?? null;

  const recipientScopeLabel =
    activeRole === "buyer"
      ? activeLocation
        ? `Buyer · ${activeLocation.name}`
        : "Buyer Inbox"
      : activeShop
      ? `Shopkeeper · ${activeShop.name}`
      : "Shopkeeper Inbox";

  const handleNotificationClick = (item: AppNotification) => {
    markNotificationRead(item.id);
    setOpen(false);

    if (item.relatedLedgerEntryId) {
      if (item.recipientType === "shopkeeper") {
        setActiveRole("shopkeeper");
        setActiveShopId(item.recipientId);
        setFocusedLedgerEntryId(item.relatedLedgerEntryId);
        router.push("/shopkeeper/ledger");
      } else {
        setActiveRole("buyer");
        setSelectedLocationId(item.recipientId);
        setFocusedOrderId(item.relatedOrderId ?? null);
        router.push("/buyer/orders");
      }
      return;
    }

    if (item.relatedOrderId) {
      if (item.recipientType === "buyer") {
        setActiveRole("buyer");
        setSelectedLocationId(item.recipientId);
        setFocusedOrderId(item.relatedOrderId);
        router.push("/buyer/orders");
      } else {
        setActiveRole("shopkeeper");
        setActiveShopId(item.recipientId);
        setFocusedOrderId(item.relatedOrderId);
        router.push("/shopkeeper/orders");
      }
      return;
    }

    if (item.relatedRequestId) {
      if (item.recipientType === "shopkeeper") {
        setActiveShopId(item.recipientId);
      }
      setActiveRole("shopkeeper");
      setFocusedRequestId(item.relatedRequestId);
      router.push("/shopkeeper/products#product-requests");
      return;
    }

    router.push("/notifications");
  };

  const recentItems = activeNotifications.slice(0, 6);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open notifications"
        aria-expanded={open}
        className={`relative inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-900 ${
          compact ? "h-8 w-8" : "h-8 w-8 sm:h-8 sm:w-8"
        }`}
      >
        <BellIcon className="h-4 w-4 text-slate-700" />
        {unreadNotificationCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex min-w-4 items-center justify-center rounded-full bg-emerald-800 px-1 py-0.5 text-[10px] leading-none font-semibold text-white tabular-nums ring-2 ring-white">
            {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications dropdown"
          className={
            compact
              ? "fixed inset-x-3 top-14 z-50 mx-auto max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
              : "absolute right-0 z-50 mt-2 w-96 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
          }
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900">
                Notifications
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {recipientScopeLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              disabled={unreadNotificationCount === 0}
              className="shrink-0 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              Mark all read
            </button>
          </div>

          {recentItems.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-xs font-medium text-slate-700">
                No notifications yet
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Order and request updates for this account will show here.
              </p>
            </div>
          ) : (
            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {recentItems.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-start gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-slate-50 ${
                    item.isRead ? "bg-white" : "bg-emerald-50/40"
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      item.isRead ? "bg-slate-200" : "bg-emerald-700"
                    }`}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-xs font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                      {item.message}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </button>
                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(item.id)}
                      className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 hover:bg-emerald-100/70"
                      title="Mark as read"
                    >
                      Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-slate-100 bg-slate-50/60 px-3.5 py-2 text-center">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-900"
            >
              View All Notifications ({activeNotifications.length}) →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    isHydrated,
    isAuthenticated,
    hasDualRoles,
    hasRole,
    logout,
    setActivePortal,
  } = useAuth();
  const {
    activeRole,
    setActiveRole,
    locations,
    selectedLocationId,
    shops,
    activeShopId,
    carts,
    orders,
    monthlyLedgerEntries,
    unreadNotificationCount,
    notification,
    dismissNotification,
  } = useNammaShop();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAuthPage = pathname === "/login" || pathname === "/register";
  const isBuyerRoute = pathname.startsWith("/buyer");
  const isShopkeeperRoute = pathname.startsWith("/shopkeeper");
  const isProtectedRoute =
    isBuyerRoute || isShopkeeperRoute || pathname === "/notifications";

  const activeLocationId = selectedLocationId ?? locations[0]?.id ?? null;
  const resolvedActiveShopId = activeShopId ?? shops[0]?.id ?? null;

  const totalCartItemsCount = (
    activeLocationId
      ? carts.filter((c) => c.locationId === activeLocationId)
      : carts
  ).reduce((sum, c) => sum + c.items.length, 0);

  const buyerOpenOrdersCount = activeLocationId
    ? orders.filter(
        (o) =>
          o.locationId === activeLocationId &&
          o.status !== "completed" &&
          o.status !== "cancelled"
      ).length
    : 0;

  const shopkeeperPendingOrdersCount = resolvedActiveShopId
    ? orders.filter(
        (o) =>
          o.shopId === resolvedActiveShopId &&
          o.status === "pending_confirmation"
      ).length
    : 0;

  const shopkeeperPendingLedgerCount = resolvedActiveShopId
    ? monthlyLedgerEntries.filter(
        (e) =>
          e.shopId === resolvedActiveShopId && e.status === "pending"
      ).length
    : 0;

  useEffect(() => {
    if (!isHydrated || isAuthPage) return;
    if (isProtectedRoute && !isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [
    isHydrated,
    isAuthPage,
    isProtectedRoute,
    isAuthenticated,
    pathname,
    router,
  ]);

  useEffect(() => {
    if (!isHydrated || !isAuthenticated || !user) return;
    if (isBuyerRoute && hasRole("buyer")) {
      setActiveRole("buyer");
      setActivePortal("buyer");
    } else if (isShopkeeperRoute && hasRole("shopkeeper")) {
      setActiveRole("shopkeeper");
      setActivePortal("shopkeeper");
    } else if (!hasRole(activeRole)) {
      setActiveRole(user.primaryRole);
      setActivePortal(user.primaryRole);
    }
  }, [
    isHydrated,
    isAuthenticated,
    user,
    isBuyerRoute,
    isShopkeeperRoute,
    hasRole,
    activeRole,
    setActiveRole,
    setActivePortal,
  ]);

  const handleRoleSwitch = (role: UserRole) => {
    if (!hasRole(role)) return;
    setActiveRole(role);
    setActivePortal(role);
    setMobileMenuOpen(false);
    router.push(role === "buyer" ? "/buyer" : "/shopkeeper");
  };

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    router.replace("/login");
  };

  if (isAuthPage) {
    return <>{children}</>;
  }

  const pageMeta = getPageMeta(pathname);
  const effectiveRole: UserRole =
    isAuthenticated && user
      ? hasRole(activeRole)
        ? activeRole
        : user.primaryRole
      : activeRole;

  const isRoleBlocked =
    isHydrated &&
    isAuthenticated &&
    ((isBuyerRoute && !hasRole("buyer")) ||
      (isShopkeeperRoute && !hasRole("shopkeeper")));

  const renderNavSection = (title: string, section: NavItem["section"]) => {
    const items = NAV_ITEMS.filter((item) => item.section === section);
    return (
      <div className="space-y-0.5">
        <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </p>
        {items.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                isActive
                  ? "bg-emerald-50/90 text-emerald-900 ring-1 ring-emerald-200/80"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
              }`}
            >
              <span
                className={
                  isActive
                    ? "text-emerald-700"
                    : "text-slate-400 group-hover:text-slate-600"
                }
              >
                {item.icon}
              </span>
              <span className="flex-1">{item.label}</span>
              {item.href === "/notifications" &&
                unreadNotificationCount > 0 && (
                  <span className="rounded-full bg-emerald-800 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                    {unreadNotificationCount}
                  </span>
                )}
              {item.href === "/buyer/cart" && totalCartItemsCount > 0 && (
                <span className="rounded-full bg-emerald-800 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                  {totalCartItemsCount}
                </span>
              )}
              {item.href === "/buyer/orders" && buyerOpenOrdersCount > 0 && (
                <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800 tabular-nums">
                  {buyerOpenOrdersCount}
                </span>
              )}
              {item.href === "/shopkeeper/orders" &&
                shopkeeperPendingOrdersCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 tabular-nums">
                    {shopkeeperPendingOrdersCount}
                  </span>
                )}
              {item.href === "/shopkeeper/ledger" &&
                shopkeeperPendingLedgerCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 tabular-nums">
                    {shopkeeperPendingLedgerCount}
                  </span>
                )}
            </Link>
          );
        })}
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div className="space-y-5 p-3.5">
        <div className="flex items-center justify-between px-1 pt-0.5">
          <Link href="/" onClick={() => setMobileMenuOpen(false)}>
            <NammaShopLogo />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
            aria-label="Close navigation menu"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Portal Switcher (dual-role accounts only) */}
        {isAuthenticated && hasDualRoles && (
          <div className="rounded-lg border border-slate-200/90 bg-slate-50/80 p-2">
            <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Select Portal
            </p>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => handleRoleSwitch("buyer")}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-all ${
                  effectiveRole === "buyer"
                    ? "bg-emerald-800 text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)]"
                    : "text-slate-600 hover:bg-white hover:text-slate-900"
                }`}
              >
                Buyer
              </button>
              <button
                type="button"
                onClick={() => handleRoleSwitch("shopkeeper")}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-all ${
                  effectiveRole === "shopkeeper"
                    ? "bg-emerald-800 text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)]"
                    : "text-slate-600 hover:bg-white hover:text-slate-900"
                }`}
              >
                Shopkeeper
              </button>
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="space-y-4" aria-label="Main navigation">
          {isAuthenticated ? (
            <>
              {renderNavSection("Platform", "platform")}
              {hasRole("buyer") && renderNavSection("Buyer Portal", "buyer")}
              {hasRole("shopkeeper") &&
                renderNavSection("Shopkeeper Portal", "shopkeeper")}
            </>
          ) : (
            <div className="space-y-0.5">
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Platform
              </p>
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                  pathname === "/"
                    ? "bg-emerald-50/90 text-emerald-900 ring-1 ring-emerald-200/80"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
                <span className="text-emerald-700">
                  <HomeIcon className="h-4 w-4" />
                </span>
                <span>Overview</span>
              </Link>
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100/80 hover:text-slate-900"
              >
                <LockIcon className="h-4 w-4 text-slate-400" />
                <span>Sign In</span>
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100/80 hover:text-slate-900"
              >
                <ShieldCheckIcon className="h-4 w-4 text-slate-400" />
                <span>Create Account</span>
              </Link>
            </div>
          )}
        </nav>
      </div>

      {/* Account Footer */}
      <div className="space-y-2.5 border-t border-slate-200/80 p-3.5">
        {isAuthenticated && user ? (
          <div className="space-y-2 rounded-lg border border-slate-200/90 bg-slate-50/70 p-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user.fullName}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {user.email}
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {user.roles.map((r) => (
                <Badge key={r} variant="green">
                  <span className="capitalize">{r}</span>
                </Badge>
              ))}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogoutIcon className="h-3.5 w-3.5" />
              <span>Log Out</span>
            </button>
          </div>
        ) : (
          <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/50 p-2.5">
            <p className="text-[11px] font-semibold text-emerald-950">
              NammaShop
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
              Sign in or create an account to manage buyer locations, shop
              catalogues, and orders.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f8fafc] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-slate-200/90 bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[82vw] overflow-y-auto border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen min-w-0 flex-col lg:pl-60">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/95 backdrop-blur-xs">
          {/* Mobile Header (< lg) */}
          <div className="lg:hidden">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label="Open navigation menu"
                >
                  <MenuIcon className="h-4 w-4" />
                </button>
                <Link href="/" className="min-w-0">
                  <NammaShopLogo showSubtitle={false} />
                </Link>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {isAuthenticated ? (
                  <>
                    <NotificationBellMenu compact />
                    {hasDualRoles && (
                      <button
                        type="button"
                        onClick={() =>
                          handleRoleSwitch(
                            effectiveRole === "buyer" ? "shopkeeper" : "buyer"
                          )
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-900"
                      >
                        <SwitchIcon className="h-3.5 w-3.5 text-emerald-700" />
                        <span>
                          {effectiveRole === "buyer" ? "Shopkeeper" : "Buyer"}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      aria-label="Log out"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      <LogoutIcon className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/register"
                      className="rounded-lg bg-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                    >
                      Register
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-3.5 py-2">
              <h1 className="truncate text-xs font-semibold text-slate-900">
                {pageMeta.title}
              </h1>
              {isAuthenticated ? (
                <Badge variant="green" dot className="shrink-0">
                  {effectiveRole === "buyer"
                    ? "Buyer Portal"
                    : "Shopkeeper Portal"}
                </Badge>
              ) : (
                <Badge variant="outline" className="shrink-0">
                  Sign in required for portals
                </Badge>
              )}
            </div>
          </div>

          {/* Desktop Header (>= lg) */}
          <div className="mx-auto hidden h-14 max-w-6xl items-center justify-between gap-4 px-8 lg:flex">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[15px] font-semibold text-slate-900">
                  {pageMeta.title}
                </h1>
                {isAuthenticated ? (
                  <Badge variant="green" dot>
                    {effectiveRole === "buyer"
                      ? "Buyer Portal"
                      : "Shopkeeper Portal"}
                  </Badge>
                ) : (
                  <Badge variant="outline">Account Access</Badge>
                )}
              </div>
              <p className="truncate text-[11px] text-slate-500">
                {pageMeta.subtitle}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {isAuthenticated && user ? (
                <>
                  <NotificationBellMenu />
                  {hasDualRoles && (
                    <button
                      type="button"
                      onClick={() =>
                        handleRoleSwitch(
                          effectiveRole === "buyer" ? "shopkeeper" : "buyer"
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-900"
                    >
                      <SwitchIcon className="h-3.5 w-3.5 text-emerald-700" />
                      <span>
                        Switch to{" "}
                        {effectiveRole === "buyer"
                          ? "Shopkeeper Portal"
                          : "Buyer Portal"}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <LogoutIcon className="h-3.5 w-3.5" />
                    <span>Log Out</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-slate-50"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-lg bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
                  >
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Global Status Notification */}
        {notification && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed top-24 right-3 left-3 z-50 sm:top-16 sm:right-6 sm:left-auto sm:w-96"
          >
            <div
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-lg ${
                notification.type === "error"
                  ? "border-red-200 bg-red-50 text-red-900"
                  : "border-emerald-200 bg-emerald-50 text-emerald-950"
              }`}
            >
              {notification.type === "error" ? (
                <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              ) : (
                <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              )}
              <p className="flex-1 text-xs font-medium leading-relaxed">
                {notification.message}
              </p>
              <button
                type="button"
                onClick={dismissNotification}
                className="shrink-0 rounded p-0.5 opacity-60 hover:opacity-100"
                aria-label="Dismiss notification"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-3.5 py-5 sm:px-6 sm:py-6 lg:px-8">
          {isProtectedRoute && !isHydrated ? (
            <div className="relative">
              <div className="flex min-h-[50vh] items-center justify-center">
                <div className="rounded-xl border border-slate-200 bg-white px-6 py-5 text-center shadow-xs">
                  <p className="text-xs font-semibold text-slate-800">
                    Verifying session...
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Sign in is required to access NammaShop portals.
                  </p>
                </div>
              </div>
              {/* Keep segment mounted during SSR/prefetch so Next.js instant navigation validation succeeds without exposing protected data */}
              <div
                aria-hidden="true"
                className="pointer-events-none h-0 overflow-hidden opacity-0 select-none"
              >
                {children}
              </div>
            </div>
          ) : isProtectedRoute && !isAuthenticated ? (
            <div className="flex min-h-[50vh] items-center justify-center">
              <div className="rounded-xl border border-slate-200 bg-white px-6 py-5 text-center shadow-xs">
                <p className="text-xs font-semibold text-slate-800">
                  Verifying session...
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Sign in is required to access NammaShop portals.
                </p>
              </div>
            </div>
          ) : isRoleBlocked && user ? (
            <div className="mx-auto max-w-md py-10">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-700">
                  <LockIcon className="h-5 w-5" />
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  Portal Access Restricted
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {isBuyerRoute
                    ? "Your account is signed in as a Shopkeeper. Buyer Portal routes require Buyer account access."
                    : "Your account is signed in as a Buyer. Shopkeeper Portal routes require Shopkeeper account access."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <Link
                    href={
                      user.primaryRole === "shopkeeper"
                        ? "/shopkeeper"
                        : "/buyer"
                    }
                    className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                  >
                    Go to{" "}
                    {user.primaryRole === "shopkeeper"
                      ? "Shopkeeper Portal"
                      : "Buyer Portal"}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Sign In with Another Account
                  </button>
                </div>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
