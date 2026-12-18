"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useNammaShop } from "@/context/nammashop-context";
import {
  CheckCircleIcon,
  EmptyCatalogueIllustration,
  EmptyLocationIllustration,
  MapPinIcon,
  OrdersIcon,
  StoreIcon,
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
        label: `Monthly Ledger: Pending Acceptance (₹${entry.amount.toLocaleString("en-IN")})`,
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

function formatBillingMonth(month: string): string {
  const [y, m] = month.split("-");
  const yr = Number(y);
  const mo = Number(m);
  if (!yr || !mo) return month;
  try {
    return new Date(yr, mo - 1, 1).toLocaleString("en-IN", {
      month: "short",
      year: "numeric",
    });
  } catch {
    return month;
  }
}

type BuyerOrderFilter =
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

export function BuyerOrders() {
  const {
    locations,
    selectedLocationId,
    setSelectedLocationId,
    orders,
    monthlyLedgerEntries,
    requestOrderMonthlyLedger,
    focusedOrderId,
    setFocusedOrderId,
  } = useNammaShop();

  const [statusFilter, setStatusFilter] = useState<BuyerOrderFilter>("all");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [ledgerOrder, setLedgerOrder] = useState<Order | null>(null);
  const [ledgerAmount, setLedgerAmount] = useState<string>("");
  const [ledgerNote, setLedgerNote] = useState<string>("");
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  const activeLocation =
    locations.find((loc) => loc.id === selectedLocationId) ??
    locations[0] ??
    null;

  const locationOrders = useMemo(() => {
    if (!activeLocation) return [];
    return orders.filter((order) => order.locationId === activeLocation.id);
  }, [orders, activeLocation]);

  const latestLedgerByOrder = useMemo(() => {
    const map = new Map<string, MonthlyLedgerEntry>();
    for (const entry of monthlyLedgerEntries) {
      if (!activeLocation || entry.locationId !== activeLocation.id) continue;
      if (!map.has(entry.orderId)) {
        map.set(entry.orderId, entry);
      }
    }
    return map;
  }, [monthlyLedgerEntries, activeLocation]);

  const locationLedgerTotals = useMemo(() => {
    if (!activeLocation) return { pending: 0, accepted: 0, count: 0 };
    const entries = monthlyLedgerEntries.filter(
      (e) => e.locationId === activeLocation.id
    );
    return {
      pending: entries
        .filter((e) => e.status === "pending")
        .reduce((sum, e) => sum + e.amount, 0),
      accepted: entries
        .filter((e) => e.status === "accepted")
        .reduce((sum, e) => sum + e.amount, 0),
      count: entries.length,
    };
  }, [monthlyLedgerEntries, activeLocation]);

  const openLedgerModal = (order: Order) => {
    setLedgerOrder(order);
    setLedgerAmount(String(order.subtotal));
    setLedgerNote("");
    setLedgerError(null);
  };

  const handleSubmitLedgerRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ledgerOrder) return;
    const parsedAmount = Number(ledgerAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setLedgerError("Enter a valid amount greater than ₹0.");
      return;
    }
    if (parsedAmount > ledgerOrder.subtotal) {
      setLedgerError(
        `Amount cannot exceed order total (₹${ledgerOrder.subtotal.toLocaleString(
          "en-IN"
        )}).`
      );
      return;
    }
    const res = requestOrderMonthlyLedger(
      ledgerOrder.id,
      parsedAmount,
      ledgerNote
    );
    if (!res.ok) {
      setLedgerError(res.message ?? "Could not send monthly ledger request.");
      return;
    }
    setLedgerOrder(null);
    setLedgerError(null);
  };

  const resolvedOrderId = selectedOrderId ?? focusedOrderId;
  const selectedOrder: Order | null = useMemo(
    () =>
      resolvedOrderId
        ? locationOrders.find((o) => o.id === resolvedOrderId) ?? null
        : null,
    [locationOrders, resolvedOrderId]
  );

  const filteredOrders = useMemo(() => {
    if (statusFilter === "all") return locationOrders;
    if (statusFilter === "confirmed") {
      return locationOrders.filter(
        (o) => o.status === "confirmed" || o.status === "packing"
      );
    }
    return locationOrders.filter((o) => o.status === statusFilter);
  }, [locationOrders, statusFilter]);

  const readyOrdersCount = useMemo(
    () =>
      locationOrders.filter((o) => o.status === "ready_for_pickup").length,
    [locationOrders]
  );

  if (!activeLocation) {
    return (
      <EmptyState
        illustration={<EmptyLocationIllustration />}
        title="Add your first business location."
        description="Set up a business location in the Buyer Portal to place pickup orders and track order history."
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

  const filterTabs: { key: BuyerOrderFilter; label: string; count: number }[] =
    [
      { key: "all", label: "All", count: locationOrders.length },
      {
        key: "pending_confirmation",
        label: "Pending",
        count: locationOrders.filter((o) => o.status === "pending_confirmation")
          .length,
      },
      {
        key: "confirmed",
        label: "Confirmed",
        count: locationOrders.filter(
          (o) => o.status === "confirmed" || o.status === "packing"
        ).length,
      },
      {
        key: "ready_for_pickup",
        label: "Ready for Pickup",
        count: readyOrdersCount,
      },
      {
        key: "completed",
        label: "Completed",
        count: locationOrders.filter((o) => o.status === "completed").length,
      },
      {
        key: "cancelled",
        label: "Cancelled",
        count: locationOrders.filter((o) => o.status === "cancelled").length,
      },
    ];

  return (
    <div className="space-y-5">
      {/* Header & Location Switcher */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Buyer Order History
              </h2>
              <Badge variant="green" dot>
                {locationOrders.length}{" "}
                {locationOrders.length === 1 ? "Order" : "Orders"}
              </Badge>
              {readyOrdersCount > 0 && (
                <Badge variant="green" dot>
                  {readyOrdersCount} Ready for Pickup
                </Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Viewing branch pickup orders placed by{" "}
              <span className="font-medium text-slate-800">
                {activeLocation.name}
              </span>{" "}
              ({activeLocation.area})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial">
              <label
                htmlFor="buyer-orders-location"
                className="shrink-0 text-xs font-medium text-slate-600"
              >
                Location:
              </label>
              <select
                id="buyer-orders-location"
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
              href="/buyer/cart"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Branch Carts
            </Link>
            <Link
              href="/buyer/catalogue"
              className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
            >
              Browse Catalogue
            </Link>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      {locationLedgerTotals.count > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-semibold text-emerald-950">
              Monthly Ledger Summary · {activeLocation.name}
            </p>
            <p className="text-[11px] text-emerald-800">
              Completed order amounts requested or accepted on shopkeeper monthly ledgers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            {locationLedgerTotals.pending > 0 && (
              <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-900">
                Pending Acceptance: ₹
                {locationLedgerTotals.pending.toLocaleString("en-IN")}
              </span>
            )}
            <span className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 font-semibold text-emerald-900">
              Accepted Ledger Balance: ₹
              {locationLedgerTotals.accepted.toLocaleString("en-IN")}
            </span>
          </div>
        </section>
      )}

      {locationOrders.length > 0 && (
        <section className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab.key
                  ? "bg-emerald-800 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </section>
      )}

      {/* Orders List or Empty State */}
      {locationOrders.length === 0 ? (
        <EmptyState
          illustration={<EmptyCatalogueIllustration />}
          title={`No orders placed for ${activeLocation.name}`}
          description="Browse connected local shops, add items to your branch carts, and place a pickup order to see your order history here."
          action={
            <Link
              href="/buyer/catalogue"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              <OrdersIcon className="h-3.5 w-3.5" />
              <span>Browse Product Catalogue</span>
            </Link>
          }
          secondaryAction={
            <Link
              href="/buyer/cart"
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Open Branch Carts
            </Link>
          }
        />
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          compact
          illustration={<EmptyCatalogueIllustration />}
          title="No orders match this status filter"
          description="Switch status filters or view all orders placed from this location."
          action={
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Show All Orders
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const statusMeta = getOrderStatusMeta(order.status);
            const ledgerEntry = latestLedgerByOrder.get(order.id);
            const canAddLedger =
              order.status === "completed" &&
              (!ledgerEntry || ledgerEntry.status === "rejected");
            return (
              <section
                key={order.id}
                className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <Badge variant={statusMeta.variant} dot>
                        {statusMeta.label}
                      </Badge>
                      <span className="text-xs text-slate-400">
                        Placed {formatOrderDate(order.createdAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                        <StoreIcon className="h-3.5 w-3.5 text-emerald-700" />
                        <span>{order.shopName}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPinIcon className="h-3.5 w-3.5 text-slate-400" />
                        <span>
                          {order.branchName} ({order.branchCode})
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

                    {order.status === "ready_for_pickup" && (
                      <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-950">
                        <CheckCircleIcon className="h-4 w-4 text-emerald-700" />
                        <span className="font-medium">
                          Ready for pickup — Verification Code:
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 font-mono font-bold text-emerald-900">
                          {order.pickupCode}
                        </span>
                      </div>
                    )}

                    {ledgerEntry && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <Badge
                          variant={getLedgerBadgeMeta(ledgerEntry).variant}
                          dot
                        >
                          {getLedgerBadgeMeta(ledgerEntry).label}
                        </Badge>
                        <span className="text-[11px] text-slate-500">
                          {formatBillingMonth(ledgerEntry.billingMonth)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                    <div className="text-left sm:text-right">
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
                      {canAddLedger && (
                        <button
                          type="button"
                          onClick={() => openLedgerModal(order)}
                          className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                        >
                          {ledgerEntry?.status === "rejected"
                            ? "Re-request Monthly Ledger"
                            : "Add to Monthly Ledger"}
                        </button>
                      )}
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
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Buyer Order Details Modal */}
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
              <div>
                <p className="text-xs text-slate-500">Order Status</p>
                <div className="mt-1">
                  <Badge
                    variant={getOrderStatusMeta(selectedOrder.status).variant}
                    dot
                  >
                    {getOrderStatusMeta(selectedOrder.status).label}
                  </Badge>
                </div>
              </div>
              {selectedOrder.status === "ready_for_pickup" && (
                <div className="text-right">
                  <p className="text-[11px] font-medium text-emerald-800">
                    Pickup Code
                  </p>
                  <p className="mt-0.5 rounded border border-emerald-300 bg-white px-2.5 py-0.5 font-mono text-sm font-bold text-emerald-900">
                    {selectedOrder.pickupCode}
                  </p>
                </div>
              )}
            </div>

            {/* Pickup Branch & Buyer Snapshot */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3 text-xs">
                <p className="font-semibold text-slate-800">Pickup Store</p>
                <p className="mt-1 font-medium text-slate-900">
                  {selectedOrder.shopName}
                </p>
                <p className="text-slate-600">
                  {selectedOrder.branchName} ({selectedOrder.branchCode})
                </p>
                <p className="mt-1 text-slate-500">
                  {selectedOrder.branchAddress}
                </p>
                <p className="text-slate-500">
                  Phone: {selectedOrder.branchPhone}
                </p>
              </div>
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
            </div>

            {selectedOrder.notes && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Pickup notes:
                </span>{" "}
                {selectedOrder.notes}
              </div>
            )}

            {/* Snapshot Line Items */}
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

            {/* Totals & Timestamps */}
            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs">
              {selectedOrder.totalSavings > 0 && (
                <div className="flex justify-between text-emerald-700 tabular-nums">
                  <span>MRP Savings</span>
                  <span>
                    ₹{selectedOrder.totalSavings.toLocaleString("en-IN")}
                  </span>
                </div>
              )}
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

            {selectedOrder.status === "completed" && (() => {
              const modalEntry = latestLedgerByOrder.get(selectedOrder.id);
              const canSubmit =
                !modalEntry || modalEntry.status === "rejected";
              return (
                <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Shopkeeper Monthly Ledger
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {modalEntry
                          ? `Status for ${formatBillingMonth(
                              modalEntry.billingMonth
                            )}: ₹${modalEntry.amount.toLocaleString("en-IN")}`
                          : `Add this completed order amount (up to ₹${selectedOrder.subtotal.toLocaleString(
                              "en-IN"
                            )}) to ${selectedOrder.shopName}'s monthly ledger.`}
                      </p>
                    </div>
                    {modalEntry && (
                      <Badge
                        variant={getLedgerBadgeMeta(modalEntry).variant}
                        dot
                      >
                        {getLedgerBadgeMeta(modalEntry).label}
                      </Badge>
                    )}
                  </div>
                  {modalEntry?.note && (
                    <p className="mt-1.5 text-[11px] text-slate-600">
                      Note: {modalEntry.note}
                    </p>
                  )}
                  {canSubmit && (
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          const target = selectedOrder;
                          setSelectedOrderId(null);
                          setFocusedOrderId(null);
                          openLedgerModal(target);
                        }}
                        className="rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                      >
                        {modalEntry?.status === "rejected"
                          ? "Re-request Monthly Ledger"
                          : "Add to Shopkeeper Monthly Ledger"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </Modal>

      {/* Add to Monthly Ledger Modal */}
      <Modal
        open={Boolean(ledgerOrder)}
        onClose={() => {
          setLedgerOrder(null);
          setLedgerError(null);
        }}
        title="Add Order to Monthly Ledger"
        subtitle="Send this completed order amount for the shopkeeper to accept into their monthly ledger."
      >
        {ledgerOrder && (
          <form onSubmit={handleSubmitLedgerRequest} className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold text-slate-900">
                  {ledgerOrder.orderNumber}
                </span>
                <span className="font-semibold text-emerald-800">
                  Order Total: ₹{ledgerOrder.subtotal.toLocaleString("en-IN")}
                </span>
              </div>
              <p className="mt-1 text-slate-600">
                Shop: <strong className="text-slate-900">{ledgerOrder.shopName}</strong>{" "}
                ({ledgerOrder.branchName} · {ledgerOrder.branchCode})
              </p>
              <p className="mt-0.5 text-slate-500">
                Billing Month:{" "}
                {formatBillingMonth(
                  (ledgerOrder.completedAt ?? new Date().toISOString()).slice(
                    0,
                    7
                  )
                )}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="monthly-ledger-amount"
                  className="block text-xs font-medium text-slate-700"
                >
                  Amount for Monthly Ledger (₹)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setLedgerAmount(String(ledgerOrder.subtotal));
                    setLedgerError(null);
                  }}
                  className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-900"
                >
                  Use Full Total (₹
                  {ledgerOrder.subtotal.toLocaleString("en-IN")})
                </button>
              </div>
              <input
                id="monthly-ledger-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={ledgerOrder.subtotal}
                value={ledgerAmount}
                onChange={(e) => {
                  setLedgerAmount(e.target.value);
                  setLedgerError(null);
                }}
                required
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Defaults to full order amount; lower it if part of the bill was paid directly.
              </p>
            </div>

            <div>
              <label
                htmlFor="monthly-ledger-note"
                className="block text-xs font-medium text-slate-700"
              >
                Note for Shopkeeper (optional)
              </label>
              <input
                id="monthly-ledger-note"
                type="text"
                value={ledgerNote}
                onChange={(e) => setLedgerNote(e.target.value)}
                placeholder="e.g., Add to December monthly credit ledger"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            {ledgerError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {ledgerError}
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setLedgerOrder(null);
                  setLedgerError(null);
                }}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
              >
                Send Monthly Ledger Request
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
