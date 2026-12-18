"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useNammaShop } from "@/context/nammashop-context";
import { useAuth } from "@/context/auth-context";
import {
  ArrowRightIcon,
  BoxesIcon,
  BuildingIcon,
  EmptyLocationIllustration,
  EmptyShopIllustration,
  LockIcon,
  MapPinIcon,
  StoreIcon,
} from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { getStockStatus } from "@/types/nammashop";

export function HomeOverview() {
  const router = useRouter();
  const { user, isAuthenticated, hasRole } = useAuth();
  const {
    locations,
    shops,
    branches,
    shopProducts,
    resolvedInventory,
    setActiveRole,
    setSelectedLocationId,
    setActiveShopId,
  } = useNammaShop();

  const canAccessBuyer = isAuthenticated && hasRole("buyer");
  const canAccessShopkeeper = isAuthenticated && hasRole("shopkeeper");

  const ownedShopIds = new Set(shops.map((s) => s.id));
  const inStockCount = resolvedInventory.filter(
    (p) =>
      ownedShopIds.has(p.shopId) &&
      getStockStatus(p.stockQuantity, p.reorderThreshold) === "In Stock"
  ).length;

  const uniqueConnectedShopIds = new Set(
    locations.flatMap((l) => l.connectedShopIds)
  );

  const openBuyerPortal = () => {
    if (!isAuthenticated) {
      router.push("/login?next=%2Fbuyer");
      return;
    }
    setActiveRole("buyer");
    router.push("/buyer");
  };

  const openShopkeeperPortal = () => {
    if (!isAuthenticated) {
      router.push("/login?next=%2Fshopkeeper");
      return;
    }
    setActiveRole("shopkeeper");
    router.push("/shopkeeper");
  };

  return (
    <div className="space-y-6">
      {/* Platform Entry Header */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2">
            <Badge variant="green" dot>
              Local &amp; Business Provisions Platform
            </Badge>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
              Grocery and provision supply for local buyers and businesses
            </h2>
            <p className="text-[13px] leading-relaxed text-slate-600">
              NammaShop connects local residents, households, PGs, hostels,
              offices, and businesses with trusted local grocery and provision
              shops across every location.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {!isAuthenticated ? (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
                >
                  <LockIcon className="h-3.5 w-3.5" />
                  <span>Sign In</span>
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <span>Create Account</span>
                  <ArrowRightIcon className="h-3.5 w-3.5 text-emerald-700" />
                </Link>
              </>
            ) : (
              <>
                {canAccessBuyer && (
                  <button
                    type="button"
                    onClick={openBuyerPortal}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
                  >
                    <BuildingIcon className="h-3.5 w-3.5" />
                    <span>Open Buyer Portal</span>
                  </button>
                )}
                {canAccessShopkeeper && (
                  <button
                    type="button"
                    onClick={openShopkeeperPortal}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300 hover:bg-slate-50"
                  >
                    <StoreIcon className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Open Shopkeeper Portal</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Role Selection Portals */}
      <section aria-label="Portal selection" className="grid gap-4 md:grid-cols-2">
        {/* Buyer Portal Card */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300/90">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-emerald-700">
                <BuildingIcon className="h-4 w-4" />
              </div>
              <Badge variant="neutral">For Local &amp; Business Buyers</Badge>
            </div>
            <h3 className="mt-3.5 text-sm font-semibold text-slate-900">
              Buyer Portal
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Manage business locations, connect with trusted shops and browse
              products.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-xs">
              <div>
                <span className="text-slate-500">Business Locations</span>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {locations.length}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Connected Shops</span>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {uniqueConnectedShopIds.size}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
            {!isAuthenticated ? (
              <Link
                href="/login?next=%2Fbuyer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
              >
                <span>Sign In as Buyer</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            ) : canAccessBuyer ? (
              <>
                <button
                  type="button"
                  onClick={openBuyerPortal}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                >
                  <span>Enter Buyer Portal</span>
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </button>
                <Link
                  href="/buyer/catalogue"
                  onClick={() => setActiveRole("buyer")}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Catalogue
                </Link>
              </>
            ) : (
              <span className="text-xs font-medium text-slate-500">
                Signed in as {user?.primaryRole === "shopkeeper" ? "Shopkeeper" : "Account"} · Buyer portal restricted
              </span>
            )}
          </div>
        </div>

        {/* Shopkeeper Portal Card */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300/90">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-emerald-700">
                <StoreIcon className="h-4 w-4" />
              </div>
              <Badge variant="neutral">For Provision Shops</Badge>
            </div>
            <h3 className="mt-3.5 text-sm font-semibold text-slate-900">
              Shopkeeper Portal
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Manage shops, products, prices and inventory.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-xs">
              <div>
                <span className="text-slate-500">Registered Shops</span>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {shops.length}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Catalogue SKUs</span>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {shopProducts.length}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
            {!isAuthenticated ? (
              <Link
                href="/login?next=%2Fshopkeeper"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
              >
                <span>Sign In as Shopkeeper</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            ) : canAccessShopkeeper ? (
              <>
                <button
                  type="button"
                  onClick={openShopkeeperPortal}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                >
                  <span>Enter Shopkeeper Portal</span>
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </button>
                <Link
                  href="/shopkeeper/inventory"
                  onClick={() => setActiveRole("shopkeeper")}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Inventory
                </Link>
              </>
            ) : (
              <span className="text-xs font-medium text-slate-500">
                Signed in as Buyer · Shopkeeper portal restricted
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Platform Totals */}
      <section
        aria-label="Platform summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          label="Business Locations"
          value={locations.length}
          helper={
            locations.length === 0
              ? "Add your first business location"
              : "Active buyer properties"
          }
          icon={<BuildingIcon className="h-4 w-4" />}
          accent="green"
        />
        <StatCard
          label="Registered Shops"
          value={shops.length}
          helper={
            shops.length === 0
              ? "Register your first shop"
              : "Active provision stores"
          }
          icon={<StoreIcon className="h-4 w-4" />}
          accent="green"
        />
        <StatCard
          label="Shop Branches"
          value={branches.length}
          helper={
            branches.length === 0
              ? "Created per registered shop"
              : "Wholesale store branches"
          }
          icon={<MapPinIcon className="h-4 w-4" />}
          accent="slate"
        />
        <StatCard
          label="Catalogue Products"
          value={shopProducts.length}
          helper={
            shopProducts.length === 0
              ? "Add your first product"
              : `${inStockCount} branch listings in stock`
          }
          icon={<BoxesIcon className="h-4 w-4" />}
          accent="green"
        />
      </section>

      {/* Account Summary Snapshots (shown only to signed-in users for permitted roles) */}
      {isAuthenticated && (
      <section className="grid gap-5 lg:grid-cols-2">
        {/* Buyer Locations Snapshot */}
        {canAccessBuyer && (
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Business Locations
              </h3>
              <p className="text-xs text-slate-500">
                Properties managed under the Buyer Portal
              </p>
            </div>
            <Link
              href="/buyer"
              onClick={() => setActiveRole("buyer")}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Open Buyer Portal →
            </Link>
          </div>

          {locations.length === 0 ? (
            <div className="p-4">
              <EmptyState
                compact
                illustration={<EmptyLocationIllustration />}
                title="Add your first business location."
                description="Set up your home, PG, hostel, office, or business location to start connecting with local provision shops."
                action={
                  <button
                    type="button"
                    onClick={openBuyerPortal}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                  >
                    <span>Go to Buyer Portal</span>
                  </button>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {locations.map((loc) => (
                <div
                  key={loc.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {loc.name}
                      </p>
                      <Badge variant="outline">{loc.businessType}</Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {loc.area} · {loc.connectedShopIds.length} connected{" "}
                      {loc.connectedShopIds.length === 1 ? "shop" : "shops"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLocationId(loc.id);
                      openBuyerPortal();
                    }}
                    className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {/* Registered Shops Snapshot */}
        {canAccessShopkeeper && (
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Provision Shops
              </h3>
              <p className="text-xs text-slate-500">
                Stores managed under the Shopkeeper Portal
              </p>
            </div>
            <Link
              href="/shopkeeper"
              onClick={() => setActiveRole("shopkeeper")}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Open Shopkeeper Portal →
            </Link>
          </div>

          {shops.length === 0 ? (
            <div className="p-4">
              <EmptyState
                compact
                illustration={<EmptyShopIllustration />}
                title="Register your first shop."
                description="Add your grocery or provision store to configure branches, wholesale pricing, and product stock."
                action={
                  <button
                    type="button"
                    onClick={openShopkeeperPortal}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                  >
                    <span>Go to Shopkeeper Portal</span>
                  </button>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {shops.map((shop) => {
                const shopBranchesCount = branches.filter(
                  (b) => b.shopId === shop.id
                ).length;
                const shopSkuCount = shopProducts.filter(
                  (p) => p.shopId === shop.id
                ).length;
                return (
                  <div
                    key={shop.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {shop.name}
                        </p>
                        <Badge variant="neutral">
                          {shopBranchesCount}{" "}
                          {shopBranchesCount === 1 ? "branch" : "branches"}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {shop.area} · {shopSkuCount} SKUs listed
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveShopId(shop.id);
                        openShopkeeperPortal();
                      }}
                      className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                    >
                      Manage
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}
      </section>
      )}
    </div>
  );
}
