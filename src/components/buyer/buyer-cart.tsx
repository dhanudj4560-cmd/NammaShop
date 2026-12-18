"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useNammaShop } from "@/context/nammashop-context";
import {
  AlertCircleIcon,
  CartIcon,
  CheckCircleIcon,
  EmptyCatalogueIllustration,
  EmptyLocationIllustration,
  MapPinIcon,
  StoreIcon,
  TrashIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Order, ResolvedBranchCart, ResolvedCartItem } from "@/types/nammashop";

function getItemIssueLabel(item: ResolvedCartItem): string | null {
  if (item.issues.includes("shop_disconnected")) {
    return "Shop disconnected from this location";
  }
  if (item.issues.includes("branch_missing")) {
    return "Pickup branch no longer exists";
  }
  if (item.issues.includes("listing_missing")) {
    return "Listing removed by shop";
  }
  if (item.issues.includes("inactive_product")) {
    return "Hidden / inactive by shopkeeper";
  }
  if (item.issues.includes("out_of_stock")) {
    return "Out of stock at this branch";
  }
  if (item.issues.includes("insufficient_stock")) {
    return `Only ${item.availableStock} ${item.unit}(s) available`;
  }
  if (item.issues.includes("price_changed")) {
    return `Rate changed (₹${item.unitPriceSnapshot.toLocaleString("en-IN")} → ₹${item.currentWholesalePrice.toLocaleString("en-IN")})`;
  }
  return null;
}

export function BuyerCart() {
  const {
    locations,
    selectedLocationId,
    setSelectedLocationId,
    resolvedCarts,
    updateCartItemQuantity,
    removeCartItem,
    clearBranchCart,
    syncCartPrices,
    placeOrder,
  } = useNammaShop();

  const [notesByCartId, setNotesByCartId] = useState<Record<string, string>>(
    {}
  );
  const [recentPlacedOrder, setRecentPlacedOrder] = useState<Order | null>(
    null
  );

  const activeLocation =
    locations.find((loc) => loc.id === selectedLocationId) ??
    locations[0] ??
    null;

  const locationCarts = useMemo(() => {
    if (!activeLocation) return [];
    return resolvedCarts.filter((c) => c.locationId === activeLocation.id);
  }, [resolvedCarts, activeLocation]);

  const groupedByShop = useMemo(() => {
    const groups = new Map<
      string,
      { shopId: string; shopName: string; carts: ResolvedBranchCart[] }
    >();
    for (const cart of locationCarts) {
      const existing = groups.get(cart.shopId);
      if (existing) {
        existing.carts.push(cart);
      } else {
        groups.set(cart.shopId, {
          shopId: cart.shopId,
          shopName: cart.shopName,
          carts: [cart],
        });
      }
    }
    return Array.from(groups.values());
  }, [locationCarts]);

  const totalLocationItems = useMemo(
    () => locationCarts.reduce((sum, c) => sum + c.itemCount, 0),
    [locationCarts]
  );

  const totalLocationUnits = useMemo(
    () => locationCarts.reduce((sum, c) => sum + c.totalUnits, 0),
    [locationCarts]
  );

  const totalLocationSubtotal = useMemo(
    () => locationCarts.reduce((sum, c) => sum + c.subtotal, 0),
    [locationCarts]
  );

  const otherLocationCartCount = useMemo(() => {
    if (!activeLocation) return 0;
    return resolvedCarts.filter((c) => c.locationId !== activeLocation.id).length;
  }, [resolvedCarts, activeLocation]);

  if (!activeLocation) {
    return (
      <EmptyState
        illustration={<EmptyLocationIllustration />}
        title="Add your first business location."
        description="Create a business location in the Buyer Portal before adding items to branch carts."
        action={
          <Link
            href="/buyer"
            className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
          >
            Open Buyer Portal
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Location Switcher */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Branch Pickup Carts
              </h2>
              <Badge variant="green" dot>
                {locationCarts.length} Active{" "}
                {locationCarts.length === 1 ? "Cart" : "Carts"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Separate carts per{" "}
              <span className="font-medium text-slate-800">
                Shop &amp; Branch
              </span>{" "}
              for{" "}
              <span className="font-medium text-slate-800">
                {activeLocation.name}
              </span>{" "}
              ({activeLocation.area}) — ready for branch-specific pickup orders.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial">
              <label
                htmlFor="cart-location-select"
                className="shrink-0 text-xs font-medium text-slate-600"
              >
                Location:
              </label>
              <select
                id="cart-location-select"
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
              href="/buyer/catalogue"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              ← Browse Catalogue
            </Link>
          </div>
        </div>

        {locationCarts.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Branch Carts:{" "}
              <strong className="text-slate-900 tabular-nums">
                {locationCarts.length}
              </strong>
            </span>
            <span>
              Line Items:{" "}
              <strong className="text-slate-900 tabular-nums">
                {totalLocationItems}
              </strong>
            </span>
            <span>
              Total Units:{" "}
              <strong className="text-slate-900 tabular-nums">
                {totalLocationUnits}
              </strong>
            </span>
            <span>
              Combined Estimate:{" "}
              <strong className="text-slate-900 tabular-nums">
                ₹{totalLocationSubtotal.toLocaleString("en-IN")}
              </strong>
            </span>
            {otherLocationCartCount > 0 && (
              <span className="text-slate-400">
                ({otherLocationCartCount} other branch{" "}
                {otherLocationCartCount === 1 ? "cart" : "carts"} saved on other
                locations)
              </span>
            )}
          </div>
        )}
      </section>

      {/* Recently Placed Order Confirmation */}
      {recentPlacedOrder && (
        <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 shadow-[0_1px_2px_rgba(6,78,59,0.08)] sm:p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div className="flex items-start gap-2.5">
              <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div className="space-y-1">
                <p className="text-sm font-semibold">
                  Pickup order {recentPlacedOrder.orderNumber} placed
                </p>
                <p className="text-xs text-emerald-900">
                  Pickup from{" "}
                  <strong>
                    {recentPlacedOrder.shopName} ·{" "}
                    {recentPlacedOrder.branchName} (
                    {recentPlacedOrder.branchCode})
                  </strong>{" "}
                  for{" "}
                  <strong>{recentPlacedOrder.locationName}</strong> ·{" "}
                  {recentPlacedOrder.totalUnits} units · Total{" "}
                  <strong className="tabular-nums">
                    ₹{recentPlacedOrder.subtotal.toLocaleString("en-IN")}
                  </strong>
                </p>
                <p className="text-xs text-emerald-800">
                  Pickup verification code:{" "}
                  <span className="rounded bg-white px-2 py-0.5 font-mono font-bold text-emerald-900">
                    {recentPlacedOrder.pickupCode}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 self-start">
              <Link
                href="/buyer/orders"
                className="rounded-lg bg-emerald-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-900"
              >
                View Orders →
              </Link>
              <button
                type="button"
                onClick={() => setRecentPlacedOrder(null)}
                className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100/60"
              >
                Dismiss
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Carts Grouped by Shop and Branch */}
      {locationCarts.length === 0 ? (
        <EmptyState
          illustration={<EmptyCatalogueIllustration />}
          title={`No active carts for ${activeLocation.name}`}
          description="Browse your connected local shops in the Product Catalogue and add items. Each shop branch gets its own dedicated pickup cart."
          action={
            <Link
              href="/buyer/catalogue"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              <CartIcon className="h-3.5 w-3.5" />
              <span>Browse Product Catalogue</span>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {groupedByShop.map((shopGroup) => (
            <div key={shopGroup.shopId} className="space-y-3">
              {/* Shop Group Label */}
              <div className="flex flex-wrap items-center gap-2 px-1">
                <StoreIcon className="h-4 w-4 text-emerald-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {shopGroup.shopName}
                </h3>
                <Badge variant="neutral">
                  {shopGroup.carts.length}{" "}
                  {shopGroup.carts.length === 1 ? "Branch Cart" : "Branch Carts"}
                </Badge>
              </div>

              {/* Separate Branch Cart Cards */}
              {shopGroup.carts.map((cart) => {
                const hasBlockingIssues = !cart.canPlaceOrder;
                return (
                  <section
                    key={cart.id}
                    className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                  >
                    {/* Branch Cart Header */}
                    <div className="flex flex-col justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {cart.branchName}
                          </span>
                          {cart.branchCode && (
                            <Badge variant="outline">
                              <span className="font-mono">
                                {cart.branchCode}
                              </span>
                            </Badge>
                          )}
                          <Badge
                            variant={cart.canPlaceOrder ? "green" : "amber"}
                            dot
                          >
                            {cart.canPlaceOrder
                              ? "Ready for Pickup Order"
                              : "Review Needed"}
                          </Badge>
                        </div>
                        <p className="flex items-center gap-1 text-xs text-slate-500">
                          <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>
                            Pickup branch:{" "}
                            {cart.branchAddress || cart.branchArea}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {cart.hasPriceChanges && (
                          <button
                            type="button"
                            onClick={() => syncCartPrices(cart.id)}
                            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                          >
                            Accept Updated Prices
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => clearBranchCart(cart.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:border-red-200 hover:bg-red-50"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          <span>Clear Cart</span>
                        </button>
                      </div>
                    </div>

                    {/* Cart Validation Banners */}
                    {hasBlockingIssues && (
                      <div className="space-y-2 border-b border-slate-100 bg-amber-50/70 px-4 py-3 text-xs text-amber-950 sm:px-5">
                        {!cart.isShopConnected && (
                          <div className="flex items-start gap-2 text-red-800">
                            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                            <span>
                              This shop is disconnected from{" "}
                              <strong>{activeLocation.name}</strong>. Reconnect
                              it in the Buyer Portal or clear this cart.
                            </span>
                          </div>
                        )}
                        {cart.hasUnavailableItems && (
                          <div className="flex items-start gap-2 text-red-800">
                            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                            <span>
                              Some items are inactive or removed by the shop.
                              Remove unavailable items before placing the order.
                            </span>
                          </div>
                        )}
                        {cart.hasStockIssues && (
                          <div className="flex items-start gap-2 text-red-800">
                            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                            <span>
                              One or more items exceed live branch stock or are
                              out of stock. Adjust quantities or remove
                              unavailable items.
                            </span>
                          </div>
                        )}
                        {cart.hasPriceChanges && (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-amber-900">
                            <div className="flex items-start gap-2">
                              <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                              <span>
                                Shop prices changed since items were added to
                                this cart. Review the updated rates below and
                                click &ldquo;Accept Updated Prices&rdquo;.
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Cart Items Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[720px] text-left text-[13px]">
                        <thead className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-4 py-2.5 sm:px-5">Product</th>
                            <th className="px-4 py-2.5 sm:px-5">Pack</th>
                            <th className="px-4 py-2.5 sm:px-5">Unit Rate</th>
                            <th className="px-4 py-2.5 sm:px-5">Quantity</th>
                            <th className="px-4 py-2.5 sm:px-5">Line Total</th>
                            <th className="px-4 py-2.5 text-right sm:px-5">
                              Remove
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {cart.items.map((item) => {
                            const issueLabel = getItemIssueLabel(item);
                            const isListingUnavailable =
                              item.issues.includes("shop_disconnected") ||
                              item.issues.includes("branch_missing") ||
                              item.issues.includes("listing_missing") ||
                              item.issues.includes("inactive_product") ||
                              item.issues.includes("out_of_stock");

                            const decreaseQty =
                              item.availableStock > 0 &&
                              item.quantity > item.availableStock
                                ? item.availableStock
                                : item.quantity - 1;

                            return (
                              <tr
                                key={item.cartItemId}
                                className={
                                  issueLabel
                                    ? "bg-amber-50/30"
                                    : "hover:bg-slate-50/60"
                                }
                              >
                                <td className="px-4 py-3.5 sm:px-5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p className="font-medium text-slate-900">
                                      {item.name}
                                    </p>
                                    {item.brand && (
                                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                        {item.brand}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                                    {item.sku}
                                  </p>
                                  {issueLabel && (
                                    <p className="mt-1 inline-flex items-center gap-1 rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-700">
                                      {issueLabel}
                                    </p>
                                  )}
                                </td>
                                <td className="px-4 py-3.5 text-xs text-slate-700 sm:px-5">
                                  {item.packSize} / {item.unit}
                                </td>
                                <td className="px-4 py-3.5 tabular-nums sm:px-5">
                                  <p className="font-semibold text-slate-900">
                                    ₹
                                    {item.currentWholesalePrice.toLocaleString(
                                      "en-IN"
                                    )}
                                  </p>
                                  {item.hasPriceChanged ? (
                                    <p className="text-[11px] text-amber-700">
                                      Was ₹
                                      {item.unitPriceSnapshot.toLocaleString(
                                        "en-IN"
                                      )}
                                    </p>
                                  ) : (
                                    item.currentMrp >
                                      item.currentWholesalePrice && (
                                      <p className="text-[11px] text-slate-400 line-through">
                                        MRP ₹
                                        {item.currentMrp.toLocaleString(
                                          "en-IN"
                                        )}
                                      </p>
                                    )
                                  )}
                                </td>
                                <td className="px-4 py-3.5 sm:px-5">
                                  <div className="flex flex-col items-start gap-1">
                                    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateCartItemQuantity(
                                            cart.id,
                                            item.cartItemId,
                                            decreaseQty
                                          )
                                        }
                                        disabled={
                                          item.quantity <= 1 &&
                                          item.availableStock >= 1
                                        }
                                        aria-label={`Decrease quantity for ${item.name}`}
                                        className="px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        -
                                      </button>
                                      <span className="min-w-8 border-x border-slate-200 px-2 py-1 text-center text-xs font-semibold text-slate-900 tabular-nums">
                                        {item.quantity}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateCartItemQuantity(
                                            cart.id,
                                            item.cartItemId,
                                            item.quantity + 1
                                          )
                                        }
                                        disabled={
                                          isListingUnavailable ||
                                          item.quantity >= item.availableStock
                                        }
                                        aria-label={`Increase quantity for ${item.name}`}
                                        className="px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        +
                                      </button>
                                    </div>
                                    <span className="text-[11px] text-slate-500 tabular-nums">
                                      Stock: {item.availableStock} {item.unit}
                                      {item.availableStock === 1 ? "" : "s"}
                                    </span>
                                    {item.issues.includes(
                                      "insufficient_stock"
                                    ) &&
                                      item.availableStock > 0 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateCartItemQuantity(
                                              cart.id,
                                              item.cartItemId,
                                              item.availableStock
                                            )
                                          }
                                          className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800"
                                        >
                                          Cap to {item.availableStock}
                                        </button>
                                      )}
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 tabular-nums sm:px-5">
                                  <p className="font-semibold text-slate-900">
                                    ₹{item.lineSubtotal.toLocaleString("en-IN")}
                                  </p>
                                  {item.lineSavings > 0 && (
                                    <p className="text-[11px] text-emerald-700">
                                      Save ₹
                                      {item.lineSavings.toLocaleString("en-IN")}
                                    </p>
                                  )}
                                </td>
                                <td className="px-4 py-3.5 text-right sm:px-5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeCartItem(cart.id, item.cartItemId)
                                    }
                                    className="rounded-lg border border-slate-200 p-1.5 text-slate-400 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                    aria-label={`Remove ${item.name} from cart`}
                                    title="Remove item"
                                  >
                                    <TrashIcon className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Branch Cart Footer & Checkout */}
                    <div className="flex flex-col justify-between gap-4 border-t border-slate-100 bg-slate-50/40 px-4 py-4 sm:flex-row sm:items-end sm:px-5">
                      <div className="flex-1 sm:max-w-sm">
                        <label
                          htmlFor={`cart-notes-${cart.id}`}
                          className="mb-1 block text-[11px] font-medium text-slate-600"
                        >
                          Pickup instructions (optional)
                        </label>
                        <input
                          id={`cart-notes-${cart.id}`}
                          type="text"
                          value={notesByCartId[cart.id] ?? ""}
                          onChange={(e) =>
                            setNotesByCartId((prev) => ({
                              ...prev,
                              [cart.id]: e.target.value,
                            }))
                          }
                          placeholder="e.g. Morning pickup at 9 AM"
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                        />
                      </div>

                      <div className="flex flex-col items-start gap-2 sm:items-end">
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums">
                          <span>
                            Units:{" "}
                            <strong className="text-slate-900">
                              {cart.totalUnits}
                            </strong>
                          </span>
                          {cart.totalSavings > 0 && (
                            <span className="text-emerald-700">
                              Savings: ₹
                              {cart.totalSavings.toLocaleString("en-IN")}
                            </span>
                          )}
                          <span className="text-sm font-semibold text-slate-900">
                            Subtotal: ₹{cart.subtotal.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={!cart.canPlaceOrder}
                          onClick={() => {
                            const res = placeOrder(
                              cart.id,
                              notesByCartId[cart.id]
                            );
                            if (res.ok && res.order) {
                              setRecentPlacedOrder(res.order);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
                        >
                          <CheckCircleIcon className="h-3.5 w-3.5" />
                          <span>Place Pickup Order</span>
                        </button>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
