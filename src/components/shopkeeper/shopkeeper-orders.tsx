"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useNammaShop } from "@/context/nammashop-context";
import {
  BuildingIcon,
  CheckCircleIcon,
  EmptyInventoryIllustration,
  EmptyShopIllustration,
  MapPinIcon,
  OrdersIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { MonthlyLedgerEntry, Order, OrderStatus } from "@/types/nammashop";

function getLedgerBadgeMeta(entry: MonthlyLedgerEntry): {
  label: string;
  variant: "green" | "amber" | "red" | "neutral" | "outline";
} {
  switch (entry.status) {
    case "pending":
      return {
        label: `Monthly Ledger Pending (₹${entry.amount.toLocaleString("en-IN")})`,
        variant: "amber",
      };
    case "accepted":
      return {
        label: `Added to Monthly Ledger (₹${entry.amount.toLocaleString("en-IN")})`,
        variant: "green",
      };
    case "settled":
      return {
        label: `Monthly Ledger Settled (₹${entry.amount.toLocaleString("en-IN")})`,
        variant: "outline",
      };
    case "rejected":
      return {
        label: "Monthly Ledger Declined",
        variant: "red",
      };
  }
}

type ShopkeeperOrderFilter =
  | "all"
  | "pending_confirmation"
  | "confirmed"
  | "ready_for_pickup"
  | "completed"
  | "cancelled";

function getOrderStatusMeta(status: OrderStatus): {
  label: string;
  variant: "green" | "amber" | "red" | "neutral" | "outline";
} {
  switch (status) {
    case "pending_confirmation":
      return { label: "Pending", variant: "amber" };
    case "confirmed":
      return { label: "Confirmed", variant: "outline" };
    case "packing":
      return { label: "Packing", variant: "neutral" };
    case "ready_for_pickup":
      return { label: "Ready for Pickup", variant: "green" };
    case "completed":
      return { label: "Completed", variant: "green" };
    case "cancelled":
      return { label: "Cancelled", variant: "red" };
  }
}

function formatOrderDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function ShopkeeperOrders() {
  const {
    shops,
    activeShopId,
    setActiveShopId,
    shopkeeperBranches,
    selectedBranchId,
    setSelectedBranchId,
    orders,
    monthlyLedgerEntries,
    updateOrderStatus,
    cancelOrder,
    respondToMonthlyLedgerEntry,
    focusedOrderId,
    setFocusedOrderId,
  } = useNammaShop();

  const [statusFilter, setStatusFilter] =
    useState<ShopkeeperOrderFilter>("all");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [completingOrder, setCompletingOrder] = useState<Order | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);

  const activeShop =
    shops.find((s) => s.id === activeShopId) ?? shops[0] ?? null;

  const shopOrders = useMemo(() => {
    if (!activeShop) return [];
    return orders.filter((order) => order.shopId === activeShop.id);
  }, [orders, activeShop]);

  const latestLedgerByOrder = useMemo(() => {
    const map = new Map<string, MonthlyLedgerEntry>();
    if (!activeShop) return map;
    for (const entry of monthlyLedgerEntries) {
      if (entry.shopId !== activeShop.id) continue;
      if (!map.has(entry.orderId)) {
        map.set(entry.orderId, entry);
      }
    }
    return map;
  }, [monthlyLedgerEntries, activeShop]);

  const effectiveBranchId =
    selectedBranchId === "all" ||
    shopkeeperBranches.some((b) => b.id === selectedBranchId)
      ? selectedBranchId
      : "all";

  const branchScopedOrders = useMemo(() => {
    if (effectiveBranchId === "all") return shopOrders;
    return shopOrders.filter((order) => order.branchId === effectiveBranchId);
  }, [shopOrders, effectiveBranchId]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === "all") return branchScopedOrders;
    if (statusFilter === "confirmed") {
      return branchScopedOrders.filter(
        (o) => o.status === "confirmed" || o.status === "packing"
      );
    }
    return branchScopedOrders.filter((o) => o.status === statusFilter);
  }, [branchScopedOrders, statusFilter]);

  const resolvedOrderId = selectedOrderId ?? focusedOrderId;
  const selectedOrder = useMemo(
    () =>
      resolvedOrderId
        ? shopOrders.find((o) => o.id === resolvedOrderId) ?? null
        : null,
    [shopOrders, resolvedOrderId]
  );

  if (!activeShop) {
    return (
      <EmptyState
        illustration={<EmptyShopIllustration />}
        title="Register your first shop."
        description="Register a provision shop in the Shopkeeper Portal before managing incoming branch pickup orders."
        action={
          <Link
            href="/shopkeeper"
            className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
          >
            Open Shopkeeper Portal
          </Link>
        }
      />
    );
  }

  const pendingCount = branchScopedOrders.filter(
    (o) => o.status === "pending_confirmation"
  ).length;
  const confirmedCount = branchScopedOrders.filter(
    (o) => o.status === "confirmed" || o.status === "packing"
  ).length;
  const readyCount = branchScopedOrders.filter(
    (o) => o.status === "ready_for_pickup"
  ).length;
  const completedCount = branchScopedOrders.filter(
    (o) => o.status === "completed"
  ).length;
  const cancelledCount = branchScopedOrders.filter(
    (o) => o.status === "cancelled"
  ).length;

  const filterTabs: {
    key: ShopkeeperOrderFilter;
    label: string;
    count: number;
  }[] = [
    { key: "all", label: "All Orders", count: branchScopedOrders.length },
    { key: "pending_confirmation", label: "Pending", count: pendingCount },
    { key: "confirmed", label: "Confirmed", count: confirmedCount },
    { key: "ready_for_pickup", label: "Ready for Pickup", count: readyCount },
    { key: "completed", label: "Completed", count: completedCount },
    { key: "cancelled", label: "Cancelled", count: cancelledCount },
  ];

  const renderOrderActions = (order: Order) => {
    const canCancel =
      order.status !== "completed" && order.status !== "cancelled";

    return (
      <div className="flex flex-wrap items-center gap-2">
        {order.status === "pending_confirmation" && (
          <button
            type="button"
            onClick={() => updateOrderStatus(order.id, "confirmed")}
            className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
          >
            Confirm Order
          </button>
        )}

        {(order.status === "confirmed" || order.status === "packing") && (
          <button
            type="button"
            onClick={() => updateOrderStatus(order.id, "ready_for_pickup")}
            className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
          >
            Mark Ready for Pickup
          </button>
        )}

        {order.status === "ready_for_pickup" && (
          <button
            type="button"
            onClick={() => setCompletingOrder(order)}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Complete Order
          </button>
        )}

        {canCancel && (
          <button
            type="button"
            onClick={() => setCancellingOrder(order)}
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
          >
            Cancel Order
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-slate-900">
                {activeShop.name} · Orders
              </h2>
              <Badge variant="green" dot>
                Shopkeeper Portal
              </Badge>
              {pendingCount > 0 && (
                <Badge variant="amber" dot>
                  {pendingCount} Pending
                </Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Confirm incoming branch orders, prepare items for pickup, verify
              pickup codes, and manage cancellations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {shops.length > 1 && (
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
            <Link
              href="/shopkeeper"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              ← Shopkeeper Portal
            </Link>
            <Link
              href="/shopkeeper/ledger"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Monthly Ledger
            </Link>
            <Link
              href="/shopkeeper/inventory"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Inventory Overview
            </Link>
          </div>
        </div>
      </section>

      {/* Branch & Status Filter Bar */}
      {shopOrders.length > 0 && (
        <section className="space-y-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-3">
            <button
              type="button"
              onClick={() => setSelectedBranchId("all")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                effectiveBranchId === "all"
                  ? "bg-emerald-800 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              }`}
            >
              All Branches ({shopOrders.length})
            </button>
            {shopkeeperBranches.map((branch) => {
              const branchCount = shopOrders.filter(
                (o) => o.branchId === branch.id
              ).length;
              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => setSelectedBranchId(branch.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    effectiveBranchId === branch.id
                      ? "bg-emerald-800 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                  }`}
                >
                  {branch.branchCode} · {branch.area} ({branchCount})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {filterTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === tab.key
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Orders List or Empty State */}
      {shopOrders.length === 0 ? (
        <EmptyState
          illustration={<EmptyInventoryIllustration />}
          title={`No incoming orders for ${activeShop.name} yet`}
          description="When connected buyers place pickup orders from the Buyer Catalogue and Branch Carts, they will appear here for confirmation and fulfillment."
          action={
            <Link
              href="/shopkeeper/products"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              <OrdersIcon className="h-3.5 w-3.5" />
              <span>Manage Product Catalogue</span>
            </Link>
          }
        />
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          compact
          illustration={<EmptyInventoryIllustration />}
          title="No matching orders"
          description="No pickup orders match the selected branch and status filters."
          action={
            <button
              type="button"
              onClick={() => {
                setSelectedBranchId("all");
                setStatusFilter("all");
              }}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const statusMeta = getOrderStatusMeta(order.status);
            const ledgerEntry = latestLedgerByOrder.get(order.id);
            return (
              <section
                key={order.id}
                className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <Badge variant={statusMeta.variant} dot>
                        {statusMeta.label}
                      </Badge>
                      {order.status === "cancelled" && order.stockRestored && (
                        <Badge variant="neutral">Stock Restored</Badge>
                      )}
                      {ledgerEntry && (
                        <Badge
                          variant={getLedgerBadgeMeta(ledgerEntry).variant}
                          dot
                        >
                          {getLedgerBadgeMeta(ledgerEntry).label}
                        </Badge>
                      )}
                      <span className="text-xs text-slate-400">
                        {formatOrderDate(order.createdAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                        <BuildingIcon className="h-3.5 w-3.5 text-emerald-700" />
                        <span>
                          {order.locationName} ({order.locationArea})
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPinIcon className="h-3.5 w-3.5 text-slate-400" />
                        <span>
                          Branch: {order.branchName} ({order.branchCode})
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        Pickup Code:{" "}
                        <span className="font-mono font-bold text-slate-900">
                          {order.pickupCode}
                        </span>
                      </span>
                    </div>

                    {/* Items Summary */}
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {order.items.slice(0, 3).map((item) => (
                        <span
                          key={item.id}
                          className="rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                        >
                          {item.productName} × {item.quantity} {item.unit}
                        </span>
                      ))}
                      {order.items.length > 3 && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          +{order.items.length - 3} more
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-start justify-between gap-3 border-t border-slate-100 pt-3 lg:items-end lg:border-t-0 lg:pt-0">
                    <div className="text-left lg:text-right">
                      <p className="text-xs text-slate-500 tabular-nums">
                        {order.itemCount}{" "}
                        {order.itemCount === 1 ? "item" : "items"} ·{" "}
                        {order.totalUnits} units
                      </p>
                      <p className="text-base font-semibold text-slate-900 tabular-nums">
                        ₹{order.subtotal.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFocusedOrderId(null);
                          setSelectedOrderId(order.id);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900"
                      >
                        View Details
                      </button>
                      {ledgerEntry?.status === "pending" && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              respondToMonthlyLedgerEntry(
                                ledgerEntry.id,
                                "accepted"
                              )
                            }
                            className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                          >
                            Accept Monthly Ledger (₹
                            {ledgerEntry.amount.toLocaleString("en-IN")})
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              respondToMonthlyLedgerEntry(
                                ledgerEntry.id,
                                "rejected"
                              )
                            }
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {renderOrderActions(order)}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Shopkeeper Order Details Modal */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => {
          setSelectedOrderId(null);
          setFocusedOrderId(null);
        }}
        title={
          selectedOrder
            ? `Order ${selectedOrder.orderNumber}`
            : "Order Details"
        }
        subtitle={
          selectedOrder
            ? `Placed on ${formatOrderDate(selectedOrder.createdAt)}`
            : undefined
        }
      >
        {selectedOrder && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
              <div>
                <p className="text-xs text-slate-500">Current Status</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant={getOrderStatusMeta(selectedOrder.status).variant}
                    dot
                  >
                    {getOrderStatusMeta(selectedOrder.status).label}
                  </Badge>
                  {selectedOrder.status === "cancelled" &&
                    selectedOrder.stockRestored && (
                      <Badge variant="neutral">Stock Restored</Badge>
                    )}
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium text-slate-500">
                  Pickup Verification Code
                </p>
                <p className="mt-0.5 rounded border border-slate-300 bg-white px-2.5 py-0.5 font-mono text-sm font-bold text-slate-900">
                  {selectedOrder.pickupCode}
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3 text-xs">
                <p className="font-semibold text-slate-800">Buyer Location</p>
                <p className="mt-1 font-medium text-slate-900">
                  {selectedOrder.locationName}
                </p>
                <p className="text-slate-600">{selectedOrder.locationArea}</p>
                <p className="mt-1 text-slate-500">
                  {selectedOrder.locationAddress}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 text-xs">
                <p className="font-semibold text-slate-800">Pickup Branch</p>
                <p className="mt-1 font-medium text-slate-900">
                  {selectedOrder.branchName} ({selectedOrder.branchCode})
                </p>
                <p className="mt-1 text-slate-500">
                  {selectedOrder.branchAddress}
                </p>
                <p className="text-slate-500">
                  Phone: {selectedOrder.branchPhone}
                </p>
              </div>
            </div>

            {selectedOrder.notes && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Buyer notes:
                </span>{" "}
                {selectedOrder.notes}
              </div>
            )}

            <div className="overflow-hidden rounded-lg border border-slate-200">
              <div className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Order Items Snapshot ({selectedOrder.itemCount})
              </div>
              <div className="divide-y divide-slate-100">
                {selectedOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-medium text-slate-900">
                          {item.productName}
                        </p>
                        {item.brand && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                            {item.brand}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        <span className="font-mono">{item.sku}</span> ·{" "}
                        {item.packSize} / {item.unit} · ₹
                        {item.unitWholesalePrice.toLocaleString("en-IN")} ×{" "}
                        {item.quantity}
                      </p>
                    </div>
                    <p className="shrink-0 font-semibold text-slate-900 tabular-nums">
                      ₹{item.lineTotal.toLocaleString("en-IN")}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs">
              <div className="flex justify-between text-sm font-semibold text-slate-900 tabular-nums">
                <span>Order Total ({selectedOrder.totalUnits} units)</span>
                <span>₹{selectedOrder.subtotal.toLocaleString("en-IN")}</span>
              </div>
              {selectedOrder.confirmedAt && (
                <p className="pt-1 text-[11px] text-slate-500">
                  Confirmed: {formatOrderDate(selectedOrder.confirmedAt)}
                </p>
              )}
              {selectedOrder.readyAt && (
                <p className="text-[11px] text-slate-500">
                  Ready for pickup: {formatOrderDate(selectedOrder.readyAt)}
                </p>
              )}
              {selectedOrder.completedAt && (
                <p className="text-[11px] text-emerald-700">
                  Completed: {formatOrderDate(selectedOrder.completedAt)}
                </p>
              )}
              {selectedOrder.cancelledAt && (
                <p className="text-[11px] text-red-600">
                  Cancelled: {formatOrderDate(selectedOrder.cancelledAt)}
                </p>
              )}
            </div>

            {(selectedOrder.status !== "completed" &&
              selectedOrder.status !== "cancelled") && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                {renderOrderActions(selectedOrder)}
              </div>
            )}

            {selectedOrder.status === "completed" && (() => {
              const modalEntry = latestLedgerByOrder.get(selectedOrder.id);
              if (!modalEntry) return null;
              return (
                <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Monthly Ledger Request ({modalEntry.billingMonth})
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        Requested Amount: ₹
                        {modalEntry.amount.toLocaleString("en-IN")}
                      </p>
                      {modalEntry.note && (
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Note: {modalEntry.note}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant={getLedgerBadgeMeta(modalEntry).variant}
                      dot
                    >
                      {getLedgerBadgeMeta(modalEntry).label}
                    </Badge>
                  </div>
                  {modalEntry.status === "pending" && (
                    <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-200/80 pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          respondToMonthlyLedgerEntry(modalEntry.id, "rejected")
                        }
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          respondToMonthlyLedgerEntry(modalEntry.id, "accepted")
                        }
                        className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                      >
                        Accept to Monthly Ledger
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </Modal>

      {/* Complete Order Verification Modal */}
      <Modal
        open={Boolean(completingOrder)}
        onClose={() => setCompletingOrder(null)}
        title="Confirm Order Completion"
        subtitle="Verify the buyer's pickup code before marking this order completed."
      >
        {completingOrder && (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
              <p>
                Order{" "}
                <strong className="font-mono">
                  {completingOrder.orderNumber}
                </strong>{" "}
                for <strong>{completingOrder.locationName}</strong> (
                {completingOrder.branchName} · {completingOrder.branchCode})
              </p>
              <p className="mt-1.5">
                Pickup Verification Code:{" "}
                <span className="rounded border border-emerald-300 bg-white px-2 py-0.5 font-mono text-sm font-bold text-emerald-900">
                  {completingOrder.pickupCode}
                </span>
              </p>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Once marked completed, this pickup order is finalized and cannot
              be cancelled or reopened.
            </p>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setCompletingOrder(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(completingOrder.id, "completed");
                  setCompletingOrder(null);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
              >
                <CheckCircleIcon className="h-3.5 w-3.5" />
                <span>Confirm Completion</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel Order Confirmation Modal */}
      <Modal
        open={Boolean(cancellingOrder)}
        onClose={() => setCancellingOrder(null)}
        title="Cancel Pickup Order"
        subtitle="Cancelled orders cannot be reopened or completed later."
      >
        {cancellingOrder && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600">
              Are you sure you want to cancel order{" "}
              <span className="font-mono font-semibold text-slate-900">
                {cancellingOrder.orderNumber}
              </span>{" "}
              for{" "}
              <span className="font-semibold text-slate-900">
                {cancellingOrder.locationName}
              </span>{" "}
              ({cancellingOrder.totalUnits} units · ₹
              {cancellingOrder.subtotal.toLocaleString("en-IN")})?
            </p>
            {cancellingOrder.stockDeducted && !cancellingOrder.stockRestored && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                Branch inventory for {cancellingOrder.branchName} (
                {cancellingOrder.branchCode}) will be automatically restored for
                all {cancellingOrder.itemCount} order{" "}
                {cancellingOrder.itemCount === 1 ? "item" : "items"}.
              </div>
            )}
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelOrder(cancellingOrder.id);
                  setCancellingOrder(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Cancel Order &amp; Restore Stock
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
