"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useNammaShop } from "@/context/nammashop-context";
import {
  BoxesIcon,
  EmptyInventoryIllustration,
  EmptyShopIllustration,
  PackageIcon,
  PlusIcon,
  StoreIcon,
} from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { Badge, StockStatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { getStockStatus, StockStatus } from "@/types/nammashop";

export function InventoryOverview() {
  const {
    shops,
    activeShopId,
    shopkeeperBranches,
    selectedBranchId,
    setSelectedBranchId,
    resolvedInventory,
    updateBranchInventory,
  } = useNammaShop();

  const [statusFilter, setStatusFilter] = useState<"all" | StockStatus>("all");

  const activeShop =
    shops.find((s) => s.id === activeShopId) ?? shops[0] ?? null;

  const shopProducts = useMemo(() => {
    if (!activeShop) return [];
    return resolvedInventory.filter((p) => p.shopId === activeShop.id);
  }, [resolvedInventory, activeShop]);

  const effectiveBranchId =
    selectedBranchId === "all" ||
    shopkeeperBranches.some((b) => b.id === selectedBranchId)
      ? selectedBranchId
      : "all";

  const branchScopedProducts = useMemo(() => {
    return shopProducts.filter((p) => {
      if (effectiveBranchId !== "all" && p.branchId !== effectiveBranchId) {
        return false;
      }
      return true;
    });
  }, [shopProducts, effectiveBranchId]);

  const inStockCount = branchScopedProducts.filter(
    (p) => getStockStatus(p.stockQuantity, p.reorderThreshold) === "In Stock"
  ).length;
  const lowStockCount = branchScopedProducts.filter(
    (p) => getStockStatus(p.stockQuantity, p.reorderThreshold) === "Low Stock"
  ).length;
  const outOfStockCount = branchScopedProducts.filter(
    (p) =>
      getStockStatus(p.stockQuantity, p.reorderThreshold) === "Out of Stock"
  ).length;

  const totalUnits = branchScopedProducts.reduce(
    (sum, p) => sum + p.stockQuantity,
    0
  );

  const visibleProducts = useMemo(() => {
    if (statusFilter === "all") return branchScopedProducts;
    return branchScopedProducts.filter(
      (p) =>
        getStockStatus(p.stockQuantity, p.reorderThreshold) === statusFilter
    );
  }, [branchScopedProducts, statusFilter]);

  if (!activeShop) {
    return (
      <EmptyState
        illustration={<EmptyShopIllustration />}
        title="Register your first shop."
        description="Register a provision shop in the Shopkeeper Portal to track branch-wise stock quantities and reorder thresholds."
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

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-slate-900">
                {activeShop.name} · Inventory Overview
              </h2>
              <Badge variant="green" dot>
                Shopkeeper Portal
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Monitor stock levels across branches and adjust inventory counts
              in real time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/shopkeeper"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              ← Shopkeeper Portal
            </Link>
            <Link
              href="/shopkeeper/products"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Manage Products</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Summary Stats */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Stock Units"
          value={totalUnits}
          helper={`Across ${branchScopedProducts.length} SKUs`}
          icon={<BoxesIcon className="h-4 w-4" />}
          accent="green"
        />
        <StatCard
          label="Healthy In Stock"
          value={inStockCount}
          helper="Above reorder threshold"
          icon={<PackageIcon className="h-4 w-4" />}
          accent="green"
        />
        <StatCard
          label="Low Stock Alerts"
          value={lowStockCount}
          helper="At or below threshold"
          icon={<StoreIcon className="h-4 w-4" />}
          accent={lowStockCount > 0 ? "amber" : "slate"}
        />
        <StatCard
          label="Out of Stock"
          value={outOfStockCount}
          helper="Unavailable to buyers"
          icon={<BoxesIcon className="h-4 w-4" />}
          accent={outOfStockCount > 0 ? "red" : "slate"}
        />
      </section>

      {shopProducts.length === 0 ? (
        <EmptyState
          illustration={<EmptyInventoryIllustration />}
          title="Add your first product."
          description="You have not added any products to this shop yet. Add a product in Product Management to start tracking branch stock levels."
          action={
            <Link
              href="/shopkeeper/products"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Add Product</span>
            </Link>
          }
        />
      ) : (
        <>
          {/* Branch & Status Filter Bar */}
          <section className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row sm:items-center">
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
                All Branches
              </button>
              {shopkeeperBranches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBranchId(b.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    effectiveBranchId === b.id
                      ? "bg-emerald-800 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                  }`}
                >
                  {b.branchCode}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "In Stock", "Low Stock", "Out of Stock"] as const).map(
                (status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      statusFilter === status
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {status === "all" ? "All Statuses" : status}
                  </button>
                )
              )}
            </div>
          </section>

          {/* Inventory Table */}
          {visibleProducts.length === 0 ? (
            <EmptyState
              compact
              illustration={<EmptyInventoryIllustration />}
              title="No matching inventory items"
              description="No products match the selected branch and stock status filter."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBranchId("all");
                    setStatusFilter("all");
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear Filters
                </button>
              }
            />
          ) : (
            <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-[13px]">
                  <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3 sm:px-5">Product & SKU</th>
                      <th className="px-4 py-3 sm:px-5">Branch</th>
                      <th className="px-4 py-3 sm:px-5">Current Stock</th>
                      <th className="px-4 py-3 sm:px-5">Reorder Min</th>
                      <th className="px-4 py-3 sm:px-5">Status</th>
                      <th className="px-4 py-3 sm:px-5">Updated</th>
                      <th className="px-4 py-3 text-right sm:px-5">
                        Quick Adjust
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleProducts.map((product) => {
                      const branch = shopkeeperBranches.find(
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
                          <td className="px-4 py-3.5 sm:px-5">
                            <p className="font-medium text-slate-900">
                              {product.name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              <span className="font-mono text-[11px]">
                                {product.sku}
                              </span>{" "}
                              · {product.packSize}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-600 sm:px-5">
                            <p className="font-medium text-slate-800">
                              {branch?.name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {branch?.branchCode}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-900 tabular-nums sm:px-5">
                            {product.stockQuantity}{" "}
                            <span className="text-xs font-normal text-slate-500">
                              {product.unit}s
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums sm:px-5">
                            {product.reorderThreshold} {product.unit}s
                          </td>
                          <td className="px-4 py-3.5 sm:px-5">
                            <StockStatusBadge status={status} />
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-500 sm:px-5">
                            {product.lastUpdated}
                          </td>
                          <td className="px-4 py-3.5 text-right sm:px-5">
                            <div className="inline-flex items-center gap-1.5 tabular-nums">
                              <button
                                type="button"
                                onClick={() => {
                                  const nextQty = Math.max(
                                    0,
                                    product.stockQuantity - 5
                                  );
                                  updateBranchInventory(
                                    product.inventoryId,
                                    { stockQuantity: nextQty },
                                    `Updated "${product.name}" stock to ${nextQty} ${product.unit}s.`
                                  );
                                }}
                                disabled={product.stockQuantity === 0}
                                className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                -5
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextQty = product.stockQuantity + 10;
                                  updateBranchInventory(
                                    product.inventoryId,
                                    { stockQuantity: nextQty },
                                    `Updated "${product.name}" stock to ${nextQty} ${product.unit}s.`
                                  );
                                }}
                                className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                              >
                                +10
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextQty = product.stockQuantity + 25;
                                  updateBranchInventory(
                                    product.inventoryId,
                                    { stockQuantity: nextQty },
                                    `Updated "${product.name}" stock to ${nextQty} ${product.unit}s.`
                                  );
                                }}
                                className="rounded-md bg-emerald-800 px-2 py-1 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                              >
                                +25
                              </button>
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
