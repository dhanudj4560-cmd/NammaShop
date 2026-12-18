"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useNammaShop } from "@/context/nammashop-context";
import { BUSINESS_TYPES } from "@/data/sample-data";
import {
  ArrowRightIcon,
  BuildingIcon,
  CartIcon,
  EditIcon,
  EmptyCatalogueIllustration,
  EmptyLocationIllustration,
  EmptyShopIllustration,
  LinkIcon,
  MapPinIcon,
  PackageIcon,
  PlusIcon,
  StoreIcon,
  TrashIcon,
} from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { Badge, StockStatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import {
  BusinessLocation,
  BusinessType,
  getStockStatus,
} from "@/types/nammashop";
import { hasValidCoordinates, parseCoordinateInput } from "@/lib/geo";
import { BranchLocationPicker } from "@/components/map/branch-location-picker";

interface LocationFormState {
  name: string;
  businessType: BusinessType;
  address: string;
  area: string;
  city: string;
  pinCode: string;
  contactName: string;
  phone: string;
}

type LocationFormErrors = Partial<Record<keyof LocationFormState, string>>;

interface ConnectShopFormState {
  name: string;
  ownerName: string;
  area: string;
  address: string;
  city: string;
  pinCode: string;
  phone: string;
  pickupHours: string;
  latitude: string;
  longitude: string;
}

type ConnectShopErrors = Partial<Record<keyof ConnectShopFormState, string>>;

const EMPTY_LOCATION_FORM: LocationFormState = {
  name: "",
  businessType: BUSINESS_TYPES[0],
  address: "",
  area: "",
  city: "",
  pinCode: "",
  contactName: "",
  phone: "",
};

const EMPTY_SHOP_FORM: ConnectShopFormState = {
  name: "",
  ownerName: "",
  area: "",
  address: "",
  city: "",
  pinCode: "",
  phone: "",
  pickupHours: "7:00 AM – 8:00 PM",
  latitude: "",
  longitude: "",
};

export function BuyerDashboard() {
  const router = useRouter();
  const {
    locations,
    selectedLocationId,
    setSelectedLocationId,
    addLocation,
    updateLocation,
    deleteLocation,
    toggleShopConnection,
    connectNewShopForBuyer,
    platformShops: shops,
    platformBranches: branches,
    platformShopProducts: shopProducts,
    resolvedInventory,
    resolvedCarts,
    setSelectedCatalogueShopId,
    setActiveRole,
  } = useNammaShop();

  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [editingLocationId, setEditingLocationId] = useState<string | null>(
    null
  );
  const [deletingLocation, setDeletingLocation] =
    useState<BusinessLocation | null>(null);
  const [connectShopOpen, setConnectShopOpen] = useState(false);

  const [locationForm, setLocationForm] =
    useState<LocationFormState>(EMPTY_LOCATION_FORM);
  const [locationErrors, setLocationErrors] = useState<LocationFormErrors>({});
  const [isSubmittingLocation, setIsSubmittingLocation] = useState(false);
  const locationSubmitLock = useRef(false);

  const [shopForm, setShopForm] =
    useState<ConnectShopFormState>(EMPTY_SHOP_FORM);
  const [shopErrors, setShopErrors] = useState<ConnectShopErrors>({});
  const [isSubmittingShop, setIsSubmittingShop] = useState(false);
  const shopSubmitLock = useRef(false);

  const activeLocation =
    locations.find((loc) => loc.id === selectedLocationId) ??
    locations[0] ??
    null;

  const connectedShops = activeLocation
    ? shops.filter((shop) =>
        activeLocation.connectedShopIds.includes(shop.id)
      )
    : [];

  const availableShopsToLink = activeLocation
    ? shops.filter(
        (shop) => !activeLocation.connectedShopIds.includes(shop.id)
      )
    : [];

  const availableProducts = activeLocation
    ? resolvedInventory.filter(
        (p) =>
          p.isActive && activeLocation.connectedShopIds.includes(p.shopId)
      )
    : [];

  const locationCarts = activeLocation
    ? resolvedCarts.filter((c) => c.locationId === activeLocation.id)
    : [];
  const locationCartItemCount = locationCarts.reduce(
    (sum, c) => sum + c.itemCount,
    0
  );
  const locationCartSubtotal = locationCarts.reduce(
    (sum, c) => sum + c.subtotal,
    0
  );

  const openAddLocationModal = () => {
    setEditingLocationId(null);
    setLocationForm(EMPTY_LOCATION_FORM);
    setLocationErrors({});
    locationSubmitLock.current = false;
    setIsSubmittingLocation(false);
    setLocationModalOpen(true);
  };

  const openEditLocationModal = (loc: BusinessLocation) => {
    setEditingLocationId(loc.id);
    setLocationForm({
      name: loc.name,
      businessType: loc.businessType,
      address: loc.address,
      area: loc.area,
      city: loc.city,
      pinCode: loc.pinCode,
      contactName: loc.contactName,
      phone: loc.phone,
    });
    setLocationErrors({});
    locationSubmitLock.current = false;
    setIsSubmittingLocation(false);
    setLocationModalOpen(true);
  };

  const closeLocationModal = () => {
    setLocationModalOpen(false);
    setEditingLocationId(null);
    setLocationErrors({});
    locationSubmitLock.current = false;
    setIsSubmittingLocation(false);
  };

  const validateLocationForm = (
    form: LocationFormState
  ): LocationFormErrors => {
    const errors: LocationFormErrors = {};
    if (!form.name.trim()) {
      errors.name = "Location name is required.";
    }
    if (!form.address.trim()) {
      errors.address = "Full address is required.";
    }
    if (!form.area.trim()) {
      errors.area = "Area / locality is required.";
    }
    if (!form.city.trim()) {
      errors.city = "City is required.";
    }
    const cleanPin = form.pinCode.trim();
    if (!cleanPin) {
      errors.pinCode = "PIN code is required.";
    } else if (!/^\d{6}$/.test(cleanPin)) {
      errors.pinCode = "Enter a valid 6-digit PIN code.";
    }
    if (!form.contactName.trim()) {
      errors.contactName = "Contact person is required.";
    }
    const digitsOnly = form.phone.replace(/\D/g, "");
    if (!form.phone.trim()) {
      errors.phone = "Contact number is required.";
    } else if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      errors.phone = "Enter a valid contact number (10–15 digits).";
    }
    return errors;
  };

  const handleSaveLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (locationSubmitLock.current) return;

    const errors = validateLocationForm(locationForm);
    setLocationErrors(errors);
    if (Object.keys(errors).length > 0) return;

    locationSubmitLock.current = true;
    setIsSubmittingLocation(true);

    const payload = {
      name: locationForm.name,
      businessType: locationForm.businessType,
      address: locationForm.address,
      area: locationForm.area,
      city: locationForm.city,
      pinCode: locationForm.pinCode,
      contactName: locationForm.contactName,
      phone: locationForm.phone,
    };

    if (editingLocationId) {
      updateLocation(editingLocationId, payload);
    } else {
      addLocation(payload);
    }

    closeLocationModal();
  };

  const openConnectShopModal = () => {
    setShopForm(EMPTY_SHOP_FORM);
    setShopErrors({});
    shopSubmitLock.current = false;
    setIsSubmittingShop(false);
    setConnectShopOpen(true);
  };

  const closeConnectShopModal = () => {
    setConnectShopOpen(false);
    setShopErrors({});
    shopSubmitLock.current = false;
    setIsSubmittingShop(false);
  };

  const validateShopForm = (form: ConnectShopFormState): ConnectShopErrors => {
    const errors: ConnectShopErrors = {};
    if (!form.name.trim()) {
      errors.name = "Shop name is required.";
    }
    if (!form.area.trim()) {
      errors.area = "Area / locality is required.";
    }
    if (!form.ownerName.trim()) {
      errors.ownerName = "Contact person is required.";
    }
    const digitsOnly = form.phone.replace(/\D/g, "");
    if (!form.phone.trim()) {
      errors.phone = "Contact number is required.";
    } else if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      errors.phone = "Enter a valid contact number (10–15 digits).";
    }
    const cleanPin = form.pinCode.trim();
    if (cleanPin && !/^\d{6}$/.test(cleanPin)) {
      errors.pinCode = "Enter a valid 6-digit PIN code.";
    }
    const latCheck = parseCoordinateInput(form.latitude, "latitude");
    const lngCheck = parseCoordinateInput(form.longitude, "longitude");
    if (latCheck.error) errors.latitude = latCheck.error;
    if (lngCheck.error) errors.longitude = lngCheck.error;
    const hasLat = Boolean(form.latitude.trim());
    const hasLng = Boolean(form.longitude.trim());
    if (hasLat !== hasLng) {
      if (!hasLat && !errors.latitude) {
        errors.latitude = "Enter latitude along with longitude.";
      }
      if (!hasLng && !errors.longitude) {
        errors.longitude = "Enter longitude along with latitude.";
      }
    } else if (
      hasLat &&
      hasLng &&
      !latCheck.error &&
      !lngCheck.error &&
      !hasValidCoordinates(latCheck.value, lngCheck.value)
    ) {
      errors.latitude = "Enter a valid geographical coordinate pair.";
    }
    return errors;
  };

  const handleConnectNewShop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLocation || shopSubmitLock.current) return;

    const errors = validateShopForm(shopForm);
    setShopErrors(errors);
    if (Object.keys(errors).length > 0) return;

    shopSubmitLock.current = true;
    setIsSubmittingShop(true);

    const parsedLat = parseCoordinateInput(shopForm.latitude, "latitude");
    const parsedLng = parseCoordinateInput(shopForm.longitude, "longitude");

    connectNewShopForBuyer(activeLocation.id, {
      name: shopForm.name,
      ownerName: shopForm.ownerName,
      tagline: "Local provision & wholesale supplier",
      area: shopForm.area,
      phone: shopForm.phone,
      gstNumber: "",
      pickupHours: shopForm.pickupHours,
      deliveryRadiusKm: 5,
      primaryBranchAddress: shopForm.address,
      primaryBranchCity: shopForm.city,
      primaryBranchPinCode: shopForm.pinCode,
      primaryBranchLatitude: parsedLat.value,
      primaryBranchLongitude: parsedLng.value,
      primaryBranchIsDiscoverable: true,
    });

    closeConnectShopModal();
  };

  const openShopCatalogue = (shopId: string) => {
    setSelectedCatalogueShopId(shopId);
    router.push("/buyer/catalogue");
  };

  const getInputClass = (hasError?: boolean) =>
    `w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
      hasError
        ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
        : "border-slate-200 focus:border-emerald-700 focus:ring-emerald-700/15"
    }`;

  return (
    <div className="space-y-6">
      {/* Buyer Portal Header */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Buyer Portal
              </h2>
              <Badge variant="green" dot>
                Buyer Workspace
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Manage business locations, connect with trusted shops and browse
              products.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openAddLocationModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-900"
            >
              <PlusIcon className="h-3.5 w-3.5 text-emerald-700" />
              <span>Add Location</span>
            </button>
            {activeLocation && (
              <button
                type="button"
                onClick={() => setDeletingLocation(activeLocation)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:border-red-200 hover:bg-red-50"
                title={`Delete ${activeLocation.name}`}
              >
                <TrashIcon className="h-3.5 w-3.5" />
                <span>Delete Business</span>
              </button>
            )}
            <Link
              href="/buyer/cart"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-900"
            >
              <CartIcon className="h-3.5 w-3.5 text-emerald-700" />
              <span>Branch Carts ({locationCartItemCount})</span>
            </Link>
            <button
              type="button"
              onClick={() => openShopCatalogue("all")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
            >
              <PackageIcon className="h-3.5 w-3.5" />
              <span>Product Catalogue</span>
            </button>
          </div>
        </div>
      </section>

      {/* KPI Summary */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Saved Locations"
          value={locations.length}
          helper={
            locations.length === 0
              ? "Add your first location"
              : `${locations.length} active ${
                  locations.length === 1 ? "location" : "locations"
                }`
          }
          icon={<BuildingIcon className="h-4 w-4" />}
          accent="green"
        />
        <StatCard
          label="Connected Shops"
          value={connectedShops.length}
          helper={
            activeLocation
              ? `Linked to ${activeLocation.name}`
              : "Select or add a location"
          }
          icon={<StoreIcon className="h-4 w-4" />}
          accent="green"
        />
        <StatCard
          label="Catalogue SKUs"
          value={availableProducts.length}
          helper={
            connectedShops.length === 0
              ? "Connect a shop to view SKUs"
              : "Available store listings"
          }
          icon={<PackageIcon className="h-4 w-4" />}
          accent="slate"
        />
        <StatCard
          label="Active Location"
          value={activeLocation ? activeLocation.businessType : "—"}
          helper={
            activeLocation
              ? `${activeLocation.area}, ${activeLocation.city}`
              : "No active location selected"
          }
          icon={<MapPinIcon className="h-4 w-4" />}
          accent="slate"
        />
      </section>

      {/* Active Branch Carts Summary */}
      {activeLocation && (
        <section className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-emerald-700">
              <CartIcon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Branch Pickup Carts · {activeLocation.name}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {locationCarts.length} active branch{" "}
                {locationCarts.length === 1 ? "cart" : "carts"} ·{" "}
                {locationCartItemCount}{" "}
                {locationCartItemCount === 1 ? "item" : "items"}
                {locationCarts.length > 0
                  ? ` · Est. ₹${locationCartSubtotal.toLocaleString("en-IN")}`
                  : ""}
              </p>
            </div>
          </div>
          <Link
            href="/buyer/cart"
            className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 sm:self-auto"
          >
            <span>Open Carts</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </section>
      )}

      {/* Business Locations */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Business Locations
            </h3>
            <p className="text-xs text-slate-500">
              Add your home, PG, hostel, office, or business location to manage
              its local suppliers independently
            </p>
          </div>
          {locations.length > 0 && (
            <button
              type="button"
              onClick={openAddLocationModal}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              + Add Location
            </button>
          )}
        </div>

        {locations.length === 0 ? (
          <EmptyState
            illustration={<EmptyLocationIllustration />}
            title="Add your first location."
            description="Add your home, PG, hostel, office, or business location to start connecting with trusted local provision shops."
            action={
              <button
                type="button"
                onClick={openAddLocationModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                <span>Add Business Location</span>
              </button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {locations.map((loc) => {
              const isSelected = activeLocation?.id === loc.id;
              return (
                <div
                  key={loc.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedLocationId(loc.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedLocationId(loc.id);
                    }
                  }}
                  className={`flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                    isSelected
                      ? "border-emerald-700 bg-emerald-50/40 shadow-[0_1px_2px_rgba(6,78,59,0.08)] ring-1 ring-emerald-700"
                      : "border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant={isSelected ? "green" : "neutral"}>
                        {loc.businessType}
                      </Badge>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditLocationModal(loc);
                          }}
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                          aria-label={`Edit ${loc.name}`}
                          title="Edit location"
                        >
                          <EditIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingLocation(loc);
                          }}
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          aria-label={`Delete ${loc.name}`}
                          title="Delete location"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <h4 className="mt-2.5 text-sm font-semibold text-slate-900">
                      {loc.name}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {loc.address}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {loc.area}, {loc.city}
                      {loc.pinCode ? ` - ${loc.pinCode}` : ""}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-700">
                        {loc.contactName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {loc.phone}
                      </p>
                    </div>
                    <span className="shrink-0 font-medium text-emerald-800 tabular-nums">
                      {loc.connectedShopIds.length}{" "}
                      {loc.connectedShopIds.length === 1 ? "shop" : "shops"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Connected Local Provision Shops */}
      <section className="space-y-3">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Connected Shops
              {activeLocation ? ` · ${activeLocation.name}` : ""}
            </h3>
            <p className="text-xs text-slate-500">
              Link trusted local grocery and provision shops to view their
              wholesale product catalogues
            </p>
          </div>
          {activeLocation && (
            <button
              type="button"
              onClick={openConnectShopModal}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-900"
            >
              <LinkIcon className="h-3.5 w-3.5 text-emerald-700" />
              <span>Connect Shop</span>
            </button>
          )}
        </div>

        {!activeLocation ? (
          <EmptyState
            compact
            illustration={<EmptyShopIllustration />}
            title="Add your first business location."
            description="Once you add a business location above, you can connect trusted local grocery and provision shops to it."
          />
        ) : connectedShops.length === 0 ? (
          <EmptyState
            illustration={<EmptyShopIllustration />}
            title="Connect your trusted local shop."
            description={`Link a registered provision shop or add a local supplier to ${activeLocation.name} to browse wholesale pricing and stock.`}
            action={
              <button
                type="button"
                onClick={openConnectShopModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
              >
                <LinkIcon className="h-3.5 w-3.5" />
                <span>Connect Local Shop</span>
              </button>
            }
            secondaryAction={
              <Link
                href="/shopkeeper"
                onClick={() => setActiveRole("shopkeeper")}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Open Shopkeeper Portal
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {connectedShops.map((shop) => {
              const shopBranches = branches.filter(
                (b) => b.shopId === shop.id
              );
              const shopListings = shopProducts.filter(
                (sp) => sp.shopId === shop.id && sp.isActive
              );

              return (
                <div
                  key={shop.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-emerald-700">
                        <StoreIcon className="h-4 w-4" />
                      </div>
                      <Badge variant="green" dot>
                        Connected
                      </Badge>
                    </div>

                    <h4 className="mt-3 text-sm font-semibold text-slate-900">
                      {shop.name}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {shop.tagline}
                    </p>

                    <div className="mt-3 space-y-1 text-xs text-slate-600">
                      <p>
                        <span className="font-medium text-slate-700">
                          Area:
                        </span>{" "}
                        {shop.area}
                      </p>
                      <p>
                        <span className="font-medium text-slate-700">
                          Hours:
                        </span>{" "}
                        {shop.pickupHours}
                      </p>
                      <p className="tabular-nums">
                        <span className="font-medium text-slate-700">
                          Branches:
                        </span>{" "}
                        {shopBranches.length} ·{" "}
                        <span className="font-medium text-slate-700">
                          SKUs:
                        </span>{" "}
                        {shopListings.length}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-3.5">
                    <button
                      type="button"
                      onClick={() => openShopCatalogue(shop.id)}
                      className="flex-1 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                    >
                      Browse Catalogue
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        toggleShopConnection(activeLocation.id, shop.id)
                      }
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                    >
                      Disconnect
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Product Catalogue Preview */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Product Catalogue Overview
            </h3>
            <p className="text-xs text-slate-500">
              Shop-specific wholesale prices and stock levels for connected
              suppliers
            </p>
          </div>
          {availableProducts.length > 0 && (
            <button
              type="button"
              onClick={() => openShopCatalogue("all")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              <span>View full catalogue ({availableProducts.length})</span>
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {availableProducts.length === 0 ? (
          <EmptyState
            compact
            illustration={<EmptyCatalogueIllustration />}
            title="No products available yet"
            description={
              connectedShops.length === 0
                ? "Connect your trusted local shop to browse wholesale items and live stock."
                : "Your connected shops have not listed any products yet. Add products from the Shopkeeper Portal to populate the catalogue."
            }
            action={
              <Link
                href="/buyer/catalogue"
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Open Product Catalogue
              </Link>
            }
            secondaryAction={
              <Link
                href="/shopkeeper/products"
                onClick={() => setActiveRole("shopkeeper")}
                className="rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
              >
                Open Shopkeeper Portal
              </Link>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-[13px]">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 sm:px-5">Product</th>
                    <th className="px-4 py-3 sm:px-5">Shop & Branch</th>
                    <th className="px-4 py-3 sm:px-5">Pack Size</th>
                    <th className="px-4 py-3 sm:px-5">Wholesale Price</th>
                    <th className="px-4 py-3 sm:px-5">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {availableProducts.slice(0, 5).map((product) => {
                    const shop = shops.find((s) => s.id === product.shopId);
                    const branch = branches.find(
                      (b) => b.id === product.branchId
                    );
                    const status = getStockStatus(
                      product.stockQuantity,
                      product.reorderThreshold
                    );

                    return (
                      <tr
                        key={product.inventoryId}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-3 sm:px-5">
                          <p className="font-medium text-slate-900">
                            {product.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            <span className="font-mono text-[11px]">
                              {product.sku}
                            </span>{" "}
                            · {product.category}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 sm:px-5">
                          <p className="font-medium text-slate-800">
                            {shop?.name}
                          </p>
                          <p className="text-slate-500">{branch?.area}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 sm:px-5">
                          {product.packSize} / {product.unit}
                        </td>
                        <td className="px-4 py-3 tabular-nums sm:px-5">
                          <span className="font-semibold text-slate-900">
                            ₹{product.wholesalePrice.toLocaleString("en-IN")}
                          </span>
                          <span className="ml-1.5 text-xs text-slate-400 line-through">
                            ₹{product.mrp.toLocaleString("en-IN")}
                          </span>
                        </td>
                        <td className="px-4 py-3 sm:px-5">
                          <StockStatusBadge status={status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Add / Edit Business Location Modal */}
      <Modal
        open={locationModalOpen}
        onClose={closeLocationModal}
        title={
          editingLocationId
            ? "Edit Business Location"
            : "Add Business Location"
        }
        subtitle="Enter details for your home, PG, hostel, office, or business location."
      >
        <form onSubmit={handleSaveLocation} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="loc-name"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Location name *
              </label>
              <input
                id="loc-name"
                type="text"
                value={locationForm.name}
                onChange={(e) => {
                  setLocationForm({ ...locationForm, name: e.target.value });
                  if (locationErrors.name) {
                    setLocationErrors({ ...locationErrors, name: undefined });
                  }
                }}
                placeholder="Enter location name"
                className={getInputClass(Boolean(locationErrors.name))}
              />
              {locationErrors.name && (
                <p className="mt-1 text-xs text-red-600">
                  {locationErrors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="loc-type"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Business type
              </label>
              <select
                id="loc-type"
                value={locationForm.businessType}
                onChange={(e) =>
                  setLocationForm({
                    ...locationForm,
                    businessType: e.target.value as BusinessType,
                  })
                }
                className={getInputClass(false)}
              >
                {BUSINESS_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="loc-address"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Full address *
            </label>
            <input
              id="loc-address"
              type="text"
              value={locationForm.address}
              onChange={(e) => {
                setLocationForm({ ...locationForm, address: e.target.value });
                if (locationErrors.address) {
                  setLocationErrors({ ...locationErrors, address: undefined });
                }
              }}
              placeholder="Enter full address"
              className={getInputClass(Boolean(locationErrors.address))}
            />
            {locationErrors.address && (
              <p className="mt-1 text-xs text-red-600">
                {locationErrors.address}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="loc-area"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Area / locality *
              </label>
              <input
                id="loc-area"
                type="text"
                value={locationForm.area}
                onChange={(e) => {
                  setLocationForm({ ...locationForm, area: e.target.value });
                  if (locationErrors.area) {
                    setLocationErrors({ ...locationErrors, area: undefined });
                  }
                }}
                placeholder="Enter locality"
                className={getInputClass(Boolean(locationErrors.area))}
              />
              {locationErrors.area && (
                <p className="mt-1 text-xs text-red-600">
                  {locationErrors.area}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="loc-city"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                City *
              </label>
              <input
                id="loc-city"
                type="text"
                value={locationForm.city}
                onChange={(e) => {
                  setLocationForm({ ...locationForm, city: e.target.value });
                  if (locationErrors.city) {
                    setLocationErrors({ ...locationErrors, city: undefined });
                  }
                }}
                placeholder="Enter city"
                className={getInputClass(Boolean(locationErrors.city))}
              />
              {locationErrors.city && (
                <p className="mt-1 text-xs text-red-600">
                  {locationErrors.city}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="loc-pincode"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                PIN code *
              </label>
              <input
                id="loc-pincode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={locationForm.pinCode}
                onChange={(e) => {
                  setLocationForm({
                    ...locationForm,
                    pinCode: e.target.value.replace(/\D/g, ""),
                  });
                  if (locationErrors.pinCode) {
                    setLocationErrors({ ...locationErrors, pinCode: undefined });
                  }
                }}
                placeholder="Enter PIN code"
                className={getInputClass(Boolean(locationErrors.pinCode))}
              />
              {locationErrors.pinCode && (
                <p className="mt-1 text-xs text-red-600">
                  {locationErrors.pinCode}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="loc-contact"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Contact person *
              </label>
              <input
                id="loc-contact"
                type="text"
                value={locationForm.contactName}
                onChange={(e) => {
                  setLocationForm({
                    ...locationForm,
                    contactName: e.target.value,
                  });
                  if (locationErrors.contactName) {
                    setLocationErrors({
                      ...locationErrors,
                      contactName: undefined,
                    });
                  }
                }}
                placeholder="Enter contact person"
                className={getInputClass(Boolean(locationErrors.contactName))}
              />
              {locationErrors.contactName && (
                <p className="mt-1 text-xs text-red-600">
                  {locationErrors.contactName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="loc-phone"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Contact number *
              </label>
              <input
                id="loc-phone"
                type="tel"
                value={locationForm.phone}
                onChange={(e) => {
                  setLocationForm({ ...locationForm, phone: e.target.value });
                  if (locationErrors.phone) {
                    setLocationErrors({ ...locationErrors, phone: undefined });
                  }
                }}
                placeholder="Enter contact number"
                className={getInputClass(Boolean(locationErrors.phone))}
              />
              {locationErrors.phone && (
                <p className="mt-1 text-xs text-red-600">
                  {locationErrors.phone}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeLocationModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingLocation}
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {editingLocationId ? "Update Location" : "Save Location"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Location Confirmation Modal */}
      <Modal
        open={Boolean(deletingLocation)}
        onClose={() => setDeletingLocation(null)}
        title="Delete Business Location"
        subtitle="This action removes the location and its shop connections from this device."
      >
        {deletingLocation && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600">
              Are you sure you want to remove{" "}
              <span className="font-semibold text-slate-900">
                {deletingLocation.name}
              </span>{" "}
              ({deletingLocation.area})?
            </p>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeletingLocation(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteLocation(deletingLocation.id);
                  setDeletingLocation(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Delete Location
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Connect Local Shop Modal */}
      <Modal
        open={connectShopOpen}
        onClose={closeConnectShopModal}
        size="lg"
        title="Connect Local Provision Shop"
        subtitle={
          activeLocation
            ? `Connect a trusted local supplier to ${activeLocation.name}.`
            : undefined
        }
      >
        <div className="space-y-5">
          {availableShopsToLink.length > 0 && activeLocation && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Registered Provision Shops
              </p>
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {availableShopsToLink.map((shop) => (
                  <div
                    key={shop.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {shop.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {shop.area}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        toggleShopConnection(activeLocation.id, shop.id);
                        closeConnectShopModal();
                      }}
                      className="shrink-0 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                    >
                      Connect
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={handleConnectNewShop}
            noValidate
            className="space-y-4"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {availableShopsToLink.length > 0
                ? "Or Connect Another Local Shop"
                : "Connect Local Shop Details"}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="connect-shop-name"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Shop name *
                </label>
                <input
                  id="connect-shop-name"
                  type="text"
                  value={shopForm.name}
                  onChange={(e) => {
                    setShopForm({ ...shopForm, name: e.target.value });
                    if (shopErrors.name) {
                      setShopErrors({ ...shopErrors, name: undefined });
                    }
                  }}
                  placeholder="Enter shop name"
                  className={getInputClass(Boolean(shopErrors.name))}
                />
                {shopErrors.name && (
                  <p className="mt-1 text-xs text-red-600">{shopErrors.name}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="connect-shop-area"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Area / locality *
                </label>
                <input
                  id="connect-shop-area"
                  type="text"
                  value={shopForm.area}
                  onChange={(e) => {
                    setShopForm({ ...shopForm, area: e.target.value });
                    if (shopErrors.area) {
                      setShopErrors({ ...shopErrors, area: undefined });
                    }
                  }}
                  placeholder="Enter locality"
                  className={getInputClass(Boolean(shopErrors.area))}
                />
                {shopErrors.area && (
                  <p className="mt-1 text-xs text-red-600">{shopErrors.area}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="connect-shop-owner"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Contact person *
                </label>
                <input
                  id="connect-shop-owner"
                  type="text"
                  value={shopForm.ownerName}
                  onChange={(e) => {
                    setShopForm({ ...shopForm, ownerName: e.target.value });
                    if (shopErrors.ownerName) {
                      setShopErrors({ ...shopErrors, ownerName: undefined });
                    }
                  }}
                  placeholder="Enter contact person"
                  className={getInputClass(Boolean(shopErrors.ownerName))}
                />
                {shopErrors.ownerName && (
                  <p className="mt-1 text-xs text-red-600">
                    {shopErrors.ownerName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="connect-shop-phone"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Contact number *
                </label>
                <input
                  id="connect-shop-phone"
                  type="tel"
                  value={shopForm.phone}
                  onChange={(e) => {
                    setShopForm({ ...shopForm, phone: e.target.value });
                    if (shopErrors.phone) {
                      setShopErrors({ ...shopErrors, phone: undefined });
                    }
                  }}
                  placeholder="Enter contact number"
                  className={getInputClass(Boolean(shopErrors.phone))}
                />
                {shopErrors.phone && (
                  <p className="mt-1 text-xs text-red-600">
                    {shopErrors.phone}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="connect-shop-hours"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Pickup hours
              </label>
              <input
                id="connect-shop-hours"
                type="text"
                value={shopForm.pickupHours}
                onChange={(e) =>
                  setShopForm({ ...shopForm, pickupHours: e.target.value })
                }
                placeholder="Enter pickup hours"
                className={getInputClass(false)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label
                  htmlFor="connect-shop-address"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Address (optional)
                </label>
                <input
                  id="connect-shop-address"
                  type="text"
                  value={shopForm.address}
                  onChange={(e) =>
                    setShopForm({ ...shopForm, address: e.target.value })
                  }
                  placeholder="Street, landmark"
                  className={getInputClass(false)}
                />
              </div>
              <div>
                <label
                  htmlFor="connect-shop-city"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  City (optional)
                </label>
                <input
                  id="connect-shop-city"
                  type="text"
                  value={shopForm.city}
                  onChange={(e) =>
                    setShopForm({ ...shopForm, city: e.target.value })
                  }
                  placeholder="e.g. Bengaluru"
                  className={getInputClass(false)}
                />
              </div>
              <div>
                <label
                  htmlFor="connect-shop-pincode"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  PIN code (optional)
                </label>
                <input
                  id="connect-shop-pincode"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={shopForm.pinCode}
                  onChange={(e) => {
                    setShopForm({
                      ...shopForm,
                      pinCode: e.target.value.replace(/\D/g, ""),
                    });
                    if (shopErrors.pinCode) {
                      setShopErrors({ ...shopErrors, pinCode: undefined });
                    }
                  }}
                  placeholder="6-digit PIN"
                  className={getInputClass(Boolean(shopErrors.pinCode))}
                />
                {shopErrors.pinCode && (
                  <p className="mt-1 text-xs text-red-600">
                    {shopErrors.pinCode}
                  </p>
                )}
              </div>
            </div>

            <BranchLocationPicker
              latitude={shopForm.latitude}
              longitude={shopForm.longitude}
              latitudeError={shopErrors.latitude}
              longitudeError={shopErrors.longitude}
              title="Branch Map Pin (optional)"
              subtitle="Add GPS or map coordinates if you know the shop's exact location."
              onChangeCoordinates={(lat, lng) => {
                setShopForm((prev) => ({
                  ...prev,
                  latitude: lat,
                  longitude: lng,
                }));
                if (shopErrors.latitude || shopErrors.longitude) {
                  setShopErrors((prev) => ({
                    ...prev,
                    latitude: undefined,
                    longitude: undefined,
                  }));
                }
              }}
            />

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeConnectShopModal}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingShop}
                className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Connect Shop
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
