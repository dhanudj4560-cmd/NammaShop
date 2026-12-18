"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useNammaShop } from "@/context/nammashop-context";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  CloseIcon,
  EmptyShopIllustration,
  MapPinIcon,
  PackageIcon,
  SearchIcon,
  StoreIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import {
  calculateDistanceKm,
  formatApproximateDistance,
  GeoPoint,
} from "@/lib/geo";
import type { DiscoverableShopBranch } from "@/types/nammashop";

const NearbyShopsMap = dynamic(
  () => import("@/components/map/nearby-shops-map"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[340px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 sm:h-[420px]">
        Loading interactive map...
      </div>
    ),
  }
);

type LocationPermissionState =
  | "idle"
  | "requesting"
  | "granted"
  | "denied"
  | "unavailable"
  | "error";

interface EnrichedDiscoverableBranch extends DiscoverableShopBranch {
  distanceKm: number | null;
  isConnected: boolean;
}

export function NearbyShops() {
  const router = useRouter();
  const {
    locations,
    selectedLocationId,
    setSelectedLocationId,
    discoverableBranches,
    connectShopToLocation,
    setSelectedCatalogueShopId,
    setActiveRole,
  } = useNammaShop();

  const [permissionState, setPermissionState] =
    useState<LocationPermissionState>("idle");
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [buyerLocation, setBuyerLocation] = useState<GeoPoint | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [quickViewBranchId, setQuickViewBranchId] = useState<string | null>(
    null
  );
  const [confirmingQuickConnect, setConfirmingQuickConnect] = useState(false);
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
  const [fitAllSignal, setFitAllSignal] = useState(0);
  const [pendingConnectBranch, setPendingConnectBranch] =
    useState<EnrichedDiscoverableBranch | null>(null);

  const activeLocation =
    locations.find((loc) => loc.id === selectedLocationId) ??
    locations[0] ??
    null;

  const connectedShopIdSet = useMemo(
    () => new Set(activeLocation?.connectedShopIds ?? []),
    [activeLocation]
  );

  const requestBuyerLocation = useCallback(() => {
    if (
      typeof window === "undefined" ||
      !("geolocation" in navigator) ||
      !navigator.geolocation
    ) {
      setPermissionState("unavailable");
      setLocationMessage(
        "Browser location services are unavailable. Search by area or shop name to browse registered NammaShop branches."
      );
      return;
    }

    setPermissionState("requesting");
    setLocationMessage(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setBuyerLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setPermissionState("granted");
        setLocationMessage(null);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setPermissionState("denied");
          setLocationMessage(
            "Location permission was denied. Browse registered shops below or filter by your area."
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setPermissionState("unavailable");
          setLocationMessage(
            "Current GPS/network position is unavailable. You can still search registered branches by area."
          );
        } else {
          setPermissionState("error");
          setLocationMessage(
            "Unable to fetch your location right now. You can retry or search branches by area."
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }, []);

  // Request buyer location permission only when Nearby Shops is opened
  useEffect(() => {
    setActiveRole("buyer");
    const timer = window.setTimeout(() => {
      requestBuyerLocation();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [requestBuyerLocation, setActiveRole]);

  const availableAreas = useMemo(() => {
    const areas = new Set<string>();
    for (const branch of discoverableBranches) {
      const cleanArea = branch.area.trim();
      if (cleanArea) areas.add(cleanArea);
    }
    return Array.from(areas).sort((a, b) => a.localeCompare(b));
  }, [discoverableBranches]);

  const enrichedBranches = useMemo<EnrichedDiscoverableBranch[]>(() => {
    return discoverableBranches
      .map((branch) => {
        const distanceKm =
          buyerLocation &&
          branch.hasCoordinates &&
          typeof branch.latitude === "number" &&
          typeof branch.longitude === "number"
            ? calculateDistanceKm(buyerLocation, {
                latitude: branch.latitude,
                longitude: branch.longitude,
              })
            : null;

        return {
          ...branch,
          distanceKm,
          isConnected: connectedShopIdSet.has(branch.shopId),
        };
      })
      .sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        if (a.distanceKm !== null) return -1;
        if (b.distanceKm !== null) return 1;
        if (a.isConnected !== b.isConnected) return a.isConnected ? -1 : 1;
        return a.shopName.localeCompare(b.shopName);
      });
  }, [discoverableBranches, buyerLocation, connectedShopIdSet]);

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedBranches.filter((branch) => {
      if (areaFilter !== "all" && branch.area !== areaFilter) {
        return false;
      }
      if (!q) return true;
      return (
        branch.shopName.toLowerCase().includes(q) ||
        branch.branchName.toLowerCase().includes(q) ||
        branch.area.toLowerCase().includes(q) ||
        branch.address.toLowerCase().includes(q) ||
        (branch.city ?? "").toLowerCase().includes(q) ||
        (branch.pinCode ?? "").toLowerCase().includes(q) ||
        branch.branchCode.toLowerCase().includes(q)
      );
    });
  }, [enrichedBranches, areaFilter, searchQuery]);

  const mappedBranches = useMemo(
    () =>
      filteredBranches.filter(
        (b): b is EnrichedDiscoverableBranch & { latitude: number; longitude: number } =>
          b.hasCoordinates &&
          typeof b.latitude === "number" &&
          typeof b.longitude === "number"
      ),
    [filteredBranches]
  );

  const selectedBranch = useMemo(() => {
    if (!selectedBranchId) return null;
    return filteredBranches.find((b) => b.branchId === selectedBranchId) ?? null;
  }, [selectedBranchId, filteredBranches]);

  const quickViewBranch = useMemo(() => {
    if (!quickViewBranchId) return null;
    return (
      enrichedBranches.find((b) => b.branchId === quickViewBranchId) ?? null
    );
  }, [quickViewBranchId, enrichedBranches]);

  const handleOpenCatalogueAction = (branch: EnrichedDiscoverableBranch) => {
    if (branch.isConnected) {
      setSelectedCatalogueShopId(branch.shopId);
      setActiveRole("buyer");
      router.push("/buyer/catalogue");
      return;
    }
    setPendingConnectBranch(branch);
  };

  const handleConfirmConnectAndView = () => {
    if (!pendingConnectBranch || !activeLocation) return;
    const res = connectShopToLocation(
      activeLocation.id,
      pendingConnectBranch.shopId
    );
    if (!res.ok) return;
    setSelectedCatalogueShopId(pendingConnectBranch.shopId);
    setActiveRole("buyer");
    setPendingConnectBranch(null);
    router.push("/buyer/catalogue");
  };

  const unpinnedCount = filteredBranches.length - mappedBranches.length;

  return (
    <div className="space-y-5">
      {/* Header & Location Control Bar */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Registered NammaShop Branches
              </h2>
              <Badge variant="green" dot>
                {discoverableBranches.length}{" "}
                {discoverableBranches.length === 1 ? "branch" : "branches"}{" "}
                registered
              </Badge>
              {permissionState === "granted" && (
                <Badge variant="outline">Using your current location</Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Explore active provision shops registered on NammaShop.{" "}
              {mappedBranches.length > 0
                ? `${mappedBranches.length} branch ${
                    mappedBranches.length === 1 ? "pin" : "pins"
                  } shown on the map.`
                : "Branches without map coordinates appear in the list."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {locations.length > 0 && activeLocation && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500">
                  Buyer location:
                </span>
                <select
                  value={activeLocation.id}
                  onChange={(e) => setSelectedLocationId(e.target.value)}
                  aria-label="Active buyer location"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} ({loc.area})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={requestBuyerLocation}
              disabled={permissionState === "requesting"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition-colors hover:border-emerald-300 hover:bg-emerald-100/70 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <MapPinIcon className="h-3.5 w-3.5 text-emerald-700" />
              <span>
                {permissionState === "requesting"
                  ? "Locating..."
                  : permissionState === "granted"
                  ? "Refresh My Location"
                  : "Use My Location"}
              </span>
            </button>
          </div>
        </div>

        {/* Permission Denied / Unavailable Fallback Banner */}
        {locationMessage && (
          <div className="mt-3 flex flex-col justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 sm:flex-row sm:items-center">
            <p>{locationMessage}</p>
            {permissionState !== "unavailable" && (
              <button
                type="button"
                onClick={requestBuyerLocation}
                className="shrink-0 self-start rounded-md border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100/60 sm:self-auto"
              >
                Try Location Again
              </button>
            )}
          </div>
        )}

        {/* Search & Area Filter */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by shop name, branch, or area..."
              aria-label="Search registered shops by name or area"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="nearby-area-filter"
              className="shrink-0 text-xs font-medium text-slate-600"
            >
              Area:
            </label>
            <select
              id="nearby-area-filter"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none sm:w-48"
            >
              <option value="all">All areas ({discoverableBranches.length})</option>
              {availableAreas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {discoverableBranches.length === 0 ? (
        <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <EmptyState
            illustration={<EmptyShopIllustration />}
            title="No discoverable shop pins available yet"
            description="Only active, registered NammaShop branches with discovery enabled appear here. If you registered a shop, make sure the branch is active, Show on Nearby Shops map is turned on, and GPS or map pin coordinates are saved in the Shopkeeper Portal."
            action={
              <Link
                href="/shopkeeper"
                onClick={() => setActiveRole("shopkeeper")}
                className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
              >
                Open Shopkeeper Portal
              </Link>
            }
            secondaryAction={
              <Link
                href="/buyer"
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back to Buyer Portal
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {/* Mobile Map / List Switcher */}
          <div className="flex items-center justify-between gap-2 lg:hidden">
            <div className="inline-flex w-full rounded-lg border border-slate-200 bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <button
                type="button"
                onClick={() => setMobileView("map")}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mobileView === "map"
                    ? "bg-emerald-800 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Map ({mappedBranches.length} pins)
              </button>
              <button
                type="button"
                onClick={() => setMobileView("list")}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mobileView === "list"
                    ? "bg-emerald-800 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                List ({filteredBranches.length})
              </button>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Interactive Map + Selected Shop Card */}
            <div
              className={`space-y-4 lg:col-span-7 ${
                mobileView === "map" ? "block" : "hidden lg:block"
              }`}
            >
              <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                {mappedBranches.length === 0 && (
                  <div className="flex flex-col justify-between gap-2 border-b border-amber-200/80 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center">
                    <div className="space-y-0.5">
                      <p className="font-semibold">
                        No shop markers are visible on the map yet
                      </p>
                      <p className="text-[11px] leading-relaxed text-amber-900">
                        Registered branches exist, but none matching your filter
                        have saved GPS/map coordinates yet (street addresses alone
                        do not plot a pin). Shopkeepers can edit their branch in
                        Shopkeeper Portal and use GPS or the map picker.
                      </p>
                    </div>
                    <Link
                      href="/shopkeeper"
                      onClick={() => setActiveRole("shopkeeper")}
                      className="shrink-0 self-start rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100/60 sm:self-auto"
                    >
                      Add Branch Location →
                    </Link>
                  </div>
                )}

                <NearbyShopsMap
                  branches={mappedBranches.map((b) => ({
                    branchId: b.branchId,
                    shopName: b.shopName,
                    branchName: b.branchName,
                    area: b.area,
                    latitude: b.latitude,
                    longitude: b.longitude,
                    isConnected: b.isConnected,
                  }))}
                  buyerLocation={buyerLocation}
                  selectedBranchId={selectedBranchId}
                  onSelectBranch={(branchId) => {
                    setSelectedBranchId(branchId);
                  }}
                  onDoubleTapBranch={(branchId) => {
                    setSelectedBranchId(branchId);
                    setConfirmingQuickConnect(false);
                    setQuickViewBranchId(branchId);
                  }}
                  isVisible={mobileView === "map"}
                  fitAllSignal={fitAllSignal}
                  className="h-[320px] w-full sm:h-[430px]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white px-4 py-2.5 text-[11px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-700" />
                      Connected shop
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-900" />
                      Registered shop
                    </span>
                    {buyerLocation && (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                        Your location
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    {mappedBranches.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBranchId(null);
                          setFitAllSignal((n) => n + 1);
                        }}
                        className="font-semibold text-emerald-700 hover:text-emerald-800"
                      >
                        Fit all shop pins
                      </button>
                    )}
                    <span className="hidden sm:inline">
                      Tap pin to preview · Double-tap pin for quick connect /
                      catalogue
                    </span>
                  </div>
                </div>
              </div>

              {/* Selected Branch Information Card */}
              {selectedBranch ? (
                <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-[0_2px_8px_rgba(6,78,59,0.06)] sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 sm:text-base">
                          {selectedBranch.shopName}
                        </h3>
                        <Badge variant="neutral">
                          <span className="font-mono">
                            {selectedBranch.branchCode}
                          </span>
                        </Badge>
                        {selectedBranch.isConnected ? (
                          <Badge variant="green" dot>
                            Connected
                          </Badge>
                        ) : (
                          <Badge variant="outline">Registered</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-medium text-emerald-800">
                        {selectedBranch.branchName} · {selectedBranch.area}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedBranchId(null)}
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label="Close branch card"
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 grid gap-2.5 text-xs text-slate-600 sm:grid-cols-2">
                    <div className="flex items-start gap-2">
                      <MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>
                        {selectedBranch.address}
                        {selectedBranch.city ? `, ${selectedBranch.city}` : ""}
                        {selectedBranch.pinCode
                          ? ` - ${selectedBranch.pinCode}`
                          : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StoreIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>Hours: {selectedBranch.operatingHours}</span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        <PackageIcon className="h-3.5 w-3.5 text-slate-400" />
                        {selectedBranch.activeProductCount} active{" "}
                        {selectedBranch.activeProductCount === 1
                          ? "product"
                          : "products"}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-medium text-slate-700">
                        {selectedBranch.distanceKm !== null
                          ? formatApproximateDistance(selectedBranch.distanceKm)
                          : selectedBranch.hasCoordinates
                          ? "Enable location for distance"
                          : "Map pin not added yet"}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenCatalogueAction(selectedBranch)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
                    >
                      <span>
                        {selectedBranch.isConnected
                          ? "Open Catalogue"
                          : "Connect & View Catalogue"}
                      </span>
                      <ArrowRightIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                mappedBranches.length > 0 && (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-500">
                    Select any branch marker on the map or choose a branch from
                    the list to see full address, distance, and catalogue
                    options.
                  </div>
                )
              )}
            </div>

            {/* Searchable Registered Branches List */}
            <div
              className={`lg:col-span-5 ${
                mobileView === "list" ? "block" : "hidden lg:block"
              }`}
            >
              <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Shop Branches ({filteredBranches.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {unpinnedCount > 0
                        ? `${mappedBranches.length} pinned on map · ${unpinnedCount} listed without coordinates`
                        : "Sorted by distance and connection status"}
                    </p>
                  </div>
                </div>

                {filteredBranches.length === 0 ? (
                  <div className="p-6 text-center">
                    <p className="text-sm font-medium text-slate-800">
                      No matching registered branches
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try clearing your area filter or searching another shop
                      name or locality.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setAreaFilter("all");
                      }}
                      className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Reset Search
                    </button>
                  </div>
                ) : (
                  <div className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto">
                    {filteredBranches.map((branch) => {
                      const isSelected = selectedBranchId === branch.branchId;
                      return (
                        <div
                          key={branch.branchId}
                          className={`p-4 transition-colors ${
                            isSelected ? "bg-emerald-50/50" : "hover:bg-slate-50/80"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBranchId(branch.branchId);
                                if (branch.hasCoordinates) {
                                  setMobileView("map");
                                }
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-slate-900">
                                  {branch.shopName}
                                </span>
                                <Badge variant="neutral">
                                  <span className="font-mono">
                                    {branch.branchCode}
                                  </span>
                                </Badge>
                              </div>
                              <p className="mt-0.5 text-xs font-medium text-emerald-800">
                                {branch.branchName} · {branch.area}
                              </p>
                              <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                                {branch.address}
                                {branch.city ? `, ${branch.city}` : ""}
                                {branch.pinCode ? ` - ${branch.pinCode}` : ""}
                              </p>
                            </button>

                            <div className="flex shrink-0 flex-col items-end gap-1">
                              {branch.isConnected ? (
                                <Badge variant="green" dot>
                                  Connected
                                </Badge>
                              ) : (
                                <Badge variant="outline">Registered</Badge>
                              )}
                              {branch.distanceKm !== null ? (
                                <span className="text-[11px] font-semibold text-slate-700 tabular-nums">
                                  {formatApproximateDistance(branch.distanceKm)}
                                </span>
                              ) : !branch.hasCoordinates ? (
                                <span className="text-[11px] text-slate-400">
                                  No map pin
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] text-slate-500">
                              {branch.operatingHours} ·{" "}
                              {branch.activeProductCount} active{" "}
                              {branch.activeProductCount === 1
                                ? "item"
                                : "items"}
                            </span>

                            <div className="flex items-center gap-2">
                              {branch.hasCoordinates && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedBranchId(branch.branchId);
                                    setMobileView("map");
                                  }}
                                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  Locate
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleOpenCatalogueAction(branch)}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-900"
                              >
                                <span>
                                  {branch.isConnected
                                    ? "Open Catalogue"
                                    : "Connect & View Catalogue"}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Double-Tap Shop Quick View & Action Modal */}
      <Modal
        open={Boolean(quickViewBranch)}
        onClose={() => {
          setQuickViewBranchId(null);
          setConfirmingQuickConnect(false);
        }}
        title={quickViewBranch?.shopName ?? "Shop Details"}
        subtitle={
          quickViewBranch
            ? `${quickViewBranch.branchName} · ${quickViewBranch.area}`
            : undefined
        }
      >
        {quickViewBranch && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">
                  <span className="font-mono">{quickViewBranch.branchCode}</span>
                </Badge>
                {quickViewBranch.isConnected ? (
                  <Badge variant="green" dot>
                    Connected
                  </Badge>
                ) : (
                  <Badge variant="outline">Not Connected</Badge>
                )}
              </div>
              <span className="text-xs font-medium text-slate-600">
                {quickViewBranch.distanceKm !== null
                  ? formatApproximateDistance(quickViewBranch.distanceKm)
                  : quickViewBranch.hasCoordinates
                  ? "Registered branch"
                  : "No map pin"}
              </span>
            </div>

            <div className="space-y-2 text-xs text-slate-600">
              <p className="text-slate-700">{quickViewBranch.tagline}</p>
              <div className="flex items-start gap-2">
                <MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  {quickViewBranch.address}
                  {quickViewBranch.city ? `, ${quickViewBranch.city}` : ""}
                  {quickViewBranch.pinCode
                    ? ` - ${quickViewBranch.pinCode}`
                    : ""}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <StoreIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  Hours: {quickViewBranch.operatingHours} · Contact:{" "}
                  {quickViewBranch.phone}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <PackageIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  {quickViewBranch.activeProductCount} active{" "}
                  {quickViewBranch.activeProductCount === 1
                    ? "product"
                    : "products"}{" "}
                  listed
                </span>
              </div>
            </div>

            {!quickViewBranch.isConnected && !activeLocation && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                Add or select a buyer location in the Buyer Portal to connect
                with this shop.
              </div>
            )}

            {!quickViewBranch.isConnected &&
              activeLocation &&
              confirmingQuickConnect && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
                  Confirm connecting{" "}
                  <span className="font-semibold">
                    {quickViewBranch.shopName}
                  </span>{" "}
                  to{" "}
                  <span className="font-semibold">{activeLocation.name}</span>?
                </div>
              )}

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setQuickViewBranchId(null);
                  setConfirmingQuickConnect(false);
                }}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>

              {quickViewBranch.isConnected ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCatalogueShopId(quickViewBranch.shopId);
                    setActiveRole("buyer");
                    setQuickViewBranchId(null);
                    setConfirmingQuickConnect(false);
                    router.push("/buyer/catalogue");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                >
                  <span>Open Catalogue</span>
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </button>
              ) : !activeLocation ? (
                <Link
                  href="/buyer"
                  onClick={() => {
                    setQuickViewBranchId(null);
                    setConfirmingQuickConnect(false);
                  }}
                  className="inline-flex items-center justify-center rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                >
                  Go to Buyer Portal
                </Link>
              ) : confirmingQuickConnect ? (
                <button
                  type="button"
                  onClick={() => {
                    const res = connectShopToLocation(
                      activeLocation.id,
                      quickViewBranch.shopId
                    );
                    if (res.ok) {
                      setConfirmingQuickConnect(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                >
                  <CheckCircleIcon className="h-3.5 w-3.5" />
                  <span>Confirm Connect Shop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingQuickConnect(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                >
                  <span>Connect Shop</span>
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Confirmation Modal Before Connecting to an Unconnected Shop */}
      <Modal
        open={Boolean(pendingConnectBranch)}
        onClose={() => setPendingConnectBranch(null)}
        title="Connect & View Catalogue"
        subtitle="Connect your active buyer location to browse wholesale prices and place orders from this shop."
      >
        {pendingConnectBranch && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  {pendingConnectBranch.shopName}
                </span>
                <Badge variant="neutral">
                  <span className="font-mono">
                    {pendingConnectBranch.branchCode}
                  </span>
                </Badge>
              </div>
              <p className="mt-1 text-slate-600">
                Branch: {pendingConnectBranch.branchName} ({pendingConnectBranch.area})
              </p>
              <p className="mt-0.5 text-slate-500">
                {pendingConnectBranch.address}
              </p>
            </div>

            {activeLocation ? (
              <p className="text-xs leading-relaxed text-slate-600">
                Confirm connecting{" "}
                <span className="font-semibold text-slate-900">
                  {pendingConnectBranch.shopName}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-slate-900">
                  {activeLocation.name}
                </span>{" "}
                and open its product catalogue?
              </p>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                Please create or select a buyer location in the Buyer Portal
                before connecting to a shop.
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setPendingConnectBranch(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              {activeLocation ? (
                <button
                  type="button"
                  onClick={handleConfirmConnectAndView}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                >
                  <CheckCircleIcon className="h-3.5 w-3.5" />
                  <span>Confirm &amp; View Catalogue</span>
                </button>
              ) : (
                <Link
                  href="/buyer"
                  onClick={() => setPendingConnectBranch(null)}
                  className="inline-flex items-center justify-center rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                >
                  Go to Buyer Portal
                </Link>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
