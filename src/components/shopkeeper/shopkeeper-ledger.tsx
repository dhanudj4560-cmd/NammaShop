"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useNammaShop } from "@/context/nammashop-context";
import {
  BuildingIcon,
  CheckCircleIcon,
  EmptyInventoryIllustration,
  EmptyShopIllustration,
  LedgerIcon,
  MapPinIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { MonthlyLedgerEntry, MonthlyLedgerStatus } from "@/types/nammashop";

type LedgerFilter = "all" | MonthlyLedgerStatus;

function getLedgerStatusMeta(status: MonthlyLedgerStatus): {
  label: string;
  variant: "green" | "amber" | "red" | "neutral" | "outline";
} {
  switch (status) {
    case "pending":
      return { label: "Pending Acceptance", variant: "amber" };
    case "accepted":
      return { label: "Accepted (Due)", variant: "green" };
    case "settled":
      return { label: "Settled", variant: "outline" };
    case "rejected":
      return { label: "Declined", variant: "red" };
  }
}

function formatBillingMonth(month: string): string {
  const [y, m] = month.split("-");
  const yr = Number(y);
  const mo = Number(m);
  if (!yr || !mo) return month;
  try {
    return new Date(yr, mo - 1, 1).toLocaleString("en-IN", {
      month: "long",
      year: "numeric",
    });
  } catch {
    return month;
  }
}

function formatDateTime(iso: string): string {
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

export function ShopkeeperLedger() {
  const {
    shops,
    activeShopId,
    setActiveShopId,
    shopkeeperBranches,
    selectedBranchId,
    setSelectedBranchId,
    monthlyLedgerEntries,
    respondToMonthlyLedgerEntry,
    markMonthlyLedgerSettled,
    focusedLedgerEntryId,
    setFocusedLedgerEntryId,
  } = useNammaShop();

  const [statusFilter, setStatusFilter] = useState<LedgerFilter>("all");
  const [monthFilter, setMonthFilter] = useState<string>("all");

  const activeShop =
    shops.find((s) => s.id === activeShopId) ?? shops[0] ?? null;

  const shopEntries = useMemo(() => {
    if (!activeShop) return [];
    return monthlyLedgerEntries.filter((e) => e.shopId === activeShop.id);
  }, [monthlyLedgerEntries, activeShop]);

  const effectiveBranchId =
    selectedBranchId === "all" ||
    shopkeeperBranches.some((b) => b.id === selectedBranchId)
      ? selectedBranchId
      : "all";

  const availableMonths = useMemo(() => {
    const months = Array.from(
      new Set(shopEntries.map((e) => e.billingMonth))
    );
    return months.sort((a, b) => b.localeCompare(a));
  }, [shopEntries]);

  const effectiveMonthFilter =
    monthFilter === "all" || availableMonths.includes(monthFilter)
      ? monthFilter
      : "all";

  const branchAndMonthScoped = useMemo(() => {
    return shopEntries.filter((entry) => {
      if (
        effectiveBranchId !== "all" &&
        entry.branchId !== effectiveBranchId
      ) {
        return false;
      }
      if (
        effectiveMonthFilter !== "all" &&
        entry.billingMonth !== effectiveMonthFilter
      ) {
        return false;
      }
      return true;
    });
  }, [shopEntries, effectiveBranchId, effectiveMonthFilter]);

  const filteredEntries = useMemo(() => {
    if (statusFilter === "all") return branchAndMonthScoped;
    return branchAndMonthScoped.filter((e) => e.status === statusFilter);
  }, [branchAndMonthScoped, statusFilter]);

  const buyerMonthSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        locationName: string;
        locationArea: string;
        billingMonth: string;
        pendingAmount: number;
        acceptedAmount: number;
        settledAmount: number;
      }
    >();

    for (const entry of branchAndMonthScoped) {
      const key = `${entry.locationId}::${entry.billingMonth}`;
      const existing = map.get(key) ?? {
        key,
        locationName: entry.locationName,
        locationArea: entry.locationArea,
        billingMonth: entry.billingMonth,
        pendingAmount: 0,
        acceptedAmount: 0,
        settledAmount: 0,
      };
      if (entry.status === "pending") existing.pendingAmount += entry.amount;
      if (entry.status === "accepted") existing.acceptedAmount += entry.amount;
      if (entry.status === "settled") existing.settledAmount += entry.amount;
      map.set(key, existing);
    }

    return Array.from(map.values()).filter(
      (row) =>
        row.pendingAmount > 0 ||
        row.acceptedAmount > 0 ||
        row.settledAmount > 0
    );
  }, [branchAndMonthScoped]);

  if (!activeShop) {
    return (
      <EmptyState
        illustration={<EmptyShopIllustration />}
        title="Register your first shop."
        description="Register a shop in the Shopkeeper Portal to receive and accept monthly ledger requests from completed buyer orders."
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

  const pendingEntries = branchAndMonthScoped.filter(
    (e) => e.status === "pending"
  );
  const acceptedEntries = branchAndMonthScoped.filter(
    (e) => e.status === "accepted"
  );
  const settledEntries = branchAndMonthScoped.filter(
    (e) => e.status === "settled"
  );
  const rejectedEntries = branchAndMonthScoped.filter(
    (e) => e.status === "rejected"
  );

  const pendingTotal = pendingEntries.reduce((s, e) => s + e.amount, 0);
  const acceptedTotal = acceptedEntries.reduce((s, e) => s + e.amount, 0);
  const settledTotal = settledEntries.reduce((s, e) => s + e.amount, 0);

  const filterTabs: { key: LedgerFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: branchAndMonthScoped.length },
    { key: "pending", label: "Pending Acceptance", count: pendingEntries.length },
    { key: "accepted", label: "Accepted (Due)", count: acceptedEntries.length },
    { key: "settled", label: "Settled", count: settledEntries.length },
    { key: "rejected", label: "Declined", count: rejectedEntries.length },
  ];

  const renderEntryCard = (entry: MonthlyLedgerEntry) => {
    const statusMeta = getLedgerStatusMeta(entry.status);
    const isFocused = focusedLedgerEntryId === entry.id;

    return (
      <section
        key={entry.id}
        className={`rounded-xl border bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors sm:p-5 ${
          isFocused
            ? "border-emerald-500 ring-2 ring-emerald-500/20"
            : "border-slate-200/90"
        }`}
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-semibold text-slate-900">
                {entry.orderNumber}
              </span>
              <Badge variant={statusMeta.variant} dot>
                {statusMeta.label}
              </Badge>
              <Badge variant="neutral">
                {formatBillingMonth(entry.billingMonth)}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                <BuildingIcon className="h-3.5 w-3.5 text-emerald-700" />
                <span>
                  {entry.locationName} ({entry.locationArea})
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPinIcon className="h-3.5 w-3.5 text-slate-400" />
                <span>
                  Branch: {entry.branchName} ({entry.branchCode})
                </span>
              </span>
            </div>

            {entry.note && (
              <p className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                Buyer note: {entry.note}
              </p>
            )}

            <p className="text-[11px] text-slate-400">
              Requested {formatDateTime(entry.requestedAt)}
              {entry.respondedAt
                ? ` · Responded ${formatDateTime(entry.respondedAt)}`
                : ""}
              {entry.settledAt
                ? ` · Settled ${formatDateTime(entry.settledAt)}`
                : ""}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-3 border-t border-slate-100 pt-3 lg:items-end lg:border-t-0 lg:pt-0">
            <div className="text-left lg:text-right">
              <p className="text-[11px] text-slate-500">Ledger Amount</p>
              <p className="text-lg font-semibold text-slate-900 tabular-nums">
                ₹{entry.amount.toLocaleString("en-IN")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {entry.status === "pending" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedLedgerEntryId(null);
                      respondToMonthlyLedgerEntry(entry.id, "accepted");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                  >
                    <CheckCircleIcon className="h-3.5 w-3.5" />
                    <span>Accept to Monthly Ledger</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedLedgerEntryId(null);
                      respondToMonthlyLedgerEntry(entry.id, "rejected");
                    }}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                  >
                    Decline
                  </button>
                </>
              )}
              {entry.status === "accepted" && (
                <button
                  type="button"
                  onClick={() => {
                    setFocusedLedgerEntryId(null);
                    markMonthlyLedgerSettled(entry.id);
                  }}
                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100"
                >
                  Mark Settled
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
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
                {activeShop.name} · Monthly Ledger
              </h2>
              <Badge variant="green" dot>
                Shopkeeper Portal
              </Badge>
              {pendingEntries.length > 0 && (
                <Badge variant="amber" dot>
                  {pendingEntries.length} Pending Acceptance
                </Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Review buyer requests from completed orders to add amounts into
              your monthly ledger and track settlements.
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
              href="/shopkeeper/orders"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              View Orders
            </Link>
          </div>
        </div>
      </section>

      {/* Summary Stats */}
      <section className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Pending Acceptance"
          value={`₹${pendingTotal.toLocaleString("en-IN")}`}
          helper={`${pendingEntries.length} ${
            pendingEntries.length === 1 ? "request" : "requests"
          } waiting`}
          icon={<LedgerIcon className="h-4 w-4" />}
        />
        <StatCard
          label="Accepted Monthly Due"
          value={`₹${acceptedTotal.toLocaleString("en-IN")}`}
          helper={`${acceptedEntries.length} active ledger ${
            acceptedEntries.length === 1 ? "entry" : "entries"
          }`}
          icon={<CheckCircleIcon className="h-4 w-4" />}
        />
        <StatCard
          label="Settled Ledger Amount"
          value={`₹${settledTotal.toLocaleString("en-IN")}`}
          helper={`${settledEntries.length} settled ${
            settledEntries.length === 1 ? "entry" : "entries"
          }`}
          icon={<BuildingIcon className="h-4 w-4" />}
        />
      </section>

      {/* Filters */}
      {shopEntries.length > 0 && (
        <section className="space-y-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedBranchId("all")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  effectiveBranchId === "all"
                    ? "bg-emerald-800 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                }`}
              >
                All Branches ({shopEntries.length})
              </button>
              {shopkeeperBranches.map((branch) => {
                const count = shopEntries.filter(
                  (e) => e.branchId === branch.id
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
                    {branch.branchCode} ({count})
                  </button>
                );
              })}
            </div>

            {availableMonths.length > 0 && (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="ledger-month-filter"
                  className="text-xs font-medium text-slate-600"
                >
                  Month:
                </label>
                <select
                  id="ledger-month-filter"
                  value={effectiveMonthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="all">All Months</option>
                  {availableMonths.map((ym) => (
                    <option key={ym} value={ym}>
                      {formatBillingMonth(ym)}
                    </option>
                  ))}
                </select>
              </div>
            )}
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

      {/* Buyer Monthly Breakdown */}
      {buyerMonthSummary.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Buyer Monthly Ledger Summary
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {buyerMonthSummary.map((row) => (
              <div
                key={row.key}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {row.locationName}{" "}
                    <span className="font-normal text-slate-500">
                      ({row.locationArea})
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatBillingMonth(row.billingMonth)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 tabular-nums">
                  {row.pendingAmount > 0 && (
                    <span className="font-medium text-amber-800">
                      Pending: ₹{row.pendingAmount.toLocaleString("en-IN")}
                    </span>
                  )}
                  <span className="font-semibold text-emerald-800">
                    Accepted Due: ₹{row.acceptedAmount.toLocaleString("en-IN")}
                  </span>
                  {row.settledAmount > 0 && (
                    <span className="text-slate-600">
                      Settled: ₹{row.settledAmount.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Entries List or Empty State */}
      {shopEntries.length === 0 ? (
        <EmptyState
          illustration={<EmptyInventoryIllustration />}
          title={`No monthly ledger requests for ${activeShop.name} yet`}
          description="When a buyer completes a pickup order and chooses to add that order amount to your monthly ledger, you will receive a notification to accept it here."
          action={
            <Link
              href="/shopkeeper/orders"
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              View Shopkeeper Orders
            </Link>
          }
        />
      ) : filteredEntries.length === 0 ? (
        <EmptyState
          compact
          illustration={<EmptyInventoryIllustration />}
          title="No matching monthly ledger entries"
          description="Try clearing the branch, month, or status filters."
          action={
            <button
              type="button"
              onClick={() => {
                setSelectedBranchId("all");
                setMonthFilter("all");
                setStatusFilter("all");
              }}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="space-y-3">{filteredEntries.map(renderEntryCard)}</div>
      )}
    </div>
  );
}
