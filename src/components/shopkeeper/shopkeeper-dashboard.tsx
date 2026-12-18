"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useNammaShop } from "@/context/nammashop-context";
import {
  ArrowRightIcon,
  BoxesIcon,
  EditIcon,
  EmptyConnectionsIllustration,
  EmptyInventoryIllustration,
  EmptyShopIllustration,
  MapPinIcon,
  PackageIcon,
  PlusIcon,
  StoreIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { Badge, StockStatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { getStockStatus, Shop, ShopBranch } from "@/types/nammashop";
import { hasValidCoordinates, parseCoordinateInput } from "@/lib/geo";
import { BranchLocationPicker } from "@/components/map/branch-location-picker";

interface ShopFormState {
  name: string;
  ownerName: string;
  area: string;
  phone: string;
  gstNumber: string;
  pickupHours: string;
  primaryBranchName: string;
  primaryBranchCode: string;
  primaryBranchAddress: string;
  primaryBranchCity: string;
  primaryBranchPinCode: string;
  primaryBranchLatitude: string;
  primaryBranchLongitude: string;
  primaryBranchIsActive: boolean;
  primaryBranchIsDiscoverable: boolean;
}

type ShopFormErrors = Partial<Record<keyof ShopFormState, string>>;

interface BranchFormState {
  name: string;
  branchCode: string;
  area: string;
  city: string;
  pinCode: string;
  address: string;
  managerName: string;
  phone: string;
  operatingHours: string;
  latitude: string;
  longitude: string;
  isActive: boolean;
  isDiscoverable: boolean;
}

type BranchFormErrors = Partial<Record<keyof BranchFormState, string>>;

const EMPTY_SHOP_FORM: ShopFormState = {
  name: "",
  ownerName: "",
  area: "",
  phone: "",
  gstNumber: "",
  pickupHours: "7:00 AM – 8:00 PM",
  primaryBranchName: "",
  primaryBranchCode: "",
  primaryBranchAddress: "",
  primaryBranchCity: "",
  primaryBranchPinCode: "",
  primaryBranchLatitude: "",
  primaryBranchLongitude: "",
  primaryBranchIsActive: true,
  primaryBranchIsDiscoverable: true,
};

const EMPTY_BRANCH_FORM: BranchFormState = {
  name: "",
  branchCode: "",
  area: "",
  city: "",
  pinCode: "",
  address: "",
  managerName: "",
  phone: "",
  operatingHours: "7:00 AM – 8:00 PM",
  latitude: "",
  longitude: "",
  isActive: true,
  isDiscoverable: true,
};

export function ShopkeeperDashboard() {
  const {
    shops,
    activeShopId,
    setActiveShopId,
    registerShop,
    updateShop,
    deleteShop,
    shopkeeperBranches,
    selectedBranchId,
    setSelectedBranchId,
    addBranch,
    updateBranch,
    deleteBranch,
    resolvedInventory,
    locations,
    setActiveRole,
  } = useNammaShop();

  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [editingShopId, setEditingShopId] = useState<string | null>(null);
  const [deletingShop, setDeletingShop] = useState<Shop | null>(null);

  const [addBranchOpen, setAddBranchOpen] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [deletingBranch, setDeletingBranch] = useState<ShopBranch | null>(null);

  const [shopForm, setShopForm] = useState<ShopFormState>(EMPTY_SHOP_FORM);
  const [shopErrors, setShopErrors] = useState<ShopFormErrors>({});
  const [isSubmittingShop, setIsSubmittingShop] = useState(false);
  const shopSubmitLock = useRef(false);

  const [branchForm, setBranchForm] =
    useState<BranchFormState>(EMPTY_BRANCH_FORM);
  const [branchErrors, setBranchErrors] = useState<BranchFormErrors>({});
  const [isSubmittingBranch, setIsSubmittingBranch] = useState(false);
  const branchSubmitLock = useRef(false);

  const activeShop =
    shops.find((s) => s.id === activeShopId) ?? shops[0] ?? null;

  const shopProducts = activeShop
    ? resolvedInventory.filter((p) => p.shopId === activeShop.id)
    : [];

  const scopedProducts =
    selectedBranchId === "all"
      ? shopProducts
      : shopProducts.filter((p) => p.branchId === selectedBranchId);

  const connectedBuyers = activeShop
    ? locations.filter((loc) => loc.connectedShopIds.includes(activeShop.id))
    : [];

  const inStockCount = scopedProducts.filter(
    (p) => getStockStatus(p.stockQuantity, p.reorderThreshold) === "In Stock"
  ).length;
  const lowStockCount = scopedProducts.filter(
    (p) => getStockStatus(p.stockQuantity, p.reorderThreshold) === "Low Stock"
  ).length;
  const outOfStockCount = scopedProducts.filter(
    (p) =>
      getStockStatus(p.stockQuantity, p.reorderThreshold) === "Out of Stock"
  ).length;

  const selectedBranch = shopkeeperBranches.find(
    (b) => b.id === selectedBranchId
  );

  const openAddShopModal = () => {
    setEditingShopId(null);
    setShopForm(EMPTY_SHOP_FORM);
    setShopErrors({});
    shopSubmitLock.current = false;
    setIsSubmittingShop(false);
    setShopModalOpen(true);
  };

  const openEditShopModal = (shop: Shop) => {
    setEditingShopId(shop.id);
    setShopForm({
      name: shop.name,
      ownerName: shop.ownerName,
      area: shop.area,
      phone: shop.phone === "Not provided" ? "" : shop.phone,
      gstNumber: shop.gstNumber === "Not provided" ? "" : shop.gstNumber,
      pickupHours: shop.pickupHours,
      primaryBranchName: "",
      primaryBranchCode: "",
      primaryBranchAddress: "",
      primaryBranchCity: "",
      primaryBranchPinCode: "",
      primaryBranchLatitude: "",
      primaryBranchLongitude: "",
      primaryBranchIsActive: true,
      primaryBranchIsDiscoverable: true,
    });
    setShopErrors({});
    shopSubmitLock.current = false;
    setIsSubmittingShop(false);
    setShopModalOpen(true);
  };

  const closeShopModal = () => {
    setShopModalOpen(false);
    setEditingShopId(null);
    setShopErrors({});
    shopSubmitLock.current = false;
    setIsSubmittingShop(false);
  };

  const validateShopForm = (form: ShopFormState): ShopFormErrors => {
    const errors: ShopFormErrors = {};
    if (!form.name.trim()) {
      errors.name = "Shop name is required.";
    }
    if (!form.ownerName.trim()) {
      errors.ownerName = "Owner or manager name is required.";
    }
    if (!form.area.trim()) {
      errors.area = "Area / locality is required.";
    }
    const digitsOnly = form.phone.replace(/\D/g, "");
    if (!form.phone.trim()) {
      errors.phone = "Contact number is required.";
    } else if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      errors.phone = "Enter a valid contact number (10–15 digits).";
    }

    if (!editingShopId) {
      const cleanPin = form.primaryBranchPinCode.trim();
      if (cleanPin && !/^\d{6}$/.test(cleanPin)) {
        errors.primaryBranchPinCode = "Enter a valid 6-digit PIN code.";
      }
      const latCheck = parseCoordinateInput(
        form.primaryBranchLatitude,
        "latitude"
      );
      const lngCheck = parseCoordinateInput(
        form.primaryBranchLongitude,
        "longitude"
      );
      if (latCheck.error) {
        errors.primaryBranchLatitude = latCheck.error;
      }
      if (lngCheck.error) {
        errors.primaryBranchLongitude = lngCheck.error;
      }
      const hasLat = Boolean(form.primaryBranchLatitude.trim());
      const hasLng = Boolean(form.primaryBranchLongitude.trim());
      if (hasLat !== hasLng) {
        if (!hasLat && !errors.primaryBranchLatitude) {
          errors.primaryBranchLatitude = "Enter latitude along with longitude.";
        }
        if (!hasLng && !errors.primaryBranchLongitude) {
          errors.primaryBranchLongitude = "Enter longitude along with latitude.";
        }
      } else if (
        hasLat &&
        hasLng &&
        !latCheck.error &&
        !lngCheck.error &&
        !hasValidCoordinates(latCheck.value, lngCheck.value)
      ) {
        errors.primaryBranchLatitude =
          "Enter a valid geographical coordinate pair.";
      }
    }
    return errors;
  };

  const handleSaveShop = (e: React.FormEvent) => {
    e.preventDefault();
    if (shopSubmitLock.current) return;

    const errors = validateShopForm(shopForm);
    setShopErrors(errors);
    if (Object.keys(errors).length > 0) return;

    shopSubmitLock.current = true;
    setIsSubmittingShop(true);

    if (editingShopId) {
      updateShop(editingShopId, {
        name: shopForm.name,
        ownerName: shopForm.ownerName,
        area: shopForm.area,
        phone: shopForm.phone,
        gstNumber: shopForm.gstNumber,
        pickupHours: shopForm.pickupHours,
      });
    } else {
      const parsedLat = parseCoordinateInput(
        shopForm.primaryBranchLatitude,
        "latitude"
      );
      const parsedLng = parseCoordinateInput(
        shopForm.primaryBranchLongitude,
        "longitude"
      );
      registerShop({
        name: shopForm.name,
        ownerName: shopForm.ownerName,
        tagline: "Wholesale grocery & provision supplier",
        area: shopForm.area,
        phone: shopForm.phone,
        gstNumber: shopForm.gstNumber,
        pickupHours: shopForm.pickupHours,
        deliveryRadiusKm: 5,
        primaryBranchName: shopForm.primaryBranchName,
        primaryBranchCode: shopForm.primaryBranchCode,
        primaryBranchAddress: shopForm.primaryBranchAddress,
        primaryBranchCity: shopForm.primaryBranchCity,
        primaryBranchPinCode: shopForm.primaryBranchPinCode,
        primaryBranchLatitude: parsedLat.value,
        primaryBranchLongitude: parsedLng.value,
        primaryBranchIsActive: shopForm.primaryBranchIsActive,
        primaryBranchIsDiscoverable: shopForm.primaryBranchIsDiscoverable,
      });
    }

    closeShopModal();
  };

  const openAddBranchModal = () => {
    setEditingBranchId(null);
    setBranchForm(EMPTY_BRANCH_FORM);
    setBranchErrors({});
    branchSubmitLock.current = false;
    setIsSubmittingBranch(false);
    setAddBranchOpen(true);
  };

  const openEditBranchModal = (branch: ShopBranch) => {
    setEditingBranchId(branch.id);
    setBranchForm({
      name: branch.name,
      branchCode: branch.branchCode,
      area: branch.area,
      city: branch.city ?? "",
      pinCode: branch.pinCode ?? "",
      address: branch.address,
      managerName: branch.managerName,
      phone: branch.phone === "Not provided" ? "" : branch.phone,
      operatingHours: branch.operatingHours,
      latitude:
        typeof branch.latitude === "number" ? String(branch.latitude) : "",
      longitude:
        typeof branch.longitude === "number" ? String(branch.longitude) : "",
      isActive: branch.isActive ?? true,
      isDiscoverable: branch.isDiscoverable ?? true,
    });
    setBranchErrors({});
    branchSubmitLock.current = false;
    setIsSubmittingBranch(false);
    setAddBranchOpen(true);
  };

  const closeAddBranchModal = () => {
    setAddBranchOpen(false);
    setEditingBranchId(null);
    setBranchErrors({});
    branchSubmitLock.current = false;
    setIsSubmittingBranch(false);
  };

  const validateBranchForm = (form: BranchFormState): BranchFormErrors => {
    const errors: BranchFormErrors = {};
    if (!form.name.trim()) {
      errors.name = "Branch name is required.";
    }
    if (!form.area.trim()) {
      errors.area = "Area / locality is required.";
    }
    if (!form.address.trim()) {
      errors.address = "Full address is required.";
    }
    const cleanPin = form.pinCode.trim();
    if (cleanPin && !/^\d{6}$/.test(cleanPin)) {
      errors.pinCode = "Enter a valid 6-digit PIN code.";
    }
    if (!form.managerName.trim()) {
      errors.managerName = "Branch manager is required.";
    }
    const digitsOnly = form.phone.replace(/\D/g, "");
    if (!form.phone.trim()) {
      errors.phone = "Contact number is required.";
    } else if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      errors.phone = "Enter a valid contact number (10–15 digits).";
    }

    const latCheck = parseCoordinateInput(form.latitude, "latitude");
    const lngCheck = parseCoordinateInput(form.longitude, "longitude");
    if (latCheck.error) {
      errors.latitude = latCheck.error;
    }
    if (lngCheck.error) {
      errors.longitude = lngCheck.error;
    }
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

  const handleCreateBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (branchSubmitLock.current) return;

    const errors = validateBranchForm(branchForm);
    setBranchErrors(errors);
    if (Object.keys(errors).length > 0) return;

    branchSubmitLock.current = true;
    setIsSubmittingBranch(true);

    const parsedLat = parseCoordinateInput(branchForm.latitude, "latitude");
    const parsedLng = parseCoordinateInput(branchForm.longitude, "longitude");

    const payload = {
      name: branchForm.name,
      branchCode: branchForm.branchCode,
      area: branchForm.area,
      city: branchForm.city,
      pinCode: branchForm.pinCode,
      address: branchForm.address,
      managerName: branchForm.managerName,
      phone: branchForm.phone,
      operatingHours: branchForm.operatingHours,
      latitude: parsedLat.value,
      longitude: parsedLng.value,
      isActive: branchForm.isActive,
      isDiscoverable: branchForm.isDiscoverable,
    };

    if (editingBranchId) {
      updateBranch(editingBranchId, payload);
    } else {
      addBranch(payload);
    }

    closeAddBranchModal();
  };

  const getInputClass = (hasError?: boolean) =>
    `w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
      hasError
        ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
        : "border-slate-200 focus:border-emerald-700 focus:ring-emerald-700/15"
    }`;

  return (
    <div className="space-y-6">
      {/* Shopkeeper Portal Header */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-slate-900">
                {activeShop ? activeShop.name : "Shopkeeper Portal"}
              </h2>
              <Badge variant="green" dot>
                {activeShop ? "Shopkeeper Portal" : "Merchant Workspace"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {activeShop
                ? `Owner: ${activeShop.ownerName} · Coverage: ${activeShop.area} · Hours: ${activeShop.pickupHours}`
                : "Manage shops, products, prices and inventory."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {shops.length > 1 && activeShop && (
              <select
                value={activeShop.id}
                onChange={(e) => {
                  setActiveShopId(e.target.value);
                  setSelectedBranchId("all");
                }}
                aria-label="Select active shop"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
              >
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={openAddShopModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-900"
            >
              <PlusIcon className="h-3.5 w-3.5 text-emerald-700" />
              <span>{activeShop ? "Add Shop" : "Register Shop"}</span>
            </button>

            {activeShop && (
              <>
                <button
                  type="button"
                  onClick={() => openEditShopModal(activeShop)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  title="Edit shop details"
                >
                  <EditIcon className="h-3.5 w-3.5" />
                  <span>Edit Shop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeletingShop(activeShop)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-red-600 transition-colors hover:border-red-200 hover:bg-red-50"
                  title="Delete shop"
                >
                  <TrashIcon className="h-3.5 w-3.5" />
                  <span>Delete Shop</span>
                </button>
                <Link
                  href="/shopkeeper/products"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
                >
                  <PackageIcon className="h-3.5 w-3.5" />
                  <span>Manage Products</span>
                </Link>
                <Link
                  href="/shopkeeper/inventory"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                >
                  <BoxesIcon className="h-3.5 w-3.5" />
                  <span>Inventory</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* No Registered Shop Empty State */}
      {!activeShop ? (
        <EmptyState
          illustration={<EmptyShopIllustration />}
          title="Register your first shop."
          description="Add your grocery or provision store to set up branches, maintain wholesale product catalogues, and manage inventory."
          action={
            <button
              type="button"
              onClick={openAddShopModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Register Shop</span>
            </button>
          }
        />
      ) : (
        <>
          {/* Metrics */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Shop Branches"
              value={shopkeeperBranches.length}
              helper={
                selectedBranch
                  ? `Scoped to ${selectedBranch.branchCode}`
                  : "All branches"
              }
              icon={<StoreIcon className="h-4 w-4" />}
              accent="green"
            />
            <StatCard
              label="Listed SKUs"
              value={scopedProducts.length}
              helper={
                scopedProducts.length === 0
                  ? "Add your first product"
                  : `${inStockCount} healthy in stock`
              }
              icon={<PackageIcon className="h-4 w-4" />}
              accent="green"
            />
            <StatCard
              label="Low Stock Alerts"
              value={lowStockCount}
              helper="At or below threshold"
              icon={<BoxesIcon className="h-4 w-4" />}
              accent={lowStockCount > 0 ? "amber" : "slate"}
            />
            <StatCard
              label="Connected Buyers"
              value={connectedBuyers.length}
              helper={
                connectedBuyers.length === 0
                  ? "No connected buyer locations"
                  : "Active buyer connections"
              }
              icon={<UsersIcon className="h-4 w-4" />}
              accent={connectedBuyers.length > 0 ? "green" : "slate"}
            />
          </section>

          {/* Shop Branches */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Shop Branches
                </h3>
                <p className="text-xs text-slate-500">
                  Manage multiple store locations or godowns under{" "}
                  {activeShop.name}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {selectedBranchId !== "all" && (
                  <button
                    type="button"
                    onClick={() => setSelectedBranchId("all")}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    Show all branches
                  </button>
                )}
                <button
                  type="button"
                  onClick={openAddBranchModal}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  + Add Branch
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {shopkeeperBranches.map((branch) => {
                const isSelected = selectedBranchId === branch.id;
                const branchItems = shopProducts.filter(
                  (p) => p.branchId === branch.id
                );
                const branchAttention = branchItems.filter(
                  (p) =>
                    getStockStatus(p.stockQuantity, p.reorderThreshold) !==
                    "In Stock"
                ).length;

                return (
                  <div
                    key={branch.id}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      setSelectedBranchId(isSelected ? "all" : branch.id)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedBranchId(isSelected ? "all" : branch.id);
                      }
                    }}
                    className={`cursor-pointer rounded-xl border p-4 text-left transition-all ${
                      isSelected
                        ? "border-emerald-700 bg-emerald-50/40 shadow-[0_1px_2px_rgba(6,78,59,0.08)] ring-1 ring-emerald-700"
                        : "border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={isSelected ? "green" : "neutral"}>
                        <span className="font-mono">{branch.branchCode}</span>
                      </Badge>
                      <div className="flex items-center gap-1.5">
                        {branch.isPrimary && (
                          <Badge variant="outline">Main Branch</Badge>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditBranchModal(branch);
                          }}
                          className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                          aria-label={`Edit ${branch.name}`}
                          title="Edit branch & map location"
                        >
                          <EditIcon className="h-3.5 w-3.5" />
                        </button>
                        {shopkeeperBranches.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeletingBranch(branch);
                            }}
                            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${branch.name}`}
                            title="Delete branch"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <h4 className="mt-3 text-sm font-semibold text-slate-900">
                      {branch.name}
                    </h4>
                    <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500">
                      <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">
                        {branch.address}
                        {branch.city ? `, ${branch.city}` : ""}
                        {branch.pinCode ? ` - ${branch.pinCode}` : ""}
                      </span>
                    </p>

                    <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
                      <div className="flex justify-between">
                        <span>Manager</span>
                        <span className="font-medium text-slate-800">
                          {branch.managerName}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Branch SKUs</span>
                        <span className="font-medium text-slate-800 tabular-nums">
                          {branchItems.length}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Stock Health</span>
                        <span
                          className={`font-medium ${
                            branchItems.length === 0
                              ? "text-slate-500"
                              : branchAttention > 0
                              ? "text-amber-700"
                              : "text-emerald-700"
                          }`}
                        >
                          {branchItems.length === 0
                            ? "Empty"
                            : branchAttention > 0
                            ? `${branchAttention} alert${
                                branchAttention === 1 ? "" : "s"
                              }`
                            : "Healthy"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Nearby Shops</span>
                        <span
                          className={`font-medium ${
                            branch.isActive === false
                              ? "text-red-600"
                              : branch.isDiscoverable === false
                              ? "text-slate-500"
                              : hasValidCoordinates(
                                  branch.latitude,
                                  branch.longitude
                                )
                              ? "text-emerald-700"
                              : "text-amber-700"
                          }`}
                        >
                          {branch.isActive === false
                            ? "Inactive"
                            : branch.isDiscoverable === false
                            ? "Hidden"
                            : hasValidCoordinates(
                                branch.latitude,
                                branch.longitude
                              )
                            ? "Pin active"
                            : "List only (no pin)"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Inventory & Connected Buyers */}
          <section className="grid gap-5 lg:grid-cols-2">
            {/* Inventory & Catalogue Entry */}
            <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Inventory & Catalogue
                  </h3>
                  <p className="truncate text-xs text-slate-500">
                    {selectedBranch ? selectedBranch.name : "All branches"} ·{" "}
                    {scopedProducts.length} SKUs
                  </p>
                </div>
                <Link
                  href="/shopkeeper/products"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  <span>Product Manager</span>
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              </div>

              {scopedProducts.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    compact
                    illustration={<EmptyInventoryIllustration />}
                    title="Add your first product."
                    description="Create a wholesale product with pack size, wholesale rate, and opening stock quantity for this branch."
                    action={
                      <Link
                        href="/shopkeeper/products"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        <span>Add Product</span>
                      </Link>
                    }
                    secondaryAction={
                      <Link
                        href="/shopkeeper/inventory"
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Open Inventory
                      </Link>
                    }
                  />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-center">
                    <div>
                      <p className="text-[11px] text-slate-500">In Stock</p>
                      <p className="text-sm font-semibold text-emerald-700 tabular-nums">
                        {inStockCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Low Stock</p>
                      <p className="text-sm font-semibold text-amber-700 tabular-nums">
                        {lowStockCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Out of Stock</p>
                      <p className="text-sm font-semibold text-red-700 tabular-nums">
                        {outOfStockCount}
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {scopedProducts.slice(0, 5).map((product) => {
                      const status = getStockStatus(
                        product.stockQuantity,
                        product.reorderThreshold
                      );
                      return (
                        <div
                          key={product.inventoryId}
                          className="flex items-center justify-between gap-4 px-5 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {product.name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              <span className="font-mono text-[11px]">
                                {product.sku}
                              </span>{" "}
                              · {product.packSize} · ₹
                              {product.wholesalePrice.toLocaleString("en-IN")}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-xs font-medium text-slate-600 tabular-nums">
                              {product.stockQuantity} {product.unit}s
                            </span>
                            <StockStatusBadge status={status} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Connected Buyers */}
            <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Connected Buyers
                  </h3>
                  <p className="truncate text-xs text-slate-500">
                    Buyer locations linked to {activeShop.name}
                  </p>
                </div>
                <Badge variant="neutral" className="shrink-0 tabular-nums">
                  {connectedBuyers.length} linked
                </Badge>
              </div>

              {connectedBuyers.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    compact
                    illustration={<EmptyConnectionsIllustration />}
                    title="No connected buyers yet"
                    description="Local buyers and businesses that connect to your shop from the Buyer Portal will appear here."
                    action={
                      <Link
                        href="/buyer"
                        onClick={() => setActiveRole("buyer")}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                      >
                        Open Buyer Portal
                      </Link>
                    }
                  />
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {connectedBuyers.map((loc) => (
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
                          {loc.area} · Contact: {loc.contactName}
                        </p>
                      </div>
                      <Badge variant="green" dot>
                        Connected
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* Register / Edit Shop Modal */}
      <Modal
        open={shopModalOpen}
        onClose={closeShopModal}
        size={editingShopId ? "md" : "lg"}
        title={
          editingShopId ? "Edit Provision Shop" : "Register Provision Shop"
        }
        subtitle={
          editingShopId
            ? "Update shop profile details."
            : "Create a shop profile, address details, and exact map location for its primary branch."
        }
      >
        <form onSubmit={handleSaveShop} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="shop-name"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Shop name *
              </label>
              <input
                id="shop-name"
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
                htmlFor="shop-owner"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Owner / manager name *
              </label>
              <input
                id="shop-owner"
                type="text"
                value={shopForm.ownerName}
                onChange={(e) => {
                  setShopForm({ ...shopForm, ownerName: e.target.value });
                  if (shopErrors.ownerName) {
                    setShopErrors({ ...shopErrors, ownerName: undefined });
                  }
                }}
                placeholder="Enter owner name"
                className={getInputClass(Boolean(shopErrors.ownerName))}
              />
              {shopErrors.ownerName && (
                <p className="mt-1 text-xs text-red-600">
                  {shopErrors.ownerName}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="shop-area"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Area / locality *
              </label>
              <input
                id="shop-area"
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
            <div>
              <label
                htmlFor="shop-phone"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Contact number *
              </label>
              <input
                id="shop-phone"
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
                <p className="mt-1 text-xs text-red-600">{shopErrors.phone}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="shop-hours"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Pickup / operating hours
              </label>
              <input
                id="shop-hours"
                type="text"
                value={shopForm.pickupHours}
                onChange={(e) =>
                  setShopForm({ ...shopForm, pickupHours: e.target.value })
                }
                placeholder="Enter operating hours"
                className={getInputClass(false)}
              />
            </div>
            <div>
              <label
                htmlFor="shop-gst"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                GSTIN (optional)
              </label>
              <input
                id="shop-gst"
                type="text"
                value={shopForm.gstNumber}
                onChange={(e) =>
                  setShopForm({ ...shopForm, gstNumber: e.target.value })
                }
                placeholder="Enter GSTIN"
                className={getInputClass(false)}
              />
            </div>
          </div>

          {!editingShopId && (
            <div className="space-y-4 rounded-xl border border-slate-200/90 bg-slate-50/40 p-3.5 sm:p-4">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Primary Branch Address &amp; Map Location
                </p>
                <p className="text-[11px] text-slate-500">
                  Enter address details and capture GPS or pin your branch
                  location so buyers can find it on Nearby Shops.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="shop-branch-name"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Main branch name (optional)
                  </label>
                  <input
                    id="shop-branch-name"
                    type="text"
                    value={shopForm.primaryBranchName}
                    onChange={(e) =>
                      setShopForm({
                        ...shopForm,
                        primaryBranchName: e.target.value,
                      })
                    }
                    placeholder="Enter main branch name"
                    className={getInputClass(false)}
                  />
                </div>
                <div>
                  <label
                    htmlFor="shop-branch-code"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Branch code (optional)
                  </label>
                  <input
                    id="shop-branch-code"
                    type="text"
                    value={shopForm.primaryBranchCode}
                    onChange={(e) =>
                      setShopForm({
                        ...shopForm,
                        primaryBranchCode: e.target.value,
                      })
                    }
                    placeholder="Enter branch code"
                    className={getInputClass(false)}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="shop-branch-address"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Shop street address (optional)
                </label>
                <input
                  id="shop-branch-address"
                  type="text"
                  value={shopForm.primaryBranchAddress}
                  onChange={(e) =>
                    setShopForm({
                      ...shopForm,
                      primaryBranchAddress: e.target.value,
                    })
                  }
                  placeholder="Building, street, landmark"
                  className={getInputClass(false)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="shop-branch-city"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    City (optional)
                  </label>
                  <input
                    id="shop-branch-city"
                    type="text"
                    value={shopForm.primaryBranchCity}
                    onChange={(e) =>
                      setShopForm({
                        ...shopForm,
                        primaryBranchCity: e.target.value,
                      })
                    }
                    placeholder="e.g. Bengaluru"
                    className={getInputClass(false)}
                  />
                </div>
                <div>
                  <label
                    htmlFor="shop-branch-pincode"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    PIN code (optional)
                  </label>
                  <input
                    id="shop-branch-pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={shopForm.primaryBranchPinCode}
                    onChange={(e) => {
                      setShopForm({
                        ...shopForm,
                        primaryBranchPinCode: e.target.value.replace(/\D/g, ""),
                      });
                      if (shopErrors.primaryBranchPinCode) {
                        setShopErrors({
                          ...shopErrors,
                          primaryBranchPinCode: undefined,
                        });
                      }
                    }}
                    placeholder="6-digit PIN code"
                    className={getInputClass(
                      Boolean(shopErrors.primaryBranchPinCode)
                    )}
                  />
                  {shopErrors.primaryBranchPinCode && (
                    <p className="mt-1 text-xs text-red-600">
                      {shopErrors.primaryBranchPinCode}
                    </p>
                  )}
                </div>
              </div>

              <BranchLocationPicker
                latitude={shopForm.primaryBranchLatitude}
                longitude={shopForm.primaryBranchLongitude}
                latitudeError={shopErrors.primaryBranchLatitude}
                longitudeError={shopErrors.primaryBranchLongitude}
                onChangeCoordinates={(lat, lng) => {
                  setShopForm((prev) => ({
                    ...prev,
                    primaryBranchLatitude: lat,
                    primaryBranchLongitude: lng,
                  }));
                  if (
                    shopErrors.primaryBranchLatitude ||
                    shopErrors.primaryBranchLongitude
                  ) {
                    setShopErrors((prev) => ({
                      ...prev,
                      primaryBranchLatitude: undefined,
                      primaryBranchLongitude: undefined,
                    }));
                  }
                }}
                title="Main Branch Map Pin (GPS / Map Picker)"
              />

              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5">
                  <input
                    type="checkbox"
                    checked={shopForm.primaryBranchIsActive}
                    onChange={(e) =>
                      setShopForm({
                        ...shopForm,
                        primaryBranchIsActive: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                  />
                  <span className="text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">
                      Branch is active
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Only active branches appear to buyers.
                    </span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5">
                  <input
                    type="checkbox"
                    checked={shopForm.primaryBranchIsDiscoverable}
                    onChange={(e) =>
                      setShopForm({
                        ...shopForm,
                        primaryBranchIsDiscoverable: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                  />
                  <span className="text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">
                      Show on Nearby Shops map
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Allow buyers to discover this branch.
                    </span>
                  </span>
                </label>
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeShopModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingShop}
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {editingShopId ? "Update Shop" : "Save Shop"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Shop Confirmation Modal */}
      <Modal
        open={Boolean(deletingShop)}
        onClose={() => setDeletingShop(null)}
        title="Delete Provision Shop"
        subtitle="This removes the shop, its branches, and its listed products from this device."
      >
        {deletingShop && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-900">
                {deletingShop.name}
              </span>
              ?
            </p>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeletingShop(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteShop(deletingShop.id);
                  setDeletingShop(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Delete Shop
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Branch Modal */}
      <Modal
        open={addBranchOpen}
        onClose={closeAddBranchModal}
        size="lg"
        title={editingBranchId ? "Edit Shop Branch" : "Add Shop Branch"}
        subtitle={
          activeShop
            ? editingBranchId
              ? `Update branch address details, map coordinates, and Nearby Shops visibility for ${activeShop.name}.`
              : `Add another store counter or godown under ${activeShop.name}.`
            : undefined
        }
      >
        <form onSubmit={handleCreateBranch} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="branch-name"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Branch name *
              </label>
              <input
                id="branch-name"
                type="text"
                value={branchForm.name}
                onChange={(e) => {
                  setBranchForm({ ...branchForm, name: e.target.value });
                  if (branchErrors.name) {
                    setBranchErrors({ ...branchErrors, name: undefined });
                  }
                }}
                placeholder="Enter branch name"
                className={getInputClass(Boolean(branchErrors.name))}
              />
              {branchErrors.name && (
                <p className="mt-1 text-xs text-red-600">{branchErrors.name}</p>
              )}
            </div>
            <div>
              <label
                htmlFor="branch-code"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Branch code (optional)
              </label>
              <input
                id="branch-code"
                type="text"
                value={branchForm.branchCode}
                onChange={(e) =>
                  setBranchForm({ ...branchForm, branchCode: e.target.value })
                }
                placeholder="Enter branch code"
                className={getInputClass(false)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="branch-area"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Area / locality *
              </label>
              <input
                id="branch-area"
                type="text"
                value={branchForm.area}
                onChange={(e) => {
                  setBranchForm({ ...branchForm, area: e.target.value });
                  if (branchErrors.area) {
                    setBranchErrors({ ...branchErrors, area: undefined });
                  }
                }}
                placeholder="Enter locality"
                className={getInputClass(Boolean(branchErrors.area))}
              />
              {branchErrors.area && (
                <p className="mt-1 text-xs text-red-600">{branchErrors.area}</p>
              )}
            </div>
            <div>
              <label
                htmlFor="branch-hours"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Operating hours
              </label>
              <input
                id="branch-hours"
                type="text"
                value={branchForm.operatingHours}
                onChange={(e) =>
                  setBranchForm({
                    ...branchForm,
                    operatingHours: e.target.value,
                  })
                }
                placeholder="Enter operating hours"
                className={getInputClass(false)}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="branch-address"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Full address *
            </label>
            <input
              id="branch-address"
              type="text"
              value={branchForm.address}
              onChange={(e) => {
                setBranchForm({ ...branchForm, address: e.target.value });
                if (branchErrors.address) {
                  setBranchErrors({ ...branchErrors, address: undefined });
                }
              }}
              placeholder="Building, street, landmark"
              className={getInputClass(Boolean(branchErrors.address))}
            />
            {branchErrors.address && (
              <p className="mt-1 text-xs text-red-600">
                {branchErrors.address}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="branch-city"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                City (optional)
              </label>
              <input
                id="branch-city"
                type="text"
                value={branchForm.city}
                onChange={(e) =>
                  setBranchForm({ ...branchForm, city: e.target.value })
                }
                placeholder="e.g. Bengaluru"
                className={getInputClass(false)}
              />
            </div>
            <div>
              <label
                htmlFor="branch-pincode"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                PIN code (optional)
              </label>
              <input
                id="branch-pincode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={branchForm.pinCode}
                onChange={(e) => {
                  setBranchForm({
                    ...branchForm,
                    pinCode: e.target.value.replace(/\D/g, ""),
                  });
                  if (branchErrors.pinCode) {
                    setBranchErrors({ ...branchErrors, pinCode: undefined });
                  }
                }}
                placeholder="6-digit PIN code"
                className={getInputClass(Boolean(branchErrors.pinCode))}
              />
              {branchErrors.pinCode && (
                <p className="mt-1 text-xs text-red-600">
                  {branchErrors.pinCode}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="branch-manager"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Branch manager *
              </label>
              <input
                id="branch-manager"
                type="text"
                value={branchForm.managerName}
                onChange={(e) => {
                  setBranchForm({
                    ...branchForm,
                    managerName: e.target.value,
                  });
                  if (branchErrors.managerName) {
                    setBranchErrors({
                      ...branchErrors,
                      managerName: undefined,
                    });
                  }
                }}
                placeholder="Enter manager name"
                className={getInputClass(Boolean(branchErrors.managerName))}
              />
              {branchErrors.managerName && (
                <p className="mt-1 text-xs text-red-600">
                  {branchErrors.managerName}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="branch-phone"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Contact number *
              </label>
              <input
                id="branch-phone"
                type="tel"
                value={branchForm.phone}
                onChange={(e) => {
                  setBranchForm({ ...branchForm, phone: e.target.value });
                  if (branchErrors.phone) {
                    setBranchErrors({ ...branchErrors, phone: undefined });
                  }
                }}
                placeholder="Enter contact number"
                className={getInputClass(Boolean(branchErrors.phone))}
              />
              {branchErrors.phone && (
                <p className="mt-1 text-xs text-red-600">
                  {branchErrors.phone}
                </p>
              )}
            </div>
          </div>

          <BranchLocationPicker
            latitude={branchForm.latitude}
            longitude={branchForm.longitude}
            latitudeError={branchErrors.latitude}
            longitudeError={branchErrors.longitude}
            defaultMapExpanded={Boolean(editingBranchId)}
            onChangeCoordinates={(lat, lng) => {
              setBranchForm((prev) => ({
                ...prev,
                latitude: lat,
                longitude: lng,
              }));
              if (branchErrors.latitude || branchErrors.longitude) {
                setBranchErrors((prev) => ({
                  ...prev,
                  latitude: undefined,
                  longitude: undefined,
                }));
              }
            }}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <input
                type="checkbox"
                checked={branchForm.isActive}
                onChange={(e) =>
                  setBranchForm({
                    ...branchForm,
                    isActive: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <span className="text-xs text-slate-700">
                <span className="font-semibold text-slate-900">
                  Branch is active
                </span>
                <span className="block text-[11px] text-slate-500">
                  Inactive branches are hidden from Nearby Shops and buyers.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <input
                type="checkbox"
                checked={branchForm.isDiscoverable}
                onChange={(e) =>
                  setBranchForm({
                    ...branchForm,
                    isDiscoverable: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <span className="text-xs text-slate-700">
                <span className="font-semibold text-slate-900">
                  Show on Nearby Shops map
                </span>
                <span className="block text-[11px] text-slate-500">
                  When enabled, buyers can discover this branch in Nearby Shops.
                  Turn off to hide it from discovery.
                </span>
              </span>
            </label>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeAddBranchModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingBranch}
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {editingBranchId ? "Update Branch" : "Save Branch"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Branch Confirmation Modal */}
      <Modal
        open={Boolean(deletingBranch)}
        onClose={() => setDeletingBranch(null)}
        title="Delete Shop Branch"
        subtitle="This removes the branch and any products assigned to it."
      >
        {deletingBranch && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600">
              Are you sure you want to remove branch{" "}
              <span className="font-semibold text-slate-900">
                {deletingBranch.name}
              </span>{" "}
              ({deletingBranch.branchCode})?
            </p>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeletingBranch(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteBranch(deletingBranch.id);
                  setDeletingBranch(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Delete Branch
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
