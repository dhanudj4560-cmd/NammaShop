"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useNammaShop } from "@/context/nammashop-context";
import {
  ArrowRightIcon,
  BellIcon,
  CheckCircleIcon,
  EmptyCatalogueIllustration,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { AppNotification, NotificationType } from "@/types/nammashop";

type NotificationFilter =
  | "all"
  | "unread"
  | "orders"
  | "ledger"
  | "requests";

function getNotificationBadgeMeta(type: NotificationType): {
  label: string;
  variant: "green" | "amber" | "red" | "neutral" | "outline";
} {
  switch (type) {
    case "order_placed":
      return { label: "New Order", variant: "amber" };
    case "order_confirmed":
      return { label: "Order Confirmed", variant: "outline" };
    case "order_ready":
      return { label: "Ready for Pickup", variant: "green" };
    case "order_completed":
      return { label: "Completed", variant: "green" };
    case "order_cancelled":
      return { label: "Cancelled", variant: "red" };
    case "ledger_requested":
      return { label: "Monthly Ledger Request", variant: "amber" };
    case "ledger_accepted":
      return { label: "Monthly Ledger Accepted", variant: "green" };
    case "ledger_rejected":
      return { label: "Monthly Ledger Declined", variant: "red" };
    case "ledger_settled":
      return { label: "Monthly Ledger Settled", variant: "outline" };
    case "product_request_approved":
      return { label: "Request Approved", variant: "green" };
    case "product_request_rejected":
      return { label: "Request Rejected", variant: "red" };
  }
}

function formatNotificationTime(iso: string): string {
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

export function NotificationsCenter() {
  const router = useRouter();
  const {
    activeRole,
    setActiveRole,
    locations,
    selectedLocationId,
    setSelectedLocationId,
    shops,
    activeShopId,
    setActiveShopId,
    activeNotifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    setFocusedOrderId,
    setFocusedLedgerEntryId,
    setFocusedRequestId,
  } = useNammaShop();

  const [filter, setFilter] = useState<NotificationFilter>("all");

  const activeLocation =
    locations.find((l) => l.id === selectedLocationId) ?? locations[0] ?? null;
  const activeShop =
    shops.find((s) => s.id === activeShopId) ?? shops[0] ?? null;

  const filteredNotifications = useMemo(() => {
    return activeNotifications.filter((item) => {
      if (filter === "unread") return !item.isRead;
      if (filter === "orders")
        return Boolean(item.relatedOrderId && !item.relatedLedgerEntryId);
      if (filter === "ledger") return Boolean(item.relatedLedgerEntryId);
      if (filter === "requests") return Boolean(item.relatedRequestId);
      return true;
    });
  }, [activeNotifications, filter]);

  const handleOpenTarget = (item: AppNotification) => {
    markNotificationRead(item.id);
    if (item.relatedLedgerEntryId) {
      if (item.recipientType === "shopkeeper") {
        setActiveRole("shopkeeper");
        setActiveShopId(item.recipientId);
        setFocusedLedgerEntryId(item.relatedLedgerEntryId);
        router.push("/shopkeeper/ledger");
      } else {
        setActiveRole("buyer");
        setSelectedLocationId(item.recipientId);
        setFocusedOrderId(item.relatedOrderId ?? null);
        router.push("/buyer/orders");
      }
      return;
    }
    if (item.relatedOrderId) {
      if (item.recipientType === "buyer") {
        setActiveRole("buyer");
        setSelectedLocationId(item.recipientId);
        setFocusedOrderId(item.relatedOrderId);
        router.push("/buyer/orders");
      } else {
        setActiveRole("shopkeeper");
        setActiveShopId(item.recipientId);
        setFocusedOrderId(item.relatedOrderId);
        router.push("/shopkeeper/orders");
      }
      return;
    }
    if (item.relatedRequestId) {
      if (item.recipientType === "shopkeeper") {
        setActiveShopId(item.recipientId);
      }
      setActiveRole("shopkeeper");
      setFocusedRequestId(item.relatedRequestId);
      router.push("/shopkeeper/products#product-requests");
    }
  };

  const recipientLabel =
    activeRole === "buyer"
      ? activeLocation
        ? `${activeLocation.name} (${activeLocation.area})`
        : "No business location selected"
      : activeShop
      ? `${activeShop.name} (${activeShop.area})`
      : "No shop selected";

  const filterTabs: {
    key: NotificationFilter;
    label: string;
    count: number;
  }[] = [
    { key: "all", label: "All", count: activeNotifications.length },
    { key: "unread", label: "Unread", count: unreadNotificationCount },
    {
      key: "orders",
      label: "Orders",
      count: activeNotifications.filter((n) =>
        Boolean(n.relatedOrderId && !n.relatedLedgerEntryId)
      ).length,
    },
    {
      key: "ledger",
      label: "Monthly Ledger",
      count: activeNotifications.filter((n) => Boolean(n.relatedLedgerEntryId))
        .length,
    },
    {
      key: "requests",
      label: "Product Requests",
      count: activeNotifications.filter((n) => Boolean(n.relatedRequestId))
        .length,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header & Recipient Scope */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Notification Center
              </h2>
              <Badge
                variant={unreadNotificationCount > 0 ? "amber" : "green"}
                dot
              >
                {unreadNotificationCount} Unread
              </Badge>
              <Badge variant="outline">
                {activeRole === "buyer" ? "Buyer Inbox" : "Shopkeeper Inbox"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Showing in-app local notifications for{" "}
              <span className="font-medium text-slate-800">
                {recipientLabel}
              </span>
              . Marking items read preserves your history.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeRole === "buyer" && locations.length > 0 && activeLocation && (
              <select
                value={activeLocation.id}
                onChange={(e) => setSelectedLocationId(e.target.value)}
                aria-label="Filter notifications by buyer location"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.area})
                  </option>
                ))}
              </select>
            )}

            {activeRole === "shopkeeper" && shops.length > 0 && activeShop && (
              <select
                value={activeShop.id}
                onChange={(e) => setActiveShopId(e.target.value)}
                aria-label="Filter notifications by shop"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
              >
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.area})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={markAllNotificationsRead}
              disabled={unreadNotificationCount === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-700" />
              <span>Mark all as read</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      {activeNotifications.length > 0 && (
        <section className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === tab.key
                  ? "bg-emerald-800 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </section>
      )}

      {/* Notifications List */}
      {activeNotifications.length === 0 ? (
        <EmptyState
          illustration={<EmptyCatalogueIllustration />}
          title="No notifications yet"
          description={`Updates for ${recipientLabel} (new orders, status changes, cancellations, and product request decisions) will appear here.`}
          action={
            <Link
              href={activeRole === "buyer" ? "/buyer/catalogue" : "/shopkeeper/orders"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              <BellIcon className="h-3.5 w-3.5" />
              <span>
                {activeRole === "buyer"
                  ? "Browse Product Catalogue"
                  : "Open Shopkeeper Orders"}
              </span>
            </Link>
          }
        />
      ) : filteredNotifications.length === 0 ? (
        <EmptyState
          compact
          illustration={<EmptyCatalogueIllustration />}
          title="No matching notifications"
          description="No notifications match the selected filter for this account."
          action={
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Show All Notifications
            </button>
          }
        />
      ) : (
        <section className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {filteredNotifications.map((item) => {
            const meta = getNotificationBadgeMeta(item.type);
            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 px-4 py-4 transition-colors sm:flex-row sm:items-center sm:px-5 ${
                  item.isRead ? "bg-white" : "bg-emerald-50/40"
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.isRead && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-emerald-700"
                        aria-label="Unread notification"
                      />
                    )}
                    <p className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <Badge variant={meta.variant} dot>
                      {meta.label}
                    </Badge>
                    <Badge variant={item.isRead ? "neutral" : "amber"}>
                      {item.isRead ? "Read" : "Unread"}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {item.message}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {formatNotificationTime(item.createdAt)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(item.id)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      Mark as read
                    </button>
                  )}
                  {(item.relatedLedgerEntryId ||
                    item.relatedOrderId ||
                    item.relatedRequestId) && (
                    <button
                      type="button"
                      onClick={() => handleOpenTarget(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                    >
                      <span>
                        {item.relatedLedgerEntryId
                          ? item.recipientType === "shopkeeper"
                            ? "Review Ledger"
                            : "View Order"
                          : item.relatedOrderId
                          ? "View Order"
                          : "View Request"}
                      </span>
                      <ArrowRightIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
