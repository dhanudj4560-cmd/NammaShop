"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useNammaShop } from "@/context/nammashop-context";
import { PRODUCT_CATEGORIES } from "@/data/sample-data";
import {
  CartIcon,
  EmptyCatalogueIllustration,
  EmptyLocationIllustration,
  EmptyShopIllustration,
  SearchIcon,
} from "@/components/icons";
import { Badge, StockStatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { getStockStatus } from "@/types/nammashop";

export function BuyerCatalogue() {
  const {
    locations,
    selectedLocationId,
    setSelectedLocationId,
    platformShops: shops,
    platformBranches: branches,
    resolvedInventory,
    resolvedCarts,
    selectedCatalogueShopId,
    setSelectedCatalogueShopId,
    addToCart,
    setActiveRole,
  } = useNammaShop();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<string>("all");
  const [selectedBranchFilter, setSelectedBranchFilter] =
    useState<string>("all");
  const [qtyByInventoryId, setQtyByInventoryId] = useState<
    Record<string, number>
  >({});

  const activeLocation =
    locations.find((loc) => loc.id === selectedLocationId) ??
    locations[0] ??
    null;

  const connectedShops = useMemo(() => {
    if (!activeLocation) return [];
    return shops.filter((shop) =>
      activeLocation.connectedShopIds.includes(shop.id)
    );
  }, [shops, activeLocation]);

  const effectiveShopId =
    selectedCatalogueShopId === "all" ||
    connectedShops.some((s) => s.id === selectedCatalogueShopId)
      ? selectedCatalogueShopId
      : "all";

  const availableBranches = useMemo(() => {
    const allowedShopIds =
      effectiveShopId === "all"
        ? new Set(connectedShops.map((s) => s.id))
        : new Set([effectiveShopId]);
    return branches.filter((b) => allowedShopIds.has(b.shopId));
  }, [branches, connectedShops, effectiveShopId]);

  const effectiveBranchId =
    selectedBranchFilter === "all" ||
    availableBranches.some((b) => b.id === selectedBranchFilter)
      ? selectedBranchFilter
      : "all";

  const locationCarts = useMemo(() => {
    if (!activeLocation) return [];
    return resolvedCarts.filter((c) => c.locationId === activeLocation.id);
  }, [resolvedCarts, activeLocation]);

  const locationCartItemCount = useMemo(
    () => locationCarts.reduce((sum, c) => sum + c.itemCount, 0),
    [locationCarts]
  );

  const locationCartSubtotal = useMemo(
    () => locationCarts.reduce((sum, c) => sum + c.subtotal, 0),
    [locationCarts]
  );

  const cartQtyByInventoryId = useMemo(() => {
    const map = new Map<string, number>();
    for (const cart of locationCarts) {
      for (const item of cart.items) {
        map.set(item.inventoryId, (map.get(item.inventoryId) ?? 0) + item.quantity);
      }
    }
    return map;
  }, [locationCarts]);

  const connectedProductsCount = useMemo(() => {
    if (!activeLocation) return 0;
    return resolvedInventory.filter(
      (p) => p.isActive && activeLocation.connectedShopIds.includes(p.shopId)
    ).length;
  }, [resolvedInventory, activeLocation]);

  const filteredProducts = useMemo(() => {
    if (!activeLocation) return [];
    return resolvedInventory.filter((product) => {
      if (!product.isActive) return false;
      if (!activeLocation.connectedShopIds.includes(product.shopId)) {
        return false;
      }
      if (effectiveShopId !== "all" && product.shopId !== effectiveShopId) {
        return false;
      }
      if (
        effectiveBranchId !== "all" &&
        product.branchId !== effectiveBranchId
      ) {
        return false;
      }
      if (
        selectedCategory !== "all" &&
        product.category !== selectedCategory
      ) {
        return false;
      }
      const status = getStockStatus(
        product.stockQuantity,
        product.reorderThreshold
      );
      if (availabilityFilter === "in-stock" && status !== "In Stock") {
        return false;
      }
      if (availabilityFilter === "available" && status === "Out of Stock") {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = product.name.toLowerCase().includes(q);
        const matchesBrand = (product.brand ?? "").toLowerCase().includes(q);
        const matchesSku = product.sku.toLowerCase().includes(q);
        const matchesCat = product.category.toLowerCase().includes(q);
        if (!matchesName && !matchesBrand && !matchesSku && !matchesCat) {
          return false;
        }
      }
      return true;
    });
  }, [
    resolvedInventory,
    activeLocation,
    effectiveShopId,
    effectiveBranchId,
    selectedCategory,
    availabilityFilter,
    searchQuery,
  ]);

  const handleSetRowQty = (
    inventoryId: string,
    nextValue: number,
    maxAddable: number
  ) => {
    const safeMax = Math.max(1, maxAddable);
    const clamped = Math.max(1, Math.min(safeMax, Math.floor(nextValue) || 1));
    setQtyByInventoryId((prev) => ({
      ...prev,
      [inventoryId]: clamped,
    }));
  };

  if (!activeLocation) {
    return (
      <div className="space-y-6">
        <EmptyState
          illustration={<EmptyLocationIllustration />}
          title="Add your first business location."
          description="Set up a business location in the Buyer Portal, then connect trusted local provision shops to browse their catalogues."
          action={
            <Link
              href="/buyer"
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              Open Buyer Portal
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Location & Context Bar */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Shop-Specific Wholesale Catalogues
              </h2>
              <Badge variant="green" dot>
                {connectedShops.length} Connected{" "}
                {connectedShops.length === 1 ? "Shop" : "Shops"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Viewing wholesale prices and branch availability for{" "}
              <span className="font-medium text-slate-800">
                {activeLocation.name}
              </span>{" "}
              ({activeLocation.area})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial">
              <label
                htmlFor="buyer-location-select"
                className="shrink-0 text-xs font-medium text-slate-600"
              >
                Location:
              </label>
              <select
                id="buyer-location-select"
                value={activeLocation.id}
                onChange={(e) => setSelectedLocationId(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15 sm:w-auto"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.area})
                  </option>
                ))}
              </select>
            </div>
            <Link
              href="/buyer"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              ← Buyer Portal
            </Link>
            <Link
              href="/buyer/cart"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
            >
              <CartIcon className="h-3.5 w-3.5" />
              <span>Branch Carts ({locationCartItemCount})</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Active Location Carts Quick Strip */}
      {locationCarts.length > 0 && (
        <section className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 sm:flex-row sm:items-center sm:px-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-950">
            <CartIcon className="h-4 w-4 text-emerald-700" />
            <span>
              <strong className="font-semibold">{locationCarts.length}</strong>{" "}
              active branch {locationCarts.length === 1 ? "cart" : "carts"} for{" "}
              <strong className="font-semibold">{activeLocation.name}</strong>{" "}
              · {locationCartItemCount}{" "}
              {locationCartItemCount === 1 ? "item" : "items"} · Subtotal{" "}
              <strong className="font-semibold tabular-nums">
                ₹{locationCartSubtotal.toLocaleString("en-IN")}
              </strong>
            </span>
          </div>
          <Link
            href="/buyer/cart"
            className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 sm:self-auto"
          >
            <span>Review Branch Carts →</span>
          </Link>
        </section>
      )}

      {connectedShops.length === 0 ? (
        <EmptyState
          illustration={<EmptyShopIllustration />}
          title="Connect your trusted local shop."
          description={`Connect a local grocery or provision shop to ${activeLocation.name} in the Buyer Portal to browse its wholesale catalogue.`}
          action={
            <Link
              href="/buyer"
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              Connect Shop in Buyer Portal
            </Link>
          }
        />
      ) : (
        <>
          {/* Shop Tabs + Filters */}
          <section className="space-y-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-3.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedCatalogueShopId("all");
                  setSelectedBranchFilter("all");
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  effectiveShopId === "all"
                    ? "bg-emerald-800 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                }`}
              >
                All Connected Shops ({connectedShops.length})
              </button>
              {connectedShops.map((shop) => (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => {
                    setSelectedCatalogueShopId(shop.id);
                    setSelectedBranchFilter("all");
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    effectiveShopId === shop.id
                      ? "bg-emerald-800 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                  }`}
                >
                  {shop.name}
                </button>
              ))}
            </div>

            <div className="grid gap-3 md:grid-cols-5">
              <div className="relative md:col-span-2">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by product name, brand, SKU, or category..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div>
                <select
                  value={effectiveBranchId}
                  onChange={(e) => setSelectedBranchFilter(e.target.value)}
                  aria-label="Filter by shop branch"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                >
                  <option value="all">
                    All Branches ({availableBranches.length})
                  </option>
                  {availableBranches.map((branch) => {
                    const branchShop = shops.find(
                      (s) => s.id === branch.shopId
                    );
                    return (
                      <option key={branch.id} value={branch.id}>
                        {effectiveShopId === "all" && branchShop
                          ? `${branchShop.name} · `
                          : ""}
                        {branch.name} ({branch.branchCode})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  aria-label="Filter by category"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                >
                  <option value="all">All Categories</option>
                  {PRODUCT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <select
                  value={availabilityFilter}
                  onChange={(e) => setAvailabilityFilter(e.target.value)}
                  aria-label="Filter by stock availability"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                >
                  <option value="all">All Stock Statuses</option>
                  <option value="available">Available (In & Low Stock)</option>
                  <option value="in-stock">In Stock Only</option>
                </select>
              </div>
            </div>
          </section>

          {/* Catalogue Content */}
          {connectedProductsCount === 0 ? (
            <EmptyState
              illustration={<EmptyCatalogueIllustration />}
              title="No catalogue items listed yet"
              description="The connected local shops do not have any products listed yet. Products added via the Shopkeeper Portal will appear here."
              action={
                <Link
                  href="/shopkeeper/products"
                  onClick={() => setActiveRole("shopkeeper")}
                  className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                >
                  Manage Products in Shopkeeper Portal
                </Link>
              }
            />
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              compact
              illustration={<EmptyCatalogueIllustration />}
              title="No matching catalogue items"
              description="Adjust your search term, branch, category, or stock status filters to view available wholesale listings."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedBranchFilter("all");
                    setSelectedCategory("all");
                    setAvailabilityFilter("all");
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear All Filters
                </button>
              }
            />
          ) : (
            <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
                <p className="text-xs font-medium text-slate-600">
                  Showing{" "}
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {filteredProducts.length}
                  </span>{" "}
                  wholesale items
                </p>
                <p className="text-[11px] text-slate-400">
                  Items added go to separate pickup carts per shop &amp; branch
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-[13px]">
                  <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-3 sm:px-3.5">Item &amp; SKU</th>
                      <th className="px-3 py-3 sm:px-3.5">Category</th>
                      <th className="px-3 py-3 sm:px-3.5">Shop &amp; Branch</th>
                      <th className="px-3 py-3 sm:px-3.5">Pack</th>
                      <th className="px-3 py-3 sm:px-3.5">Wholesale Rate</th>
                      <th className="px-3 py-3 sm:px-3.5">Stock</th>
                      <th className="px-3 py-3 text-right sm:px-3.5">
                        Add to Cart
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((product) => {
                      const shop = shops.find((s) => s.id === product.shopId);
                      const branch = branches.find(
                        (b) => b.id === product.branchId
                      );
                      const status = getStockStatus(
                        product.stockQuantity,
                        product.reorderThreshold
                      );
                      const discountPct =
                        product.mrp > product.wholesalePrice
                          ? Math.round(
                              ((product.mrp - product.wholesalePrice) /
                                product.mrp) *
                                100
                            )
                          : 0;

                      const inCartQty =
                        cartQtyByInventoryId.get(product.inventoryId) ?? 0;
                      const remainingAddable = Math.max(
                        0,
                        product.stockQuantity - inCartQty
                      );
                      const isAvailable =
                        product.isActive && product.stockQuantity > 0;
                      const rawQty = qtyByInventoryId[product.inventoryId] ?? 1;
                      const selectedQty =
                        remainingAddable > 0
                          ? Math.min(Math.max(1, rawQty), remainingAddable)
                          : 1;

                      return (
                        <tr
                          key={product.inventoryId}
                          className="hover:bg-slate-50/70"
                        >
                          <td className="px-3 py-3 sm:px-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-medium text-slate-900">
                                {product.name}
                              </p>
                              {product.brand && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                  {product.brand}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {product.sku}
                            </p>
                          </td>
                          <td className="px-3 py-3 sm:px-3.5">
                            <Badge variant="outline">{product.category}</Badge>
                          </td>
                          <td className="px-3 py-3 text-xs sm:px-3.5">
                            <p className="font-medium text-slate-800">
                              {shop?.name}
                            </p>
                            <p className="text-slate-500">
                              {branch?.name} ({branch?.area})
                            </p>
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap sm:px-3.5">
                            <span className="font-medium">
                              {product.packSize}
                            </span>{" "}
                            <span className="text-slate-500">
                              / {product.unit}
                            </span>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap tabular-nums sm:px-3.5">
                            <div className="flex items-baseline gap-1.5">
                              <span className="font-semibold text-slate-900">
                                ₹{product.wholesalePrice.toLocaleString("en-IN")}
                              </span>
                              <span className="text-xs text-slate-400 line-through">
                                ₹{product.mrp.toLocaleString("en-IN")}
                              </span>
                            </div>
                            {discountPct > 0 && (
                              <p className="text-[11px] font-medium text-emerald-700">
                                {discountPct}% off
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-3 sm:px-3.5">
                            <div className="flex flex-col items-start gap-1">
                              <StockStatusBadge status={status} />
                              <span className="whitespace-nowrap text-xs text-slate-500 tabular-nums">
                                {product.stockQuantity} {product.unit}
                                {product.stockQuantity === 1 ? "" : "s"}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right sm:px-3.5">
                            <div className="flex flex-col items-end gap-1.5">
                              {!isAvailable ? (
                                <Badge variant="red">
                                  {product.stockQuantity <= 0
                                    ? "Out of Stock"
                                    : "Unavailable"}
                                </Badge>
                              ) : remainingAddable <= 0 ? (
                                <Badge variant="amber">Max in Cart</Badge>
                              ) : (
                                <div className="inline-flex items-center gap-1.5">
                                  <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSetRowQty(
                                          product.inventoryId,
                                          selectedQty - 1,
                                          remainingAddable
                                        )
                                      }
                                      disabled={selectedQty <= 1}
                                      aria-label={`Decrease quantity for ${product.name}`}
                                      className="px-1.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      -
                                    </button>
                                    <input
                                      type="number"
                                      min={1}
                                      max={remainingAddable}
                                      value={selectedQty}
                                      aria-label={`Quantity for ${product.name}`}
                                      onChange={(e) =>
                                        handleSetRowQty(
                                          product.inventoryId,
                                          Number(e.target.value),
                                          remainingAddable
                                        )
                                      }
                                      className="w-9 border-x border-slate-200 py-1 text-center text-xs font-semibold text-slate-900 tabular-nums focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSetRowQty(
                                          product.inventoryId,
                                          selectedQty + 1,
                                          remainingAddable
                                        )
                                      }
                                      disabled={selectedQty >= remainingAddable}
                                      aria-label={`Increase quantity for ${product.name}`}
                                      className="px-1.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      +
                                    </button>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = addToCart({
                                        locationId: activeLocation.id,
                                        shopId: product.shopId,
                                        branchId: product.branchId,
                                        inventoryId: product.inventoryId,
                                        quantity: selectedQty,
                                      });
                                      if (res.ok) {
                                        setQtyByInventoryId((prev) => ({
                                          ...prev,
                                          [product.inventoryId]: 1,
                                        }));
                                      }
                                    }}
                                    className="whitespace-nowrap rounded-lg bg-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                                  >
                                    Add to Cart
                                  </button>
                                </div>
                              )}

                              {inCartQty > 0 && (
                                <Link
                                  href="/buyer/cart"
                                  className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                                >
                                  <span>
                                    In Cart: {inCartQty} {product.unit}
                                    {inCartQty === 1 ? "" : "s"}
                                  </span>
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
