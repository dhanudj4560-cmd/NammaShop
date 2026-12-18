"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  CURATED_COMMON_PRODUCTS,
  INITIAL_BRANCH_INVENTORY,
  INITIAL_BUYER_LOCATIONS,
  INITIAL_CARTS,
  INITIAL_COMMON_PRODUCTS,
  INITIAL_MONTHLY_LEDGER_ENTRIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCT_REQUESTS,
  INITIAL_SHOP_BRANCHES,
  INITIAL_SHOP_PRODUCTS,
  INITIAL_SHOPS,
} from "@/data/sample-data";
import {
  AppNotification,
  BranchCart,
  BranchInventory,
  buildBranchCartId,
  buildNotificationEventKey,
  BusinessLocation,
  BusinessType,
  CartItem,
  CartItemIssue,
  CommonProduct,
  DiscoverableShopBranch,
  MonthlyLedgerEntry,
  NotificationRecipientType,
  NotificationType,
  Order,
  OrderItem,
  OrderStatus,
  ProductCategory,
  ProductRequest,
  ResolvedBranchCart,
  ResolvedCartItem,
  ResolvedInventoryItem,
  Shop,
  ShopBranch,
  ShopProduct,
  UserRole,
} from "@/types/nammashop";
import { hasValidCoordinates } from "@/lib/geo";
import { useAuth } from "@/context/auth-context";

const STORAGE_KEY = "nammashop_workspace_v2";
const LEGACY_STORAGE_KEYS = ["nammashop_workspace_v1"];

export interface WorkspaceNotification {
  id: number;
  type: "success" | "error";
  message: string;
}

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export interface AddToCartInput {
  locationId: string;
  shopId: string;
  branchId: string;
  inventoryId: string;
  quantity: number;
}

export interface NewLocationInput {
  name: string;
  businessType: BusinessType;
  address: string;
  area: string;
  city: string;
  pinCode: string;
  contactName: string;
  phone: string;
  dailyMealsServed?: number;
}

export interface NewShopInput {
  name: string;
  ownerName: string;
  tagline: string;
  area: string;
  phone: string;
  gstNumber: string;
  pickupHours: string;
  deliveryRadiusKm: number;
  primaryBranchName?: string;
  primaryBranchCode?: string;
  primaryBranchAddress?: string;
  primaryBranchCity?: string;
  primaryBranchPinCode?: string;
  primaryBranchLatitude?: number;
  primaryBranchLongitude?: number;
  primaryBranchIsActive?: boolean;
  primaryBranchIsDiscoverable?: boolean;
}

export interface NewBranchInput {
  name: string;
  branchCode: string;
  area: string;
  city?: string;
  pinCode?: string;
  address: string;
  managerName: string;
  phone: string;
  operatingHours: string;
  latitude?: number;
  longitude?: number;
  isActive?: boolean;
  isDiscoverable?: boolean;
}

export type UpdateBranchInput = Partial<NewBranchInput>;

export interface NewShopProductInput {
  commonProductId?: string;
  branchIds: string[];
  sku: string;
  name: string;
  brand?: string;
  category: ProductCategory;
  packSize: string;
  unit: string;
  wholesalePrice: number;
  mrp: number;
  stockQuantity: number;
  reorderThreshold: number;
  isActive?: boolean;
}

export interface NewProductRequestInput {
  requestedByRole: UserRole;
  requestedById: string;
  name: string;
  brand?: string;
  category: ProductCategory;
  packSize: string;
  unit: string;
  notes?: string;
}

interface LegacyProductV1 {
  id: string;
  shopId: string;
  branchId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  packSize: string;
  unit: string;
  wholesalePrice: number;
  mrp: number;
  stockQuantity: number;
  reorderThreshold: number;
  isActive: boolean;
  lastUpdated: string;
}

interface PersistedWorkspace {
  schemaVersion: 5;
  activeRole: UserRole;
  locations: BusinessLocation[];
  selectedLocationId: string | null;
  shops: Shop[];
  activeShopId: string | null;
  branches: ShopBranch[];
  selectedBranchId: string;
  commonProducts: CommonProduct[];
  shopProducts: ShopProduct[];
  branchInventory: BranchInventory[];
  productRequests: ProductRequest[];
  carts: BranchCart[];
  orders: Order[];
  monthlyLedgerEntries: MonthlyLedgerEntry[];
  notifications: AppNotification[];
}

const DEFAULT_WORKSPACE: PersistedWorkspace = {
  schemaVersion: 5,
  activeRole: "buyer",
  locations: INITIAL_BUYER_LOCATIONS,
  selectedLocationId: null,
  shops: INITIAL_SHOPS,
  activeShopId: null,
  branches: INITIAL_SHOP_BRANCHES,
  selectedBranchId: "all",
  commonProducts: INITIAL_COMMON_PRODUCTS,
  shopProducts: INITIAL_SHOP_PRODUCTS,
  branchInventory: INITIAL_BRANCH_INVENTORY,
  productRequests: INITIAL_PRODUCT_REQUESTS,
  carts: INITIAL_CARTS,
  orders: INITIAL_ORDERS,
  monthlyLedgerEntries: INITIAL_MONTHLY_LEDGER_ENTRIES,
  notifications: INITIAL_NOTIFICATIONS,
};

let cachedWorkspace: PersistedWorkspace | null = null;
const workspaceListeners = new Set<() => void>();
let idSequence = 0;

function generateId(prefix: string): string {
  idSequence += 1;
  if (
    typeof globalThis !== "undefined" &&
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${idSequence}-${rand}`;
}

function generateOrderNumber(): string {
  const now = new Date();
  const datePart = [
    now.getFullYear().toString().slice(-2),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("");
  const randomSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `NS-${datePart}-${randomSuffix}`;
}

function generatePickupCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function normalizeProductKey(
  name: string,
  category: ProductCategory,
  packSize: string,
  unit: string,
  brand?: string
): string {
  return [
    name.trim().toLowerCase(),
    category,
    packSize.trim().toLowerCase(),
    unit.trim().toLowerCase(),
    (brand ?? "").trim().toLowerCase(),
  ].join("|");
}

function migrateV1Products(legacyProducts: LegacyProductV1[]): {
  commonProducts: CommonProduct[];
  shopProducts: ShopProduct[];
  branchInventory: BranchInventory[];
} {
  const commonProducts: CommonProduct[] = [];
  const shopProducts: ShopProduct[] = [];
  const branchInventory: BranchInventory[] = [];

  const commonByKey = new Map<string, CommonProduct>();
  const shopProdByKey = new Map<string, ShopProduct>();
  const nowIso = new Date().toISOString();

  legacyProducts.forEach((item, index) => {
    if (!item || !item.shopId || !item.branchId || !item.name) return;

    const commonKey = normalizeProductKey(
      item.name,
      item.category,
      item.packSize || "",
      item.unit || "Unit"
    );

    let common = commonByKey.get(commonKey);
    if (!common) {
      common = {
        id: `cp-migrated-${index + 1}`,
        name: item.name.trim(),
        category: item.category,
        packSize: (item.packSize || "").trim(),
        unit: (item.unit || "Unit").trim(),
        createdByShopId: item.shopId,
        createdAt: nowIso,
      };
      commonByKey.set(commonKey, common);
      commonProducts.push(common);
    }

    const cleanSku = (item.sku || `SKU-${index + 1}`).trim().toUpperCase();
    const shopProdKey = `${item.shopId}|${common.id}|${cleanSku}`;

    let shopProd = shopProdByKey.get(shopProdKey);
    if (!shopProd) {
      shopProd = {
        id: `sp-migrated-${index + 1}`,
        shopId: item.shopId,
        commonProductId: common.id,
        sku: cleanSku,
        wholesalePrice: Number(item.wholesalePrice) || 0,
        mrp: Number(item.mrp) || Number(item.wholesalePrice) || 0,
        isActive: item.isActive !== false,
        updatedAt: item.lastUpdated || "Migrated",
      };
      shopProdByKey.set(shopProdKey, shopProd);
      shopProducts.push(shopProd);
    }

    branchInventory.push({
      id: item.id || `inv-migrated-${index + 1}`,
      shopId: item.shopId,
      branchId: item.branchId,
      shopProductId: shopProd.id,
      stockQuantity: Math.max(0, Number(item.stockQuantity) || 0),
      reorderThreshold: Math.max(0, Number(item.reorderThreshold) || 0),
      lastUpdated: item.lastUpdated || "Just now",
    });
  });

  return { commonProducts, shopProducts, branchInventory };
}

function pruneWorkspaceCarts(
  carts: BranchCart[],
  locations: BusinessLocation[],
  shops: Shop[],
  branches: ShopBranch[],
  shopProducts: ShopProduct[],
  branchInventory: BranchInventory[]
): BranchCart[] {
  const locationMap = new Map(locations.map((l) => [l.id, l]));
  const shopSet = new Set(shops.map((s) => s.id));
  const branchMap = new Map(branches.map((b) => [b.id, b]));
  const shopProductMap = new Map(shopProducts.map((sp) => [sp.id, sp]));
  const invMap = new Map(branchInventory.map((inv) => [inv.id, inv]));

  const nextCarts: BranchCart[] = [];
  for (const cart of carts) {
    const loc = locationMap.get(cart.locationId);
    if (!loc || !shopSet.has(cart.shopId)) continue;
    if (!loc.connectedShopIds.includes(cart.shopId)) continue;
    const branch = branchMap.get(cart.branchId);
    if (!branch || branch.shopId !== cart.shopId) continue;

    const validItems = cart.items.filter((item) => {
      const inv = invMap.get(item.inventoryId);
      if (
        !inv ||
        inv.shopId !== cart.shopId ||
        inv.branchId !== cart.branchId
      ) {
        return false;
      }
      const sp = shopProductMap.get(inv.shopProductId);
      return Boolean(sp && sp.shopId === cart.shopId);
    });

    if (validItems.length === 0) continue;

    nextCarts.push(
      validItems.length === cart.items.length
        ? cart
        : {
            ...cart,
            items: validItems,
            updatedAt: new Date().toISOString(),
          }
    );
  }
  return nextCarts;
}

function appendUniqueNotifications(
  existing: AppNotification[],
  candidates: Array<{
    type: NotificationType;
    recipientType: NotificationRecipientType;
    recipientId: string;
    title: string;
    message: string;
    relatedOrderId?: string;
    relatedLedgerEntryId?: string;
    relatedRequestId?: string;
    createdAt?: string;
  }>
): AppNotification[] {
  const seenKeys = new Set(
    existing.map(
      (n) =>
        n.eventKey ||
        buildNotificationEventKey(
          n.type,
          n.recipientType,
          n.recipientId,
          n.relatedLedgerEntryId ?? n.relatedOrderId ?? n.relatedRequestId ?? n.id
        )
    )
  );

  const additions: AppNotification[] = [];
  for (const item of candidates) {
    const relatedRef =
      item.relatedLedgerEntryId ??
      item.relatedOrderId ??
      item.relatedRequestId ??
      generateId("ref");
    const eventKey = buildNotificationEventKey(
      item.type,
      item.recipientType,
      item.recipientId,
      relatedRef
    );
    if (seenKeys.has(eventKey)) continue;
    seenKeys.add(eventKey);
    additions.push({
      id: generateId("notif"),
      eventKey,
      recipientType: item.recipientType,
      recipientId: item.recipientId,
      title: item.title,
      message: item.message,
      type: item.type,
      relatedOrderId: item.relatedOrderId,
      relatedLedgerEntryId: item.relatedLedgerEntryId,
      relatedRequestId: item.relatedRequestId,
      isRead: false,
      createdAt: item.createdAt ?? new Date().toISOString(),
    });
  }

  return additions.length > 0 ? [...additions, ...existing] : existing;
}

function readWorkspaceFromStorage(): PersistedWorkspace {
  if (typeof window === "undefined") return DEFAULT_WORKSPACE;
  try {
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      try {
        window.localStorage.removeItem(legacyKey);
      } catch {
        // Ignore storage access errors
      }
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE;
    const parsed = JSON.parse(raw) as Partial<
      Omit<PersistedWorkspace, "schemaVersion">
    > & {
      schemaVersion?: number;
      products?: LegacyProductV1[];
    };

    const base = {
      activeRole: (parsed.activeRole === "shopkeeper"
        ? "shopkeeper"
        : "buyer") as UserRole,
      locations: Array.isArray(parsed.locations) ? parsed.locations : [],
      selectedLocationId:
        typeof parsed.selectedLocationId === "string"
          ? parsed.selectedLocationId
          : null,
      shops: Array.isArray(parsed.shops) ? parsed.shops : [],
      activeShopId:
        typeof parsed.activeShopId === "string" ? parsed.activeShopId : null,
      branches: Array.isArray(parsed.branches) ? parsed.branches : [],
      selectedBranchId:
        typeof parsed.selectedBranchId === "string"
          ? parsed.selectedBranchId
          : "all",
    };

    if (parsed.schemaVersion === 5) {
      return {
        schemaVersion: 5,
        ...base,
        commonProducts: Array.isArray(parsed.commonProducts)
          ? parsed.commonProducts
          : [],
        shopProducts: Array.isArray(parsed.shopProducts)
          ? parsed.shopProducts
          : [],
        branchInventory: Array.isArray(parsed.branchInventory)
          ? parsed.branchInventory
          : [],
        productRequests: Array.isArray(parsed.productRequests)
          ? parsed.productRequests
          : [],
        carts: Array.isArray(parsed.carts) ? parsed.carts : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        monthlyLedgerEntries: Array.isArray(parsed.monthlyLedgerEntries)
          ? parsed.monthlyLedgerEntries
          : [],
        notifications: Array.isArray(parsed.notifications)
          ? parsed.notifications
          : [],
      };
    }

    // Safe v6 / v4 / v3 / v2 / unversioned normalized workspace -> v5 migration preserving all records
    if (
      parsed.schemaVersion === 6 ||
      parsed.schemaVersion === 4 ||
      parsed.schemaVersion === 3 ||
      parsed.schemaVersion === 2 ||
      (Array.isArray(parsed.commonProducts) &&
        Array.isArray(parsed.shopProducts) &&
        Array.isArray(parsed.branchInventory))
    ) {
      const preservedCommon = Array.isArray(parsed.commonProducts)
        ? parsed.commonProducts.map((cp) => ({
            ...cp,
            source: cp.source ?? ("shop" as const),
            isApproved: cp.isApproved ?? true,
          }))
        : [];
      const nextV5: PersistedWorkspace = {
        schemaVersion: 5,
        ...base,
        commonProducts: preservedCommon,
        shopProducts: Array.isArray(parsed.shopProducts)
          ? parsed.shopProducts
          : [],
        branchInventory: Array.isArray(parsed.branchInventory)
          ? parsed.branchInventory
          : [],
        productRequests: Array.isArray(parsed.productRequests)
          ? parsed.productRequests
          : [],
        carts: Array.isArray(parsed.carts) ? parsed.carts : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        monthlyLedgerEntries: Array.isArray(parsed.monthlyLedgerEntries)
          ? parsed.monthlyLedgerEntries
          : [],
        notifications: Array.isArray(parsed.notifications)
          ? parsed.notifications
          : [],
      };

      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextV5));
      } catch {
        // Ignore write failures during migration
      }

      return nextV5;
    }

    // Legacy v1 -> v5 migration preserving all existing products
    const migrated = Array.isArray(parsed.products)
      ? migrateV1Products(parsed.products)
      : {
          commonProducts: [],
          shopProducts: [],
          branchInventory: [],
        };

    const nextV5FromV1: PersistedWorkspace = {
      schemaVersion: 5,
      ...base,
      ...migrated,
      productRequests: Array.isArray(parsed.productRequests)
        ? parsed.productRequests
        : [],
      carts: [],
      orders: [],
      monthlyLedgerEntries: [],
      notifications: [],
    };

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextV5FromV1));
    } catch {
      // Ignore write failures during migration
    }

    return nextV5FromV1;
  } catch {
    return DEFAULT_WORKSPACE;
  }
}

function getWorkspaceSnapshot(): PersistedWorkspace {
  if (cachedWorkspace === null) {
    cachedWorkspace = readWorkspaceFromStorage();
  }
  return cachedWorkspace;
}

function getServerWorkspaceSnapshot(): PersistedWorkspace {
  return DEFAULT_WORKSPACE;
}

function subscribeWorkspace(listener: () => void): () => void {
  workspaceListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cachedWorkspace = readWorkspaceFromStorage();
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    workspaceListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function commitWorkspace(
  updater: (prev: PersistedWorkspace) => PersistedWorkspace
) {
  const prev = getWorkspaceSnapshot();
  const next = updater(prev);
  cachedWorkspace = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota/access errors
    }
  }
  workspaceListeners.forEach((listener) => listener());
}

interface NammaShopContextValue {
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  locations: BusinessLocation[];
  selectedLocationId: string | null;
  setSelectedLocationId: (id: string | null) => void;
  addLocation: (input: NewLocationInput) => void;
  updateLocation: (id: string, input: NewLocationInput) => void;
  deleteLocation: (id: string) => void;
  toggleShopConnection: (locationId: string, shopId: string) => void;
  connectShopToLocation: (locationId: string, shopId: string) => ActionResult;
  connectNewShopForBuyer: (locationId: string, input: NewShopInput) => void;
  shops: Shop[];
  platformShops: Shop[];
  activeShopId: string | null;
  setActiveShopId: (id: string | null) => void;
  registerShop: (input: NewShopInput) => void;
  updateShop: (
    shopId: string,
    updates: Partial<
      Pick<
        Shop,
        "name" | "ownerName" | "area" | "phone" | "gstNumber" | "pickupHours"
      >
    >
  ) => void;
  deleteShop: (shopId: string) => void;
  selectedCatalogueShopId: string;
  setSelectedCatalogueShopId: (shopId: string) => void;
  branches: ShopBranch[];
  platformBranches: ShopBranch[];
  shopkeeperBranches: ShopBranch[];
  discoverableBranches: DiscoverableShopBranch[];
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  addBranch: (input: NewBranchInput) => void;
  updateBranch: (branchId: string, updates: UpdateBranchInput) => ActionResult;
  deleteBranch: (branchId: string) => void;
  commonProducts: CommonProduct[];
  shopProducts: ShopProduct[];
  platformShopProducts: ShopProduct[];
  branchInventory: BranchInventory[];
  productRequests: ProductRequest[];
  carts: BranchCart[];
  orders: Order[];
  monthlyLedgerEntries: MonthlyLedgerEntry[];
  notifications: AppNotification[];
  activeNotifications: AppNotification[];
  unreadNotificationCount: number;
  resolvedInventory: ResolvedInventoryItem[];
  resolvedCarts: ResolvedBranchCart[];
  focusedOrderId: string | null;
  setFocusedOrderId: (orderId: string | null) => void;
  focusedLedgerEntryId: string | null;
  setFocusedLedgerEntryId: (entryId: string | null) => void;
  focusedRequestId: string | null;
  setFocusedRequestId: (requestId: string | null) => void;
  addShopProduct: (input: NewShopProductInput) => ActionResult;
  assignShopProductToBranch: (
    shopProductId: string,
    branchId: string,
    stockQuantity: number,
    reorderThreshold: number
  ) => void;
  updateShopProduct: (
    shopProductId: string,
    updates: Partial<
      Pick<ShopProduct, "sku" | "wholesalePrice" | "mrp" | "isActive"> &
        Pick<CommonProduct, "name" | "category" | "packSize" | "unit" | "brand">
    >,
    successMessage?: string
  ) => ActionResult;
  deleteShopProduct: (shopProductId: string) => void;
  updateBranchInventory: (
    inventoryId: string,
    updates: Partial<Pick<BranchInventory, "stockQuantity" | "reorderThreshold">>,
    successMessage?: string
  ) => void;
  removeBranchInventory: (inventoryId: string) => void;
  addProductRequest: (input: NewProductRequestInput) => ActionResult;
  approveProductRequest: (
    requestId: string
  ) => ActionResult & { commonProduct?: CommonProduct };
  rejectProductRequest: (requestId: string) => ActionResult;
  loadCuratedCatalog: () => void;
  addToCart: (input: AddToCartInput) => ActionResult;
  updateCartItemQuantity: (
    cartId: string,
    cartItemId: string,
    quantity: number
  ) => ActionResult;
  removeCartItem: (cartId: string, cartItemId: string) => void;
  clearBranchCart: (cartId: string) => void;
  syncCartPrices: (cartId: string) => void;
  placeOrder: (
    cartId: string,
    notes?: string
  ) => ActionResult & { order?: Order };
  updateOrderStatus: (orderId: string, status: OrderStatus) => ActionResult;
  cancelOrder: (orderId: string) => ActionResult;
  requestOrderMonthlyLedger: (
    orderId: string,
    amount?: number,
    note?: string
  ) => ActionResult & { entry?: MonthlyLedgerEntry };
  respondToMonthlyLedgerEntry: (
    entryId: string,
    decision: "accepted" | "rejected"
  ) => ActionResult;
  markMonthlyLedgerSettled: (entryId: string) => ActionResult;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  notification: WorkspaceNotification | null;
  notify: (message: string, type?: "success" | "error") => void;
  dismissNotification: () => void;
  resetWorkspace: () => void;
}

const NammaShopContext = createContext<NammaShopContextValue | undefined>(
  undefined
);

function buildShopAndPrimaryBranch(
  input: NewShopInput,
  ownerUserId?: string
): {
  shop: Shop;
  primaryBranch: ShopBranch;
} {
  const shopId = generateId("shop");
  const cleanName = input.name.trim();
  const cleanArea = input.area.trim();
  const prefix =
    cleanName
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 4)
      .toUpperCase() || "SHOP";

  const shop: Shop = {
    id: shopId,
    ...(ownerUserId ? { ownerUserId } : {}),
    name: cleanName,
    ownerName: input.ownerName.trim() || "Store Owner",
    tagline: input.tagline.trim() || "Grocery & provision supplier",
    area: cleanArea,
    phone: input.phone.trim() || "Not provided",
    gstNumber: input.gstNumber.trim().toUpperCase() || "Not provided",
    pickupHours: input.pickupHours.trim() || "7:00 AM – 8:00 PM",
    deliveryRadiusKm: input.deliveryRadiusKm || 5,
    specialties: [],
  };

  const hasCoords = hasValidCoordinates(
    input.primaryBranchLatitude,
    input.primaryBranchLongitude
  );

  const cleanCity = input.primaryBranchCity?.trim();
  const cleanPinCode = input.primaryBranchPinCode?.trim();

  const primaryBranch: ShopBranch = {
    id: generateId("branch"),
    shopId,
    name: input.primaryBranchName?.trim() || `${cleanName} — Main Branch`,
    branchCode:
      input.primaryBranchCode?.trim().toUpperCase() || `${prefix}-01`,
    area: cleanArea,
    ...(cleanCity ? { city: cleanCity } : {}),
    ...(cleanPinCode ? { pinCode: cleanPinCode } : {}),
    address: input.primaryBranchAddress?.trim() || cleanArea,
    managerName: shop.ownerName,
    phone: shop.phone,
    operatingHours: shop.pickupHours,
    ...(hasCoords
      ? {
          latitude: Number(input.primaryBranchLatitude!.toFixed(6)),
          longitude: Number(input.primaryBranchLongitude!.toFixed(6)),
        }
      : {}),
    isActive: input.primaryBranchIsActive ?? true,
    isDiscoverable: input.primaryBranchIsDiscoverable ?? true,
    isPrimary: true,
  };

  return { shop, primaryBranch };
}

export function NammaShopProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const currentUserId = user?.id ?? null;

  const workspace = useSyncExternalStore(
    subscribeWorkspace,
    getWorkspaceSnapshot,
    getServerWorkspaceSnapshot
  );

  const [selectedCatalogueShopId, setSelectedCatalogueShopId] =
    useState<string>("all");
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const [focusedLedgerEntryId, setFocusedLedgerEntryId] = useState<
    string | null
  >(null);
  const [focusedRequestId, setFocusedRequestId] = useState<string | null>(null);
  const [notification, setNotification] =
    useState<WorkspaceNotification | null>(null);

  const notify = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      idSequence += 1;
      setNotification({
        id: Date.now() * 1000 + (idSequence % 1000),
        type,
        message,
      });
    },
    []
  );

  const dismissNotification = useCallback(() => {
    setNotification(null);
  }, []);

  useEffect(() => {
    if (!notification) return;
    const timer = window.setTimeout(() => {
      setNotification((curr) =>
        curr && curr.id === notification.id ? null : curr
      );
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [notification]);

  const setActiveRole = useCallback((role: UserRole) => {
    commitWorkspace((prev) =>
      prev.activeRole === role ? prev : { ...prev, activeRole: role }
    );
  }, []);

  const setSelectedLocationId = useCallback((id: string | null) => {
    commitWorkspace((prev) => ({ ...prev, selectedLocationId: id }));
  }, []);

  const setActiveShopId = useCallback((id: string | null) => {
    commitWorkspace((prev) => ({ ...prev, activeShopId: id }));
  }, []);

  const setSelectedBranchId = useCallback((id: string) => {
    commitWorkspace((prev) => ({ ...prev, selectedBranchId: id }));
  }, []);

  const scopedLocations = useMemo(
    () =>
      currentUserId
        ? workspace.locations.filter((l) => l.ownerUserId === currentUserId)
        : [],
    [workspace.locations, currentUserId]
  );

  const scopedLocationIds = useMemo(
    () => new Set(scopedLocations.map((l) => l.id)),
    [scopedLocations]
  );

  const scopedShops = useMemo(
    () =>
      currentUserId
        ? workspace.shops.filter((s) => s.ownerUserId === currentUserId)
        : [],
    [workspace.shops, currentUserId]
  );

  const scopedShopIds = useMemo(
    () => new Set(scopedShops.map((s) => s.id)),
    [scopedShops]
  );

  const platformShops = useMemo(
    () =>
      currentUserId
        ? workspace.shops.filter((s) => Boolean(s.ownerUserId))
        : [],
    [workspace.shops, currentUserId]
  );

  const platformShopIds = useMemo(
    () => new Set(platformShops.map((s) => s.id)),
    [platformShops]
  );

  const scopedBranches = useMemo(
    () => workspace.branches.filter((b) => scopedShopIds.has(b.shopId)),
    [workspace.branches, scopedShopIds]
  );

  const platformBranches = useMemo(
    () => workspace.branches.filter((b) => platformShopIds.has(b.shopId)),
    [workspace.branches, platformShopIds]
  );

  const scopedShopProducts = useMemo(
    () => workspace.shopProducts.filter((sp) => scopedShopIds.has(sp.shopId)),
    [workspace.shopProducts, scopedShopIds]
  );

  const platformShopProducts = useMemo(
    () => workspace.shopProducts.filter((sp) => platformShopIds.has(sp.shopId)),
    [workspace.shopProducts, platformShopIds]
  );

  const scopedBranchInventory = useMemo(
    () =>
      workspace.branchInventory.filter((inv) => scopedShopIds.has(inv.shopId)),
    [workspace.branchInventory, scopedShopIds]
  );

  const scopedCarts = useMemo(
    () => workspace.carts.filter((c) => scopedLocationIds.has(c.locationId)),
    [workspace.carts, scopedLocationIds]
  );

  const scopedOrders = useMemo(
    () =>
      workspace.orders.filter(
        (o) =>
          scopedLocationIds.has(o.locationId) || scopedShopIds.has(o.shopId)
      ),
    [workspace.orders, scopedLocationIds, scopedShopIds]
  );

  const scopedMonthlyLedgerEntries = useMemo(
    () =>
      workspace.monthlyLedgerEntries.filter(
        (e) =>
          scopedLocationIds.has(e.locationId) || scopedShopIds.has(e.shopId)
      ),
    [workspace.monthlyLedgerEntries, scopedLocationIds, scopedShopIds]
  );

  const scopedProductRequests = useMemo(
    () =>
      currentUserId
        ? workspace.productRequests.filter(
            (r) =>
              r.ownerUserId === currentUserId ||
              (r.requestedByRole === "shopkeeper"
                ? scopedShopIds.has(r.requestedById)
                : scopedLocationIds.has(r.requestedById))
          )
        : [],
    [workspace.productRequests, currentUserId, scopedShopIds, scopedLocationIds]
  );

  const resolvedActiveLocationId = useMemo(
    () =>
      workspace.selectedLocationId &&
      scopedLocationIds.has(workspace.selectedLocationId)
        ? workspace.selectedLocationId
        : scopedLocations[0]?.id ?? null,
    [workspace.selectedLocationId, scopedLocationIds, scopedLocations]
  );

  const resolvedActiveShopId = useMemo(
    () =>
      workspace.activeShopId && scopedShopIds.has(workspace.activeShopId)
        ? workspace.activeShopId
        : scopedShops[0]?.id ?? null,
    [workspace.activeShopId, scopedShopIds, scopedShops]
  );

  const shopkeeperBranches = useMemo(
    () =>
      resolvedActiveShopId
        ? workspace.branches.filter((b) => b.shopId === resolvedActiveShopId)
        : [],
    [resolvedActiveShopId, workspace.branches]
  );

  const resolvedSelectedBranchId = useMemo(
    () =>
      workspace.selectedBranchId !== "all" &&
      shopkeeperBranches.some((b) => b.id === workspace.selectedBranchId)
        ? workspace.selectedBranchId
        : "all",
    [workspace.selectedBranchId, shopkeeperBranches]
  );

  const scopedNotifications = useMemo(
    () =>
      workspace.notifications.filter((n) =>
        n.recipientType === "buyer"
          ? scopedLocationIds.has(n.recipientId)
          : n.recipientType === "shopkeeper"
          ? scopedShopIds.has(n.recipientId)
          : false
      ),
    [workspace.notifications, scopedLocationIds, scopedShopIds]
  );

  const activeNotifications = useMemo(() => {
    if (workspace.activeRole === "buyer") {
      if (!resolvedActiveLocationId) return [];
      return scopedNotifications.filter(
        (n) =>
          n.recipientType === "buyer" &&
          n.recipientId === resolvedActiveLocationId
      );
    }
    if (!resolvedActiveShopId) return [];
    return scopedNotifications.filter(
      (n) =>
        n.recipientType === "shopkeeper" &&
        n.recipientId === resolvedActiveShopId
    );
  }, [
    workspace.activeRole,
    scopedNotifications,
    resolvedActiveLocationId,
    resolvedActiveShopId,
  ]);

  const unreadNotificationCount = useMemo(
    () => activeNotifications.filter((n) => !n.isRead).length,
    [activeNotifications]
  );

  const resolvedInventory = useMemo<ResolvedInventoryItem[]>(() => {
    const shopProductMap = new Map(
      platformShopProducts.map((sp) => [sp.id, sp])
    );
    const commonProductMap = new Map(
      workspace.commonProducts.map((cp) => [cp.id, cp])
    );

    const items: ResolvedInventoryItem[] = [];
    for (const inv of workspace.branchInventory) {
      if (!platformShopIds.has(inv.shopId)) continue;
      const sp = shopProductMap.get(inv.shopProductId);
      if (!sp) continue;
      const cp = commonProductMap.get(sp.commonProductId);
      if (!cp) continue;

      items.push({
        inventoryId: inv.id,
        shopProductId: sp.id,
        commonProductId: cp.id,
        shopId: inv.shopId,
        branchId: inv.branchId,
        sku: sp.sku,
        name: cp.name,
        brand: cp.brand,
        category: cp.category,
        packSize: cp.packSize,
        unit: cp.unit,
        wholesalePrice: sp.wholesalePrice,
        mrp: sp.mrp,
        stockQuantity: inv.stockQuantity,
        reorderThreshold: inv.reorderThreshold,
        isActive: sp.isActive,
        lastUpdated: inv.lastUpdated,
      });
    }
    return items;
  }, [
    workspace.branchInventory,
    platformShopIds,
    platformShopProducts,
    workspace.commonProducts,
  ]);

  const discoverableBranches = useMemo<DiscoverableShopBranch[]>(() => {
    const shopMap = new Map(platformShops.map((s) => [s.id, s]));
    const activeCountByBranch = new Map<string, number>();

    for (const item of resolvedInventory) {
      if (!item.isActive) continue;
      activeCountByBranch.set(
        item.branchId,
        (activeCountByBranch.get(item.branchId) ?? 0) + 1
      );
    }

    const projected: DiscoverableShopBranch[] = [];
    for (const branch of platformBranches) {
      if (branch.isActive === false || branch.isDiscoverable === false) {
        continue;
      }
      const shop = shopMap.get(branch.shopId);
      if (!shop) continue;

      const validCoords = hasValidCoordinates(branch.latitude, branch.longitude);
      projected.push({
        shopId: shop.id,
        shopName: shop.name,
        tagline: shop.tagline,
        pickupHours: shop.pickupHours,
        deliveryRadiusKm: shop.deliveryRadiusKm,
        specialties: shop.specialties,
        branchId: branch.id,
        branchName: branch.name,
        branchCode: branch.branchCode,
        area: branch.area,
        city: branch.city,
        pinCode: branch.pinCode,
        address: branch.address,
        phone: branch.phone,
        operatingHours: branch.operatingHours,
        isPrimary: branch.isPrimary,
        latitude: validCoords ? branch.latitude : undefined,
        longitude: validCoords ? branch.longitude : undefined,
        hasCoordinates: validCoords,
        activeProductCount: activeCountByBranch.get(branch.id) ?? 0,
      });
    }

    return projected;
  }, [platformBranches, platformShops, resolvedInventory]);

  const resolvedCarts = useMemo<ResolvedBranchCart[]>(() => {
    const locationMap = new Map(scopedLocations.map((l) => [l.id, l]));
    const shopMap = new Map(platformShops.map((s) => [s.id, s]));
    const branchMap = new Map(platformBranches.map((b) => [b.id, b]));
    const invMap = new Map(workspace.branchInventory.map((i) => [i.id, i]));
    const spMap = new Map(platformShopProducts.map((sp) => [sp.id, sp]));
    const cpMap = new Map(workspace.commonProducts.map((cp) => [cp.id, cp]));

    return scopedCarts.map((cart) => {
      const location = locationMap.get(cart.locationId);
      const shop = shopMap.get(cart.shopId);
      const branch = branchMap.get(cart.branchId);
      const isShopConnected = Boolean(
        location && location.connectedShopIds.includes(cart.shopId)
      );

      const resolvedItems: ResolvedCartItem[] = cart.items.map((item) => {
        const inv = invMap.get(item.inventoryId);
        const sp = inv
          ? spMap.get(inv.shopProductId)
          : spMap.get(item.shopProductId);
        const cp = sp
          ? cpMap.get(sp.commonProductId)
          : cpMap.get(item.commonProductId);

        const issues: CartItemIssue[] = [];
        if (!isShopConnected) {
          issues.push("shop_disconnected");
        }
        if (!branch || branch.shopId !== cart.shopId) {
          issues.push("branch_missing");
        }
        if (
          !inv ||
          inv.shopId !== cart.shopId ||
          inv.branchId !== cart.branchId ||
          !sp ||
          !cp
        ) {
          issues.push("listing_missing");
        } else {
          if (!sp.isActive) {
            issues.push("inactive_product");
          }
          if (inv.stockQuantity <= 0) {
            issues.push("out_of_stock");
          } else if (item.quantity > inv.stockQuantity) {
            issues.push("insufficient_stock");
          }
          if (sp.wholesalePrice !== item.unitPriceSnapshot) {
            issues.push("price_changed");
          }
        }

        const currentWholesalePrice =
          sp?.wholesalePrice ?? item.unitPriceSnapshot;
        const currentMrp = sp?.mrp ?? item.mrpSnapshot;
        const lineSubtotal = currentWholesalePrice * item.quantity;
        const lineMrpTotal =
          Math.max(currentMrp, currentWholesalePrice) * item.quantity;
        const lineSavings = Math.max(0, lineMrpTotal - lineSubtotal);
        const hasPriceChanged = issues.includes("price_changed");
        const hasStockIssue =
          issues.includes("out_of_stock") ||
          issues.includes("insufficient_stock");

        return {
          cartItemId: item.id,
          inventoryId: item.inventoryId,
          shopProductId: sp?.id ?? item.shopProductId,
          commonProductId: cp?.id ?? item.commonProductId,
          sku: sp?.sku ?? "UNAVAILABLE",
          name: cp?.name ?? "Unavailable Product",
          brand: cp?.brand,
          category: cp?.category ?? "Grains & Rice",
          packSize: cp?.packSize ?? "",
          unit: cp?.unit ?? "Unit",
          quantity: item.quantity,
          unitPriceSnapshot: item.unitPriceSnapshot,
          mrpSnapshot: item.mrpSnapshot,
          currentWholesalePrice,
          currentMrp,
          availableStock: inv?.stockQuantity ?? 0,
          isActive: Boolean(sp?.isActive),
          lineSubtotal,
          lineMrpTotal,
          lineSavings,
          hasPriceChanged,
          hasStockIssue,
          issues,
          isOrderable: issues.length === 0 && item.quantity > 0,
          addedAt: item.addedAt,
          updatedAt: item.updatedAt,
        };
      });

      const subtotal = resolvedItems.reduce(
        (sum, i) => sum + i.lineSubtotal,
        0
      );
      const mrpTotal = resolvedItems.reduce(
        (sum, i) => sum + i.lineMrpTotal,
        0
      );
      const totalUnits = resolvedItems.reduce((sum, i) => sum + i.quantity, 0);
      const hasPriceChanges = resolvedItems.some((i) => i.hasPriceChanged);
      const hasStockIssues = resolvedItems.some((i) => i.hasStockIssue);
      const hasUnavailableItems = resolvedItems.some(
        (i) =>
          i.issues.includes("shop_disconnected") ||
          i.issues.includes("branch_missing") ||
          i.issues.includes("listing_missing") ||
          i.issues.includes("inactive_product")
      );

      return {
        id: cart.id,
        locationId: cart.locationId,
        locationName: location?.name ?? "Removed Location",
        locationArea: location?.area ?? "",
        shopId: cart.shopId,
        shopName: shop?.name ?? "Removed Shop",
        branchId: cart.branchId,
        branchName: branch?.name ?? "Removed Branch",
        branchCode: branch?.branchCode ?? "",
        branchArea: branch?.area ?? "",
        branchAddress: branch?.address ?? "",
        isShopConnected,
        items: resolvedItems,
        itemCount: resolvedItems.length,
        totalUnits,
        subtotal,
        mrpTotal,
        totalSavings: Math.max(0, mrpTotal - subtotal),
        hasPriceChanges,
        hasStockIssues,
        hasUnavailableItems,
        canPlaceOrder:
          resolvedItems.length > 0 && resolvedItems.every((i) => i.isOrderable),
        notes: cart.notes,
        createdAt: cart.createdAt,
        updatedAt: cart.updatedAt,
      };
    });
  }, [
    scopedCarts,
    scopedLocations,
    platformShops,
    platformBranches,
    workspace.branchInventory,
    platformShopProducts,
    workspace.commonProducts,
  ]);

  const addLocation = useCallback(
    (input: NewLocationInput) => {
      const newLoc: BusinessLocation = {
        id: generateId("loc"),
        ...(currentUserId ? { ownerUserId: currentUserId } : {}),
        name: input.name.trim(),
        businessType: input.businessType,
        address: input.address.trim(),
        area: input.area.trim(),
        city: input.city.trim(),
        pinCode: input.pinCode.trim(),
        contactName: input.contactName.trim(),
        phone: input.phone.trim(),
        dailyMealsServed: Math.max(0, input.dailyMealsServed || 0),
        connectedShopIds: [],
        isPrimary: scopedLocations.length === 0,
      };
      commitWorkspace((prev) => ({
        ...prev,
        locations: [...prev.locations, newLoc],
        selectedLocationId: newLoc.id,
      }));
      notify(`Added location "${newLoc.name}".`);
    },
    [currentUserId, scopedLocations.length, notify]
  );

  const updateLocation = useCallback(
    (id: string, input: NewLocationInput) => {
      commitWorkspace((prev) => ({
        ...prev,
        locations: prev.locations.map((loc) =>
          loc.id === id && (!currentUserId || loc.ownerUserId === currentUserId)
            ? {
                ...loc,
                name: input.name.trim(),
                businessType: input.businessType,
                address: input.address.trim(),
                area: input.area.trim(),
                city: input.city.trim(),
                pinCode: input.pinCode.trim(),
                contactName: input.contactName.trim(),
                phone: input.phone.trim(),
                dailyMealsServed: Math.max(0, input.dailyMealsServed || 0),
              }
            : loc
        ),
      }));
      notify(`Updated location "${input.name.trim()}".`);
    },
    [currentUserId, notify]
  );

  const deleteLocation = useCallback(
    (id: string) => {
      const target = scopedLocations.find((loc) => loc.id === id);
      if (!target) return;
      commitWorkspace((prev) => {
        const remaining = prev.locations.filter((loc) => loc.id !== id);
        return {
          ...prev,
          locations: remaining,
          selectedLocationId:
            prev.selectedLocationId === id
              ? remaining.find((l) => l.ownerUserId === currentUserId)?.id ??
                null
              : prev.selectedLocationId,
          carts: pruneWorkspaceCarts(
            prev.carts,
            remaining,
            prev.shops,
            prev.branches,
            prev.shopProducts,
            prev.branchInventory
          ),
          notifications: prev.notifications.filter(
            (n) => !(n.recipientType === "buyer" && n.recipientId === id)
          ),
        };
      });
      notify(`Deleted location "${target.name}".`);
    },
    [scopedLocations, currentUserId, notify]
  );

  const toggleShopConnection = useCallback(
    (locationId: string, shopId: string) => {
      const shop = workspace.shops.find((s) => s.id === shopId);
      const location = workspace.locations.find((l) => l.id === locationId);
      const wasConnected =
        location?.connectedShopIds.includes(shopId) ?? false;

      commitWorkspace((prev) => {
        const nextLocations = prev.locations.map((loc) => {
          if (loc.id !== locationId) return loc;
          const currentlyConnected = loc.connectedShopIds.includes(shopId);
          return {
            ...loc,
            connectedShopIds: currentlyConnected
              ? loc.connectedShopIds.filter((id) => id !== shopId)
              : [...loc.connectedShopIds, shopId],
          };
        });

        return {
          ...prev,
          locations: nextLocations,
          carts: pruneWorkspaceCarts(
            prev.carts,
            nextLocations,
            prev.shops,
            prev.branches,
            prev.shopProducts,
            prev.branchInventory
          ),
        };
      });

      if (shop) {
        notify(
          wasConnected
            ? `Disconnected "${shop.name}".`
            : `Connected "${shop.name}" to ${location?.name ?? "location"}.`
        );
      }
    },
    [workspace.shops, workspace.locations, notify]
  );

  const connectShopToLocation = useCallback(
    (locationId: string, shopId: string): ActionResult => {
      const shop = workspace.shops.find((s) => s.id === shopId);
      const location = workspace.locations.find((l) => l.id === locationId);
      if (!shop || !location) {
        return {
          ok: false,
          message: "Select a valid buyer location and shop first.",
        };
      }
      const alreadyConnected = location.connectedShopIds.includes(shopId);
      if (!alreadyConnected) {
        commitWorkspace((prev) => ({
          ...prev,
          locations: prev.locations.map((loc) =>
            loc.id === locationId && !loc.connectedShopIds.includes(shopId)
              ? {
                  ...loc,
                  connectedShopIds: [...loc.connectedShopIds, shopId],
                }
              : loc
          ),
        }));
        notify(`Connected "${shop.name}" to ${location.name}.`);
      }
      return { ok: true };
    },
    [workspace.shops, workspace.locations, notify]
  );

  const registerShop = useCallback(
    (input: NewShopInput) => {
      if (!input.name.trim() || !input.area.trim()) return;
      const { shop, primaryBranch } = buildShopAndPrimaryBranch(
        input,
        currentUserId ?? undefined
      );
      commitWorkspace((prev) => ({
        ...prev,
        shops: [...prev.shops, shop],
        branches: [...prev.branches, primaryBranch],
        activeShopId: shop.id,
        selectedBranchId: "all",
      }));
      notify(`Registered shop "${shop.name}".`);
    },
    [currentUserId, notify]
  );

  const updateShop = useCallback(
    (
      shopId: string,
      updates: Partial<
        Pick<
          Shop,
          "name" | "ownerName" | "area" | "phone" | "gstNumber" | "pickupHours"
        >
      >
    ) => {
      commitWorkspace((prev) => ({
        ...prev,
        shops: prev.shops.map((shop) =>
          shop.id === shopId &&
          (!currentUserId || shop.ownerUserId === currentUserId)
            ? {
                ...shop,
                ...updates,
                name:
                  updates.name !== undefined ? updates.name.trim() : shop.name,
                ownerName:
                  updates.ownerName !== undefined
                    ? updates.ownerName.trim() || "Store Owner"
                    : shop.ownerName,
                area:
                  updates.area !== undefined ? updates.area.trim() : shop.area,
                phone:
                  updates.phone !== undefined
                    ? updates.phone.trim() || "Not provided"
                    : shop.phone,
                gstNumber:
                  updates.gstNumber !== undefined
                    ? updates.gstNumber.trim().toUpperCase() || "Not provided"
                    : shop.gstNumber,
                pickupHours:
                  updates.pickupHours !== undefined
                    ? updates.pickupHours.trim() || "7:00 AM – 8:00 PM"
                    : shop.pickupHours,
              }
            : shop
        ),
      }));
      notify("Updated shop details.");
    },
    [currentUserId, notify]
  );

  const deleteShop = useCallback(
    (shopId: string) => {
      const target = scopedShops.find((s) => s.id === shopId);
      if (!target) return;
      commitWorkspace((prev) => {
        const remainingShops = prev.shops.filter((s) => s.id !== shopId);
        const remainingBranches = prev.branches.filter(
          (b) => b.shopId !== shopId
        );
        const remainingShopProducts = prev.shopProducts.filter(
          (sp) => sp.shopId !== shopId
        );
        const remainingInventory = prev.branchInventory.filter(
          (inv) => inv.shopId !== shopId
        );
        const nextLocations = prev.locations.map((loc) => ({
          ...loc,
          connectedShopIds: loc.connectedShopIds.filter((id) => id !== shopId),
        }));

        return {
          ...prev,
          shops: remainingShops,
          branches: remainingBranches,
          shopProducts: remainingShopProducts,
          branchInventory: remainingInventory,
          locations: nextLocations,
          carts: pruneWorkspaceCarts(
            prev.carts,
            nextLocations,
            remainingShops,
            remainingBranches,
            remainingShopProducts,
            remainingInventory
          ),
          activeShopId:
            prev.activeShopId === shopId
              ? remainingShops.find((s) => s.ownerUserId === currentUserId)
                  ?.id ?? null
              : prev.activeShopId,
          selectedBranchId:
            prev.activeShopId === shopId ? "all" : prev.selectedBranchId,
          notifications: prev.notifications.filter(
            (n) =>
              !(n.recipientType === "shopkeeper" && n.recipientId === shopId)
          ),
        };
      });
      notify(`Deleted shop "${target.name}".`);
    },
    [scopedShops, currentUserId, notify]
  );

  const connectNewShopForBuyer = useCallback(
    (locationId: string, input: NewShopInput) => {
      if (!input.name.trim() || !input.area.trim()) return;
      const { shop, primaryBranch } = buildShopAndPrimaryBranch(
        input,
        currentUserId ?? undefined
      );
      commitWorkspace((prev) => ({
        ...prev,
        shops: [...prev.shops, shop],
        branches: [...prev.branches, primaryBranch],
        activeShopId:
          prev.activeShopId &&
          prev.shops.some(
            (s) => s.id === prev.activeShopId && s.ownerUserId === currentUserId
          )
            ? prev.activeShopId
            : shop.id,
        locations: prev.locations.map((loc) =>
          loc.id === locationId
            ? { ...loc, connectedShopIds: [...loc.connectedShopIds, shop.id] }
            : loc
        ),
      }));
      notify(`Connected "${shop.name}".`);
    },
    [currentUserId, notify]
  );

  const addBranch = useCallback(
    (input: NewBranchInput) => {
      const targetShopId = resolvedActiveShopId;
      if (!targetShopId) return;
      const shopId = targetShopId;
      const shopBranchesCount = workspace.branches.filter(
        (b) => b.shopId === shopId
      ).length;
      const validCoords = hasValidCoordinates(input.latitude, input.longitude);
      const newBranch: ShopBranch = {
        id: generateId("branch"),
        shopId,
        name: input.name.trim(),
        branchCode:
          input.branchCode.trim().toUpperCase() ||
          `BR-0${shopBranchesCount + 1}`,
        area: input.area.trim(),
        ...(input.city?.trim() ? { city: input.city.trim() } : {}),
        ...(input.pinCode?.trim() ? { pinCode: input.pinCode.trim() } : {}),
        address: input.address.trim() || input.area.trim(),
        managerName: input.managerName.trim() || "Branch Manager",
        phone: input.phone.trim() || "Not provided",
        operatingHours: input.operatingHours.trim() || "7:00 AM – 8:00 PM",
        ...(validCoords
          ? {
              latitude: Number(input.latitude!.toFixed(6)),
              longitude: Number(input.longitude!.toFixed(6)),
            }
          : {}),
        isActive: input.isActive ?? true,
        isDiscoverable: input.isDiscoverable ?? true,
      };
      commitWorkspace((prev) => ({
        ...prev,
        branches: [...prev.branches, newBranch],
        selectedBranchId: newBranch.id,
      }));
      notify(`Added branch "${newBranch.name}".`);
    },
    [resolvedActiveShopId, workspace.branches, notify]
  );

  const updateBranch = useCallback(
    (branchId: string, updates: UpdateBranchInput): ActionResult => {
      const target = workspace.branches.find((b) => b.id === branchId);
      if (!target) {
        return { ok: false, message: "Branch record not found." };
      }

      const hasLatUpdate = Object.prototype.hasOwnProperty.call(
        updates,
        "latitude"
      );
      const hasLngUpdate = Object.prototype.hasOwnProperty.call(
        updates,
        "longitude"
      );
      const nextLat = hasLatUpdate ? updates.latitude : target.latitude;
      const nextLng = hasLngUpdate ? updates.longitude : target.longitude;

      const bothUnset = nextLat === undefined && nextLng === undefined;
      const bothValid = hasValidCoordinates(nextLat, nextLng);

      if (!bothUnset && !bothValid) {
        return {
          ok: false,
          message:
            "Provide both a valid latitude (-90 to 90) and longitude (-180 to 180), or leave both empty.",
        };
      }

      commitWorkspace((prev) => ({
        ...prev,
        branches: prev.branches.map((branch) => {
          if (branch.id !== branchId) return branch;
          return {
            ...branch,
            name:
              updates.name !== undefined
                ? updates.name.trim() || branch.name
                : branch.name,
            branchCode:
              updates.branchCode !== undefined
                ? updates.branchCode.trim().toUpperCase() || branch.branchCode
                : branch.branchCode,
            area:
              updates.area !== undefined
                ? updates.area.trim() || branch.area
                : branch.area,
            city:
              updates.city !== undefined
                ? updates.city.trim() || undefined
                : branch.city,
            pinCode:
              updates.pinCode !== undefined
                ? updates.pinCode.trim() || undefined
                : branch.pinCode,
            address:
              updates.address !== undefined
                ? updates.address.trim() || branch.address
                : branch.address,
            managerName:
              updates.managerName !== undefined
                ? updates.managerName.trim() || "Branch Manager"
                : branch.managerName,
            phone:
              updates.phone !== undefined
                ? updates.phone.trim() || "Not provided"
                : branch.phone,
            operatingHours:
              updates.operatingHours !== undefined
                ? updates.operatingHours.trim() || "7:00 AM – 8:00 PM"
                : branch.operatingHours,
            latitude:
              bothValid && typeof nextLat === "number"
                ? Number(nextLat.toFixed(6))
                : undefined,
            longitude:
              bothValid && typeof nextLng === "number"
                ? Number(nextLng.toFixed(6))
                : undefined,
            isActive:
              updates.isActive !== undefined
                ? updates.isActive
                : branch.isActive ?? true,
            isDiscoverable:
              updates.isDiscoverable !== undefined
                ? updates.isDiscoverable
                : branch.isDiscoverable ?? true,
          };
        }),
      }));

      notify(`Updated branch "${updates.name?.trim() || target.name}".`);
      return { ok: true };
    },
    [workspace.branches, notify]
  );

  const deleteBranch = useCallback(
    (branchId: string) => {
      const target = workspace.branches.find((b) => b.id === branchId);
      if (!target) return;
      const siblingBranches = workspace.branches.filter(
        (b) => b.shopId === target.shopId && b.id !== branchId
      );
      if (siblingBranches.length === 0) {
        notify("A shop must keep at least one branch.", "error");
        return;
      }
      commitWorkspace((prev) => {
        const remainingBranches = prev.branches.filter(
          (b) => b.id !== branchId
        );
        const remainingInventory = prev.branchInventory.filter(
          (inv) => inv.branchId !== branchId
        );
        return {
          ...prev,
          branches: remainingBranches,
          branchInventory: remainingInventory,
          carts: pruneWorkspaceCarts(
            prev.carts,
            prev.locations,
            prev.shops,
            remainingBranches,
            prev.shopProducts,
            remainingInventory
          ),
          selectedBranchId:
            prev.selectedBranchId === branchId ? "all" : prev.selectedBranchId,
        };
      });
      notify(`Removed branch "${target.name}".`);
    },
    [workspace.branches, notify]
  );

  const addShopProduct = useCallback(
    (input: NewShopProductInput): ActionResult => {
      const targetShopId = resolvedActiveShopId;
      if (!targetShopId || input.branchIds.length === 0) {
        return { ok: false, message: "Select an active shop and at least one branch." };
      }
      const shopId = targetShopId;
      const nowIso = new Date().toISOString();
      const cleanName = input.name.trim();
      const cleanPack = input.packSize.trim();
      const cleanUnit = input.unit.trim() || "Unit";
      const cleanBrand = input.brand?.trim() || undefined;
      const cleanSku = input.sku.trim().toUpperCase();

      let result: ActionResult = { ok: false, message: "Unable to add product." };

      commitWorkspace((prev) => {
        if (
          prev.shopProducts.some(
            (sp) => sp.shopId === shopId && sp.sku === cleanSku
          )
        ) {
          result = {
            ok: false,
            message: `SKU "${cleanSku}" already exists in your shop.`,
          };
          return prev;
        }

        // 1. Resolve or create CommonProduct
        let common = input.commonProductId
          ? prev.commonProducts.find((cp) => cp.id === input.commonProductId)
          : prev.commonProducts.find(
              (cp) =>
                normalizeProductKey(
                  cp.name,
                  cp.category,
                  cp.packSize,
                  cp.unit,
                  cp.brand
                ) ===
                normalizeProductKey(
                  cleanName,
                  input.category,
                  cleanPack,
                  cleanUnit,
                  cleanBrand
                )
            );

        if (
          common &&
          prev.shopProducts.some(
            (sp) => sp.shopId === shopId && sp.commonProductId === common!.id
          )
        ) {
          result = {
            ok: false,
            message: `"${common.name}" is already listed in your shop. Use "+ Branch" or Edit on the existing listing instead.`,
          };
          return prev;
        }

        const nextCommonProducts = [...prev.commonProducts];
        if (!common) {
          common = {
            id: generateId("cp"),
            name: cleanName,
            category: input.category,
            packSize: cleanPack,
            unit: cleanUnit,
            brand: cleanBrand,
            source: "shop",
            isApproved: true,
            createdByShopId: shopId,
            createdAt: nowIso,
          };
          nextCommonProducts.unshift(common);
        }

        // 2. Create ShopProduct
        const shopProduct: ShopProduct = {
          id: generateId("sp"),
          shopId,
          commonProductId: common.id,
          sku: cleanSku,
          wholesalePrice: input.wholesalePrice,
          mrp: input.mrp,
          isActive: input.isActive !== false,
          updatedAt: "Just now",
        };

        // 3. Create BranchInventory rows for each selected branch
        const newInventories: BranchInventory[] = input.branchIds.map(
          (branchId) => ({
            id: generateId("inv"),
            shopId,
            branchId,
            shopProductId: shopProduct.id,
            stockQuantity: Math.max(0, input.stockQuantity),
            reorderThreshold: Math.max(0, input.reorderThreshold),
            lastUpdated: "Just now",
          })
        );

        result = {
          ok: true,
          message: `Added "${common.name}" across ${input.branchIds.length} ${
            input.branchIds.length === 1 ? "branch" : "branches"
          }.`,
        };

        return {
          ...prev,
          commonProducts: nextCommonProducts,
          shopProducts: [shopProduct, ...prev.shopProducts],
          branchInventory: [...newInventories, ...prev.branchInventory],
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [resolvedActiveShopId, notify]
  );

  const assignShopProductToBranch = useCallback(
    (
      shopProductId: string,
      branchId: string,
      stockQuantity: number,
      reorderThreshold: number
    ) => {
      const sp = workspace.shopProducts.find((item) => item.id === shopProductId);
      if (!sp) return;

      const existing = workspace.branchInventory.find(
        (inv) => inv.shopProductId === shopProductId && inv.branchId === branchId
      );
      if (existing) {
        notify("This product is already assigned to that branch.", "error");
        return;
      }

      const newInv: BranchInventory = {
        id: generateId("inv"),
        shopId: sp.shopId,
        branchId,
        shopProductId,
        stockQuantity: Math.max(0, stockQuantity),
        reorderThreshold: Math.max(0, reorderThreshold),
        lastUpdated: "Just now",
      };

      commitWorkspace((prev) => ({
        ...prev,
        branchInventory: [newInv, ...prev.branchInventory],
      }));
      notify("Assigned product to branch.");
    },
    [workspace.shopProducts, workspace.branchInventory, notify]
  );

  const updateShopProduct = useCallback(
    (
      shopProductId: string,
      updates: Partial<
        Pick<ShopProduct, "sku" | "wholesalePrice" | "mrp" | "isActive"> &
          Pick<CommonProduct, "name" | "category" | "packSize" | "unit" | "brand">
      >,
      successMessage?: string
    ): ActionResult => {
      let result: ActionResult = { ok: false, message: "Product listing not found." };

      commitWorkspace((prev) => {
        const targetSp = prev.shopProducts.find((sp) => sp.id === shopProductId);
        if (!targetSp) return prev;

        const nextSku =
          updates.sku !== undefined
            ? updates.sku.trim().toUpperCase()
            : targetSp.sku;

        if (
          prev.shopProducts.some(
            (sp) =>
              sp.id !== shopProductId &&
              sp.shopId === targetSp.shopId &&
              sp.sku === nextSku
          )
        ) {
          result = {
            ok: false,
            message: `SKU "${nextSku}" is already used by another listing in your shop.`,
          };
          return prev;
        }

        const currentCp = prev.commonProducts.find(
          (cp) => cp.id === targetSp.commonProductId
        );

        const nextName =
          updates.name !== undefined
            ? updates.name.trim()
            : currentCp?.name ?? "";
        const nextCategory =
          updates.category !== undefined
            ? updates.category
            : currentCp?.category ?? "Grains & Rice";
        const nextPackSize =
          updates.packSize !== undefined
            ? updates.packSize.trim()
            : currentCp?.packSize ?? "";
        const nextUnit =
          updates.unit !== undefined
            ? updates.unit.trim() || "Unit"
            : currentCp?.unit ?? "Unit";
        const nextBrand =
          updates.brand !== undefined
            ? updates.brand?.trim() || undefined
            : currentCp?.brand;

        const identityChanged =
          !currentCp ||
          currentCp.name !== nextName ||
          currentCp.category !== nextCategory ||
          currentCp.packSize !== nextPackSize ||
          currentCp.unit !== nextUnit ||
          currentCp.brand !== nextBrand;

        let resolvedCommonId = targetSp.commonProductId;
        let nextCommonProducts = prev.commonProducts;

        // Never mutate an existing CommonProduct in-place, because another shop may share it.
        // Instead, resolve or create a matching CommonProduct and re-point ONLY this ShopProduct.
        if (identityChanged) {
          const targetKey = normalizeProductKey(
            nextName,
            nextCategory,
            nextPackSize,
            nextUnit,
            nextBrand
          );
          const existingMatch = prev.commonProducts.find(
            (cp) =>
              normalizeProductKey(
                cp.name,
                cp.category,
                cp.packSize,
                cp.unit,
                cp.brand
              ) === targetKey
          );

          if (existingMatch) {
            if (
              existingMatch.id !== targetSp.commonProductId &&
              prev.shopProducts.some(
                (sp) =>
                  sp.id !== shopProductId &&
                  sp.shopId === targetSp.shopId &&
                  sp.commonProductId === existingMatch.id
              )
            ) {
              result = {
                ok: false,
                message: `Your shop already lists "${existingMatch.name}". Edit that listing instead.`,
              };
              return prev;
            }
            resolvedCommonId = existingMatch.id;
          } else {
            const forkedCommon: CommonProduct = {
              id: generateId("cp"),
              name: nextName,
              category: nextCategory,
              packSize: nextPackSize,
              unit: nextUnit,
              brand: nextBrand,
              source: "shop",
              isApproved: true,
              createdByShopId: targetSp.shopId,
              createdAt: new Date().toISOString(),
            };
            resolvedCommonId = forkedCommon.id;
            nextCommonProducts = [forkedCommon, ...prev.commonProducts];
          }
        }

        const nextShopProducts = prev.shopProducts.map((sp) =>
          sp.id === shopProductId
            ? {
                ...sp,
                commonProductId: resolvedCommonId,
                sku: nextSku,
                wholesalePrice:
                  updates.wholesalePrice !== undefined
                    ? updates.wholesalePrice
                    : sp.wholesalePrice,
                mrp: updates.mrp !== undefined ? updates.mrp : sp.mrp,
                isActive:
                  updates.isActive !== undefined
                    ? updates.isActive
                    : sp.isActive,
                updatedAt: "Just now",
              }
            : sp
        );

        const nextCarts =
          resolvedCommonId !== targetSp.commonProductId
            ? prev.carts.map((cart) => ({
                ...cart,
                items: cart.items.map((item) =>
                  item.shopProductId === shopProductId
                    ? { ...item, commonProductId: resolvedCommonId }
                    : item
                ),
              }))
            : prev.carts;

        result = { ok: true, message: successMessage };
        return {
          ...prev,
          commonProducts: nextCommonProducts,
          shopProducts: nextShopProducts,
          carts: nextCarts,
        };
      });

      if (result.ok && successMessage) {
        notify(successMessage, "success");
      } else if (!result.ok && result.message) {
        notify(result.message, "error");
      }
      return result;
    },
    [notify]
  );

  const deleteShopProduct = useCallback(
    (shopProductId: string) => {
      const targetSp = workspace.shopProducts.find((sp) => sp.id === shopProductId);
      const common = targetSp
        ? workspace.commonProducts.find((cp) => cp.id === targetSp.commonProductId)
        : undefined;

      commitWorkspace((prev) => {
        const remainingShopProducts = prev.shopProducts.filter(
          (sp) => sp.id !== shopProductId
        );
        const remainingInventory = prev.branchInventory.filter(
          (inv) => inv.shopProductId !== shopProductId
        );
        return {
          ...prev,
          shopProducts: remainingShopProducts,
          branchInventory: remainingInventory,
          carts: pruneWorkspaceCarts(
            prev.carts,
            prev.locations,
            prev.shops,
            prev.branches,
            remainingShopProducts,
            remainingInventory
          ),
        };
      });

      if (common) {
        notify(`Deleted product "${common.name}" from shop catalogue.`);
      }
    },
    [workspace.shopProducts, workspace.commonProducts, notify]
  );

  const updateBranchInventory = useCallback(
    (
      inventoryId: string,
      updates: Partial<Pick<BranchInventory, "stockQuantity" | "reorderThreshold">>,
      successMessage?: string
    ) => {
      commitWorkspace((prev) => ({
        ...prev,
        branchInventory: prev.branchInventory.map((inv) =>
          inv.id === inventoryId
            ? {
                ...inv,
                stockQuantity:
                  updates.stockQuantity !== undefined
                    ? Math.max(0, updates.stockQuantity)
                    : inv.stockQuantity,
                reorderThreshold:
                  updates.reorderThreshold !== undefined
                    ? Math.max(0, updates.reorderThreshold)
                    : inv.reorderThreshold,
                lastUpdated: "Just now",
              }
            : inv
        ),
      }));

      if (successMessage) {
        notify(successMessage);
      }
    },
    [notify]
  );

  const removeBranchInventory = useCallback(
    (inventoryId: string) => {
      const targetInv = workspace.branchInventory.find(
        (inv) => inv.id === inventoryId
      );
      if (!targetInv) return;

      const sp = workspace.shopProducts.find(
        (item) => item.id === targetInv.shopProductId
      );
      const cp = sp
        ? workspace.commonProducts.find((c) => c.id === sp.commonProductId)
        : undefined;

      commitWorkspace((prev) => {
        const nextInventory = prev.branchInventory.filter(
          (inv) => inv.id !== inventoryId
        );
        const remainingForShopProduct = nextInventory.some(
          (inv) => inv.shopProductId === targetInv.shopProductId
        );
        const nextShopProducts = remainingForShopProduct
          ? prev.shopProducts
          : prev.shopProducts.filter(
              (item) => item.id !== targetInv.shopProductId
            );

        return {
          ...prev,
          branchInventory: nextInventory,
          shopProducts: nextShopProducts,
          carts: pruneWorkspaceCarts(
            prev.carts,
            prev.locations,
            prev.shops,
            prev.branches,
            nextShopProducts,
            nextInventory
          ),
        };
      });

      if (cp) {
        notify(`Removed "${cp.name}" from branch inventory.`);
      }
    },
    [
      workspace.branchInventory,
      workspace.shopProducts,
      workspace.commonProducts,
      notify,
    ]
  );

  const addProductRequest = useCallback(
    (input: NewProductRequestInput): ActionResult => {
      const cleanName = input.name.trim();
      const cleanBrand = input.brand?.trim() || undefined;
      const cleanPack = input.packSize.trim();
      const cleanUnit = input.unit.trim() || "Unit";
      const reqKey = normalizeProductKey(
        cleanName,
        input.category,
        cleanPack,
        cleanUnit,
        cleanBrand
      );

      let result: ActionResult = { ok: false, message: "Unable to submit request." };

      commitWorkspace((prev) => {
        const existingCatalog = prev.commonProducts.find(
          (cp) =>
            cp.isApproved !== false &&
            normalizeProductKey(
              cp.name,
              cp.category,
              cp.packSize,
              cp.unit,
              cp.brand
            ) === reqKey
        );
        if (existingCatalog) {
          result = {
            ok: false,
            message: `"${existingCatalog.name}" already exists in the Common Product Catalogue.`,
          };
          return prev;
        }

        const existingPending = prev.productRequests.find(
          (r) =>
            r.status === "pending" &&
            normalizeProductKey(
              r.name,
              r.category,
              r.packSize,
              r.unit,
              r.brand
            ) === reqKey
        );
        if (existingPending) {
          result = {
            ok: false,
            message: `A pending request for "${cleanName}" (${cleanPack} / ${cleanUnit}) already exists.`,
          };
          return prev;
        }

        const req: ProductRequest = {
          id: generateId("req"),
          ...(currentUserId ? { ownerUserId: currentUserId } : {}),
          requestedByRole: input.requestedByRole,
          requestedById: input.requestedById,
          name: cleanName,
          brand: cleanBrand,
          category: input.category,
          packSize: cleanPack,
          unit: cleanUnit,
          notes: input.notes?.trim() || undefined,
          status: "pending",
          createdAt: new Date().toISOString(),
        };

        result = {
          ok: true,
          message: `Submitted product request for "${req.name}".`,
        };

        return {
          ...prev,
          productRequests: [req, ...prev.productRequests],
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [currentUserId, notify]
  );

  const approveProductRequest = useCallback(
    (
      requestId: string
    ): ActionResult & { commonProduct?: CommonProduct } => {
      let result: ActionResult & { commonProduct?: CommonProduct } = {
        ok: false,
        message: "Product request not found.",
      };

      commitWorkspace((prev) => {
        const req = prev.productRequests.find((r) => r.id === requestId);
        if (!req) return prev;

        if (req.status === "approved") {
          const existingCp = req.resolvedCommonProductId
            ? prev.commonProducts.find(
                (cp) => cp.id === req.resolvedCommonProductId
              )
            : undefined;
          result = {
            ok: true,
            commonProduct: existingCp,
            message: `"${req.name}" is already approved.`,
          };
          return prev;
        }

        const nowIso = new Date().toISOString();
        const reqKey = normalizeProductKey(
          req.name,
          req.category,
          req.packSize,
          req.unit,
          req.brand
        );

        let common = prev.commonProducts.find(
          (cp) =>
            normalizeProductKey(
              cp.name,
              cp.category,
              cp.packSize,
              cp.unit,
              cp.brand
            ) === reqKey
        );

        let nextCommonProducts = prev.commonProducts;
        if (!common) {
          common = {
            id: generateId("cp"),
            name: req.name,
            category: req.category,
            packSize: req.packSize,
            unit: req.unit,
            brand: req.brand,
            source: "request",
            isApproved: true,
            createdByShopId:
              req.requestedByRole === "shopkeeper"
                ? req.requestedById
                : undefined,
            createdAt: nowIso,
          };
          nextCommonProducts = [common, ...prev.commonProducts];
        } else if (common.isApproved === false) {
          const approvedId = common.id;
          nextCommonProducts = prev.commonProducts.map((cp) =>
            cp.id === approvedId ? { ...cp, isApproved: true } : cp
          );
          common = { ...common, isApproved: true };
        }

        const nextRequests = prev.productRequests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: "approved" as const,
                resolvedCommonProductId: common!.id,
                reviewedAt: nowIso,
              }
            : r
        );

        result = {
          ok: true,
          commonProduct: common,
          message: `Approved "${req.name}" and added to Common Product Catalogue.`,
        };

        return {
          ...prev,
          commonProducts: nextCommonProducts,
          productRequests: nextRequests,
          notifications: appendUniqueNotifications(prev.notifications, [
            {
              type: "product_request_approved",
              recipientType: req.requestedByRole,
              recipientId: req.requestedById,
              relatedRequestId: req.id,
              title: "Product Request Approved",
              message: `"${req.name}" (${req.packSize} / ${req.unit}) was approved and added to the Common Product Catalogue.`,
              createdAt: nowIso,
            },
          ]),
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [notify]
  );

  const rejectProductRequest = useCallback(
    (requestId: string): ActionResult => {
      let result: ActionResult = {
        ok: false,
        message: "Product request not found.",
      };

      commitWorkspace((prev) => {
        const req = prev.productRequests.find((r) => r.id === requestId);
        if (!req) return prev;
        if (req.status === "rejected") {
          result = { ok: true, message: `"${req.name}" is already rejected.` };
          return prev;
        }
        if (req.status === "approved") {
          result = {
            ok: false,
            message: "Approved requests cannot be rejected.",
          };
          return prev;
        }

        const nowIso = new Date().toISOString();
        result = {
          ok: true,
          message: `Rejected product request for "${req.name}".`,
        };

        return {
          ...prev,
          productRequests: prev.productRequests.map((r) =>
            r.id === requestId
              ? { ...r, status: "rejected" as const, reviewedAt: nowIso }
              : r
          ),
          notifications: appendUniqueNotifications(prev.notifications, [
            {
              type: "product_request_rejected",
              recipientType: req.requestedByRole,
              recipientId: req.requestedById,
              relatedRequestId: req.id,
              title: "Product Request Rejected",
              message: `Request for "${req.name}" (${req.packSize} / ${req.unit}) was marked rejected.`,
              createdAt: nowIso,
            },
          ]),
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [notify]
  );

  const loadCuratedCatalog = useCallback(() => {
    let addedCount = 0;
    commitWorkspace((prev) => {
      const existingKeys = new Set(
        prev.commonProducts.map((cp) =>
          normalizeProductKey(cp.name, cp.category, cp.packSize, cp.unit, cp.brand)
        )
      );
      const missing = CURATED_COMMON_PRODUCTS.filter(
        (cp) =>
          !existingKeys.has(
            normalizeProductKey(
              cp.name,
              cp.category,
              cp.packSize,
              cp.unit,
              cp.brand
            )
          )
      );
      addedCount = missing.length;
      if (addedCount === 0) return prev;
      return {
        ...prev,
        commonProducts: [...prev.commonProducts, ...missing],
      };
    });
    notify(
      addedCount > 0
        ? `Added ${addedCount} standard catalog ${
            addedCount === 1 ? "product" : "products"
          }.`
        : "Standard catalog products are already loaded."
    );
  }, [notify]);

  const addToCart = useCallback(
    (input: AddToCartInput): ActionResult => {
      let result: ActionResult = { ok: false, message: "Unable to add item." };
      const cleanQty = Number.isFinite(input.quantity)
        ? Math.floor(input.quantity)
        : 0;

      if (cleanQty < 1) {
        const message = "Quantity must be at least 1.";
        notify(message, "error");
        return { ok: false, message };
      }

      commitWorkspace((prev) => {
        const location = prev.locations.find((l) => l.id === input.locationId);
        if (!location) {
          result = { ok: false, message: "Selected business location was not found." };
          return prev;
        }
        if (!location.connectedShopIds.includes(input.shopId)) {
          result = {
            ok: false,
            message: "Connect this shop to the selected location before ordering.",
          };
          return prev;
        }

        const shop = prev.shops.find((s) => s.id === input.shopId);
        const branch = prev.branches.find(
          (b) => b.id === input.branchId && b.shopId === input.shopId
        );
        if (!shop || !branch) {
          result = { ok: false, message: "Shop branch is no longer available." };
          return prev;
        }

        const inv = prev.branchInventory.find(
          (i) =>
            i.id === input.inventoryId &&
            i.shopId === input.shopId &&
            i.branchId === input.branchId
        );
        const sp = inv
          ? prev.shopProducts.find(
              (p) => p.id === inv.shopProductId && p.shopId === input.shopId
            )
          : undefined;
        const cp = sp
          ? prev.commonProducts.find((c) => c.id === sp.commonProductId)
          : undefined;

        if (!inv || !sp || !cp) {
          result = { ok: false, message: "This product listing no longer exists." };
          return prev;
        }
        if (!sp.isActive) {
          result = {
            ok: false,
            message: `"${cp.name}" is currently hidden by ${shop.name}.`,
          };
          return prev;
        }
        if (inv.stockQuantity <= 0) {
          result = {
            ok: false,
            message: `"${cp.name}" is out of stock at ${branch.name}.`,
          };
          return prev;
        }

        const cartId = buildBranchCartId(
          input.locationId,
          input.shopId,
          input.branchId
        );
        const existingCart = prev.carts.find((c) => c.id === cartId);
        const existingItem = existingCart?.items.find(
          (item) => item.inventoryId === inv.id
        );
        const targetQty = (existingItem?.quantity ?? 0) + cleanQty;

        if (targetQty > inv.stockQuantity) {
          result = {
            ok: false,
            message: `Only ${inv.stockQuantity} ${cp.unit}(s) available at ${branch.name}.`,
          };
          return prev;
        }

        const nowIso = new Date().toISOString();
        let nextCarts: BranchCart[];

        if (existingCart) {
          const nextItems: CartItem[] = existingItem
            ? existingCart.items.map((item) =>
                item.id === existingItem.id
                  ? {
                      ...item,
                      shopProductId: sp.id,
                      commonProductId: cp.id,
                      quantity: targetQty,
                      unitPriceSnapshot: sp.wholesalePrice,
                      mrpSnapshot: sp.mrp,
                      updatedAt: nowIso,
                    }
                  : item
              )
            : [
                ...existingCart.items,
                {
                  id: generateId("ci"),
                  inventoryId: inv.id,
                  shopProductId: sp.id,
                  commonProductId: cp.id,
                  quantity: cleanQty,
                  unitPriceSnapshot: sp.wholesalePrice,
                  mrpSnapshot: sp.mrp,
                  addedAt: nowIso,
                  updatedAt: nowIso,
                },
              ];

          nextCarts = prev.carts.map((c) =>
            c.id === cartId ? { ...c, items: nextItems, updatedAt: nowIso } : c
          );
        } else {
          const newCart: BranchCart = {
            id: cartId,
            locationId: input.locationId,
            shopId: input.shopId,
            branchId: input.branchId,
            items: [
              {
                id: generateId("ci"),
                inventoryId: inv.id,
                shopProductId: sp.id,
                commonProductId: cp.id,
                quantity: cleanQty,
                unitPriceSnapshot: sp.wholesalePrice,
                mrpSnapshot: sp.mrp,
                addedAt: nowIso,
                updatedAt: nowIso,
              },
            ],
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          nextCarts = [newCart, ...prev.carts];
        }

        result = {
          ok: true,
          message: `Added ${cleanQty} × "${cp.name}" to ${shop.name} (${branch.branchCode}) cart.`,
        };
        return {
          ...prev,
          carts: nextCarts,
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [notify]
  );

  const updateCartItemQuantity = useCallback(
    (cartId: string, cartItemId: string, quantity: number): ActionResult => {
      let result: ActionResult = { ok: false, message: "Cart item not found." };
      const cleanQty = Number.isFinite(quantity) ? Math.floor(quantity) : 0;

      commitWorkspace((prev) => {
        const cart = prev.carts.find((c) => c.id === cartId);
        const item = cart?.items.find((i) => i.id === cartItemId);
        if (!cart || !item) {
          result = { ok: false, message: "Cart item was not found." };
          return prev;
        }

        if (cleanQty <= 0) {
          const remainingItems = cart.items.filter((i) => i.id !== cartItemId);
          const nowIso = new Date().toISOString();
          result = { ok: true, message: "Removed item from branch cart." };
          return {
            ...prev,
            carts:
              remainingItems.length === 0
                ? prev.carts.filter((c) => c.id !== cartId)
                : prev.carts.map((c) =>
                    c.id === cartId
                      ? { ...c, items: remainingItems, updatedAt: nowIso }
                      : c
                  ),
          };
        }

        const inv = prev.branchInventory.find(
          (i) =>
            i.id === item.inventoryId &&
            i.shopId === cart.shopId &&
            i.branchId === cart.branchId
        );
        const sp = inv
          ? prev.shopProducts.find(
              (p) => p.id === inv.shopProductId && p.shopId === cart.shopId
            )
          : undefined;
        const cp = sp
          ? prev.commonProducts.find((c) => c.id === sp.commonProductId)
          : undefined;

        if (!inv || !sp || !cp) {
          result = { ok: false, message: "Product listing is no longer available." };
          return prev;
        }
        if (!sp.isActive) {
          result = {
            ok: false,
            message: `"${cp.name}" is currently hidden by the shopkeeper.`,
          };
          return prev;
        }
        if (cleanQty > inv.stockQuantity) {
          result = {
            ok: false,
            message: `Only ${inv.stockQuantity} ${cp.unit}(s) available in stock.`,
          };
          return prev;
        }

        const nowIso = new Date().toISOString();
        result = { ok: true };
        return {
          ...prev,
          carts: prev.carts.map((c) =>
            c.id === cartId
              ? {
                  ...c,
                  items: c.items.map((i) =>
                    i.id === cartItemId
                      ? { ...i, quantity: cleanQty, updatedAt: nowIso }
                      : i
                  ),
                  updatedAt: nowIso,
                }
              : c
          ),
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [notify]
  );

  const removeCartItem = useCallback(
    (cartId: string, cartItemId: string) => {
      commitWorkspace((prev) => {
        const cart = prev.carts.find((c) => c.id === cartId);
        if (!cart) return prev;
        const remainingItems = cart.items.filter((i) => i.id !== cartItemId);
        const nowIso = new Date().toISOString();
        return {
          ...prev,
          carts:
            remainingItems.length === 0
              ? prev.carts.filter((c) => c.id !== cartId)
              : prev.carts.map((c) =>
                  c.id === cartId
                    ? { ...c, items: remainingItems, updatedAt: nowIso }
                    : c
                ),
        };
      });
      notify("Removed item from cart.");
    },
    [notify]
  );

  const clearBranchCart = useCallback(
    (cartId: string) => {
      commitWorkspace((prev) => ({
        ...prev,
        carts: prev.carts.filter((c) => c.id !== cartId),
      }));
      notify("Cleared branch cart.");
    },
    [notify]
  );

  const syncCartPrices = useCallback(
    (cartId: string) => {
      let synced = false;
      commitWorkspace((prev) => {
        const cart = prev.carts.find((c) => c.id === cartId);
        if (!cart) return prev;

        const invMap = new Map(prev.branchInventory.map((i) => [i.id, i]));
        const spMap = new Map(prev.shopProducts.map((sp) => [sp.id, sp]));
        const nowIso = new Date().toISOString();

        const nextItems = cart.items.map((item) => {
          const inv = invMap.get(item.inventoryId);
          const sp = inv
            ? spMap.get(inv.shopProductId)
            : spMap.get(item.shopProductId);
          if (!sp) return item;
          synced = true;
          return {
            ...item,
            shopProductId: sp.id,
            commonProductId: sp.commonProductId,
            unitPriceSnapshot: sp.wholesalePrice,
            mrpSnapshot: sp.mrp,
            updatedAt: nowIso,
          };
        });

        if (!synced) return prev;
        return {
          ...prev,
          carts: prev.carts.map((c) =>
            c.id === cartId ? { ...c, items: nextItems, updatedAt: nowIso } : c
          ),
        };
      });
      if (synced) {
        notify("Updated cart items to current shop prices.");
      }
    },
    [notify]
  );

  const placeOrder = useCallback(
    (cartId: string, notes?: string): ActionResult & { order?: Order } => {
      let result: ActionResult & { order?: Order } = {
        ok: false,
        message: "Unable to place order.",
      };

      commitWorkspace((prev) => {
        const cart = prev.carts.find((c) => c.id === cartId);
        if (!cart || cart.items.length === 0) {
          result = { ok: false, message: "Cart is empty or no longer exists." };
          return prev;
        }

        const location = prev.locations.find((l) => l.id === cart.locationId);
        if (!location) {
          result = {
            ok: false,
            message: "Business location for this cart no longer exists.",
          };
          return prev;
        }
        if (!location.connectedShopIds.includes(cart.shopId)) {
          result = {
            ok: false,
            message: "This shop is no longer connected to the selected location.",
          };
          return prev;
        }

        const shop = prev.shops.find((s) => s.id === cart.shopId);
        const branch = prev.branches.find(
          (b) => b.id === cart.branchId && b.shopId === cart.shopId
        );
        if (!shop || !branch) {
          result = {
            ok: false,
            message: "The shop or pickup branch for this cart no longer exists.",
          };
          return prev;
        }

        const invMap = new Map(prev.branchInventory.map((i) => [i.id, i]));
        const spMap = new Map(prev.shopProducts.map((sp) => [sp.id, sp]));
        const cpMap = new Map(prev.commonProducts.map((cp) => [cp.id, cp]));

        const requestedByInv = new Map<string, number>();
        const orderItems: OrderItem[] = [];

        for (const cartItem of cart.items) {
          const inv = invMap.get(cartItem.inventoryId);
          if (
            !inv ||
            inv.shopId !== cart.shopId ||
            inv.branchId !== cart.branchId
          ) {
            result = {
              ok: false,
              message: "One or more products are no longer stocked at this branch.",
            };
            return prev;
          }

          const sp = spMap.get(inv.shopProductId);
          const cp = sp ? cpMap.get(sp.commonProductId) : undefined;
          if (!sp || sp.shopId !== cart.shopId || !cp) {
            result = {
              ok: false,
              message: "One or more shop products could not be found.",
            };
            return prev;
          }

          if (!sp.isActive) {
            result = {
              ok: false,
              message: `"${cp.name}" is currently hidden from catalogue by ${shop.name}.`,
            };
            return prev;
          }

          const cleanQty = Math.floor(cartItem.quantity);
          if (cleanQty <= 0) {
            result = {
              ok: false,
              message: `Invalid quantity for "${cp.name}".`,
            };
            return prev;
          }

          const totalRequestedForInv =
            (requestedByInv.get(inv.id) ?? 0) + cleanQty;
          if (totalRequestedForInv > inv.stockQuantity) {
            result = {
              ok: false,
              message: `Insufficient stock for "${cp.name}" at ${branch.name} (available: ${inv.stockQuantity}).`,
            };
            return prev;
          }
          requestedByInv.set(inv.id, totalRequestedForInv);

          if (sp.wholesalePrice !== cartItem.unitPriceSnapshot) {
            result = {
              ok: false,
              message: `Wholesale price for "${cp.name}" changed from ₹${cartItem.unitPriceSnapshot} to ₹${sp.wholesalePrice}. Review and accept updated prices in your cart before ordering.`,
            };
            return prev;
          }

          const lineTotal = sp.wholesalePrice * cleanQty;
          const lineMrpTotal = Math.max(sp.mrp, sp.wholesalePrice) * cleanQty;
          orderItems.push({
            id: generateId("oi"),
            inventoryId: inv.id,
            shopProductId: sp.id,
            commonProductId: cp.id,
            sku: sp.sku,
            productName: cp.name,
            brand: cp.brand,
            category: cp.category,
            packSize: cp.packSize,
            unit: cp.unit,
            quantity: cleanQty,
            unitWholesalePrice: sp.wholesalePrice,
            unitMrp: sp.mrp,
            lineTotal,
            lineMrpTotal,
          });
        }

        const nowIso = new Date().toISOString();
        const subtotal = orderItems.reduce((sum, i) => sum + i.lineTotal, 0);
        const mrpTotal = orderItems.reduce((sum, i) => sum + i.lineMrpTotal, 0);
        const totalUnits = orderItems.reduce((sum, i) => sum + i.quantity, 0);

        const newOrder: Order = {
          id: generateId("ord"),
          orderNumber: generateOrderNumber(),
          pickupCode: generatePickupCode(),
          locationId: location.id,
          locationName: location.name,
          locationArea: location.area,
          locationAddress: location.address,
          shopId: shop.id,
          shopName: shop.name,
          branchId: branch.id,
          branchName: branch.name,
          branchCode: branch.branchCode,
          branchAddress: branch.address,
          branchPhone: branch.phone,
          items: orderItems,
          itemCount: orderItems.length,
          totalUnits,
          subtotal,
          mrpTotal,
          totalSavings: Math.max(0, mrpTotal - subtotal),
          status: "pending_confirmation",
          stockDeducted: true,
          stockRestored: false,
          notes: notes?.trim() || cart.notes,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        // Deduct branch inventory atomically and remove the placed cart
        const nextInventory = prev.branchInventory.map((inv) => {
          const deduction = requestedByInv.get(inv.id);
          if (!deduction) return inv;
          return {
            ...inv,
            stockQuantity: Math.max(0, inv.stockQuantity - deduction),
            lastUpdated: "Just now",
          };
        });

        result = {
          ok: true,
          order: newOrder,
          message: `Placed pickup order ${newOrder.orderNumber} with ${shop.name} (${branch.branchCode}).`,
        };

        return {
          ...prev,
          branchInventory: nextInventory,
          carts: prev.carts.filter((c) => c.id !== cartId),
          orders: [newOrder, ...prev.orders],
          notifications: appendUniqueNotifications(prev.notifications, [
            {
              type: "order_placed",
              recipientType: "shopkeeper",
              recipientId: newOrder.shopId,
              relatedOrderId: newOrder.id,
              title: "New Pickup Order Received",
              message: `${newOrder.orderNumber} from ${newOrder.locationName} for ${newOrder.branchName} (${newOrder.branchCode}) · ${newOrder.totalUnits} units · ₹${newOrder.subtotal.toLocaleString("en-IN")}.`,
              createdAt: nowIso,
            },
          ]),
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [notify]
  );

  const cancelOrder = useCallback(
    (orderId: string): ActionResult => {
      let result: ActionResult = { ok: false, message: "Order not found." };

      commitWorkspace((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order) {
          result = { ok: false, message: "Order was not found." };
          return prev;
        }
        if (order.status === "completed") {
          result = {
            ok: false,
            message: "Completed pickup orders cannot be cancelled.",
          };
          return prev;
        }
        if (order.status === "cancelled") {
          result = { ok: false, message: "Order is already cancelled." };
          return prev;
        }

        const nowIso = new Date().toISOString();
        const shouldRestoreStock =
          order.stockDeducted && !order.stockRestored;

        const restoreByInv = new Map<string, number>();
        if (shouldRestoreStock) {
          for (const item of order.items) {
            restoreByInv.set(
              item.inventoryId,
              (restoreByInv.get(item.inventoryId) ?? 0) + item.quantity
            );
          }
        }

        const nextInventory =
          shouldRestoreStock && restoreByInv.size > 0
            ? prev.branchInventory.map((inv) => {
                const restoreQty = restoreByInv.get(inv.id);
                if (!restoreQty) return inv;
                return {
                  ...inv,
                  stockQuantity: inv.stockQuantity + restoreQty,
                  lastUpdated: "Just now",
                };
              })
            : prev.branchInventory;

        const nextOrders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "cancelled" as const,
                stockRestored: shouldRestoreStock ? true : o.stockRestored,
                cancelledAt: nowIso,
                updatedAt: nowIso,
              }
            : o
        );

        result = {
          ok: true,
          message: shouldRestoreStock
            ? `Cancelled order ${order.orderNumber} and restored branch stock.`
            : `Cancelled order ${order.orderNumber}.`,
        };

        return {
          ...prev,
          branchInventory: nextInventory,
          orders: nextOrders,
          notifications: appendUniqueNotifications(prev.notifications, [
            {
              type: "order_cancelled",
              recipientType: "buyer",
              recipientId: order.locationId,
              relatedOrderId: order.id,
              title: "Order Cancelled",
              message: `Your order ${order.orderNumber} with ${order.shopName} (${order.branchName} · ${order.branchCode}) has been cancelled.`,
              createdAt: nowIso,
            },
            {
              type: "order_cancelled",
              recipientType: "shopkeeper",
              recipientId: order.shopId,
              relatedOrderId: order.id,
              title: "Order Cancelled",
              message: `Order ${order.orderNumber} from ${order.locationName} (${order.branchName} · ${order.branchCode}) was cancelled${
                shouldRestoreStock ? " and branch stock was restored." : "."
              }`,
              createdAt: nowIso,
            },
          ]),
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [notify]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, nextStatus: OrderStatus): ActionResult => {
      if (nextStatus === "cancelled") {
        return cancelOrder(orderId);
      }

      const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
        pending_confirmation: [
          "confirmed",
          "packing",
          "ready_for_pickup",
          "completed",
        ],
        confirmed: ["packing", "ready_for_pickup", "completed"],
        packing: ["ready_for_pickup", "completed"],
        ready_for_pickup: ["completed"],
        completed: [],
        cancelled: [],
      };

      let result: ActionResult = { ok: false, message: "Order not found." };

      commitWorkspace((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order) {
          result = { ok: false, message: "Order was not found." };
          return prev;
        }
        if (order.status === nextStatus) {
          result = { ok: true };
          return prev;
        }
        const allowed = VALID_TRANSITIONS[order.status] ?? [];
        if (!allowed.includes(nextStatus)) {
          result = {
            ok: false,
            message: `Cannot change order ${order.orderNumber} from ${order.status} to ${nextStatus}.`,
          };
          return prev;
        }

        const nowIso = new Date().toISOString();
        const nextOrders = prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            status: nextStatus,
            updatedAt: nowIso,
            confirmedAt:
              nextStatus === "confirmed" && !o.confirmedAt
                ? nowIso
                : o.confirmedAt,
            readyAt:
              nextStatus === "ready_for_pickup" && !o.readyAt
                ? nowIso
                : o.readyAt,
            completedAt:
              nextStatus === "completed" && !o.completedAt
                ? nowIso
                : o.completedAt,
          };
        });

        let statusNotificationType: NotificationType | null = null;
        let statusNotificationTitle = "";
        let statusNotificationMessage = "";

        if (nextStatus === "confirmed") {
          statusNotificationType = "order_confirmed";
          statusNotificationTitle = "Order Confirmed";
          statusNotificationMessage = `${order.shopName} (${order.branchName} · ${order.branchCode}) confirmed order ${order.orderNumber}.`;
        } else if (nextStatus === "ready_for_pickup") {
          statusNotificationType = "order_ready";
          statusNotificationTitle = "Order Ready for Pickup";
          statusNotificationMessage = `Order ${order.orderNumber} is ready at ${order.shopName} (${order.branchName} · ${order.branchCode}). Pickup code: ${order.pickupCode}.`;
        } else if (nextStatus === "completed") {
          statusNotificationType = "order_completed";
          statusNotificationTitle = "Order Completed";
          statusNotificationMessage = `Pickup order ${order.orderNumber} from ${order.shopName} (${order.branchName} · ${order.branchCode}) has been completed.`;
        }

        result = {
          ok: true,
          message: `Updated order ${order.orderNumber} status to ${nextStatus.replace(
            /_/g,
            " "
          )}.`,
        };
        return {
          ...prev,
          orders: nextOrders,
          notifications: statusNotificationType
            ? appendUniqueNotifications(prev.notifications, [
                {
                  type: statusNotificationType,
                  recipientType: "buyer",
                  recipientId: order.locationId,
                  relatedOrderId: order.id,
                  title: statusNotificationTitle,
                  message: statusNotificationMessage,
                  createdAt: nowIso,
                },
              ])
            : prev.notifications,
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [cancelOrder, notify]
  );

  const requestOrderMonthlyLedger = useCallback(
    (
      orderId: string,
      amount?: number,
      note?: string
    ): ActionResult & { entry?: MonthlyLedgerEntry } => {
      let result: ActionResult & { entry?: MonthlyLedgerEntry } = {
        ok: false,
        message: "Order not found.",
      };

      commitWorkspace((prev) => {
        const order = prev.orders.find((o) => o.id === orderId);
        if (!order) {
          result = { ok: false, message: "Completed order was not found." };
          return prev;
        }
        if (order.status !== "completed") {
          result = {
            ok: false,
            message:
              "Only completed orders can be added to the shopkeeper's monthly ledger.",
          };
          return prev;
        }

        const existingActiveEntry = prev.monthlyLedgerEntries.find(
          (entry) =>
            entry.orderId === orderId && entry.status !== "rejected"
        );
        if (existingActiveEntry) {
          result = {
            ok: false,
            message:
              existingActiveEntry.status === "pending"
                ? "A monthly ledger request for this order is already pending shopkeeper acceptance."
                : "This order has already been added to the shopkeeper's monthly ledger.",
          };
          return prev;
        }

        const rawAmount =
          typeof amount === "number" ? amount : Number(order.subtotal);
        if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
          result = {
            ok: false,
            message: "Enter a valid monthly ledger amount greater than ₹0.",
          };
          return prev;
        }
        const cleanAmount = Math.round(rawAmount * 100) / 100;
        if (cleanAmount > order.subtotal) {
          result = {
            ok: false,
            message: `Monthly ledger amount cannot exceed order total (₹${order.subtotal.toLocaleString(
              "en-IN"
            )}).`,
          };
          return prev;
        }

        const nowIso = new Date().toISOString();
        const billingMonth = (order.completedAt ?? nowIso).slice(0, 7);
        const cleanNote = note?.trim() ? note.trim() : undefined;

        const entry: MonthlyLedgerEntry = {
          id: generateId("ledger"),
          orderId: order.id,
          orderNumber: order.orderNumber,
          locationId: order.locationId,
          locationName: order.locationName,
          locationArea: order.locationArea,
          shopId: order.shopId,
          shopName: order.shopName,
          branchId: order.branchId,
          branchName: order.branchName,
          branchCode: order.branchCode,
          amount: cleanAmount,
          billingMonth,
          status: "pending",
          note: cleanNote,
          requestedAt: nowIso,
        };

        result = {
          ok: true,
          entry,
          message: `Sent ₹${cleanAmount.toLocaleString(
            "en-IN"
          )} monthly ledger request to ${order.shopName}.`,
        };

        return {
          ...prev,
          monthlyLedgerEntries: [entry, ...prev.monthlyLedgerEntries],
          notifications: appendUniqueNotifications(prev.notifications, [
            {
              type: "ledger_requested",
              recipientType: "shopkeeper",
              recipientId: order.shopId,
              relatedOrderId: order.id,
              relatedLedgerEntryId: entry.id,
              title: "Monthly Ledger Request",
              message: `${order.locationName} (${order.locationArea}) requested ₹${cleanAmount.toLocaleString(
                "en-IN"
              )} from completed order ${order.orderNumber} (${billingMonth}) for your monthly ledger.`,
              createdAt: nowIso,
            },
          ]),
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [notify]
  );

  const respondToMonthlyLedgerEntry = useCallback(
    (entryId: string, decision: "accepted" | "rejected"): ActionResult => {
      let result: ActionResult = {
        ok: false,
        message: "Monthly ledger request not found.",
      };

      commitWorkspace((prev) => {
        const entry = prev.monthlyLedgerEntries.find((e) => e.id === entryId);
        if (!entry) {
          result = {
            ok: false,
            message: "Monthly ledger request was not found.",
          };
          return prev;
        }
        if (entry.status !== "pending") {
          result = {
            ok: false,
            message: `Monthly ledger request is already ${entry.status}.`,
          };
          return prev;
        }

        const nowIso = new Date().toISOString();
        const nextEntries = prev.monthlyLedgerEntries.map((e) =>
          e.id === entryId
            ? {
                ...e,
                status: decision,
                respondedAt: nowIso,
              }
            : e
        );

        const isAccepted = decision === "accepted";
        result = {
          ok: true,
          message: isAccepted
            ? `Accepted ₹${entry.amount.toLocaleString(
                "en-IN"
              )} from ${entry.locationName} into Monthly Ledger (${entry.billingMonth}).`
            : `Declined monthly ledger request for order ${entry.orderNumber}.`,
        };

        return {
          ...prev,
          monthlyLedgerEntries: nextEntries,
          notifications: appendUniqueNotifications(prev.notifications, [
            {
              type: isAccepted ? "ledger_accepted" : "ledger_rejected",
              recipientType: "buyer",
              recipientId: entry.locationId,
              relatedOrderId: entry.orderId,
              relatedLedgerEntryId: entry.id,
              title: isAccepted
                ? "Monthly Ledger Accepted"
                : "Monthly Ledger Declined",
              message: isAccepted
                ? `${entry.shopName} accepted ₹${entry.amount.toLocaleString(
                    "en-IN"
                  )} for order ${entry.orderNumber} into the ${entry.billingMonth} monthly ledger.`
                : `${entry.shopName} declined adding ₹${entry.amount.toLocaleString(
                    "en-IN"
                  )} from order ${entry.orderNumber} to the monthly ledger.`,
              createdAt: nowIso,
            },
          ]),
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [notify]
  );

  const markMonthlyLedgerSettled = useCallback(
    (entryId: string): ActionResult => {
      let result: ActionResult = {
        ok: false,
        message: "Monthly ledger entry not found.",
      };

      commitWorkspace((prev) => {
        const entry = prev.monthlyLedgerEntries.find((e) => e.id === entryId);
        if (!entry) {
          result = { ok: false, message: "Monthly ledger entry not found." };
          return prev;
        }
        if (entry.status === "settled") {
          result = {
            ok: false,
            message: "Monthly ledger entry is already settled.",
          };
          return prev;
        }
        if (entry.status !== "accepted") {
          result = {
            ok: false,
            message: "Only accepted monthly ledger entries can be marked settled.",
          };
          return prev;
        }

        const nowIso = new Date().toISOString();
        const nextEntries = prev.monthlyLedgerEntries.map((e) =>
          e.id === entryId
            ? {
                ...e,
                status: "settled" as const,
                settledAt: nowIso,
              }
            : e
        );

        result = {
          ok: true,
          message: `Marked ₹${entry.amount.toLocaleString(
            "en-IN"
          )} for ${entry.orderNumber} as settled.`,
        };

        return {
          ...prev,
          monthlyLedgerEntries: nextEntries,
          notifications: appendUniqueNotifications(prev.notifications, [
            {
              type: "ledger_settled",
              recipientType: "buyer",
              recipientId: entry.locationId,
              relatedOrderId: entry.orderId,
              relatedLedgerEntryId: entry.id,
              title: "Monthly Ledger Settled",
              message: `${entry.shopName} marked ₹${entry.amount.toLocaleString(
                "en-IN"
              )} from order ${entry.orderNumber} (${entry.billingMonth}) as settled.`,
              createdAt: nowIso,
            },
          ]),
        };
      });

      if (result.message) {
        notify(result.message, result.ok ? "success" : "error");
      }
      return result;
    },
    [notify]
  );

  const markNotificationRead = useCallback((notificationId: string) => {
    commitWorkspace((prev) => {
      const target = prev.notifications.find((n) => n.id === notificationId);
      if (!target || target.isRead) return prev;
      return {
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === notificationId ? { ...n, isRead: true } : n
        ),
      };
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    let markedCount = 0;
    commitWorkspace((prev) => {
      const recipientType: NotificationRecipientType = prev.activeRole;
      const recipientId =
        recipientType === "buyer"
          ? resolvedActiveLocationId
          : resolvedActiveShopId;

      if (!recipientId) return prev;

      const nextNotifications = prev.notifications.map((n) => {
        if (
          !n.isRead &&
          n.recipientType === recipientType &&
          n.recipientId === recipientId
        ) {
          markedCount += 1;
          return { ...n, isRead: true };
        }
        return n;
      });

      return markedCount > 0
        ? { ...prev, notifications: nextNotifications }
        : prev;
    });
  }, [resolvedActiveLocationId, resolvedActiveShopId]);

  const resetWorkspace = useCallback(() => {
    commitWorkspace(() => DEFAULT_WORKSPACE);
    setSelectedCatalogueShopId("all");
    setFocusedOrderId(null);
    setFocusedLedgerEntryId(null);
    setFocusedRequestId(null);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
        for (const legacyKey of LEGACY_STORAGE_KEYS) {
          window.localStorage.removeItem(legacyKey);
        }
      } catch {
        // Ignore
      }
    }
    notify("Removed all registered shops, businesses, and local orders.");
  }, [notify]);

  return (
    <NammaShopContext.Provider
      value={{
        activeRole: workspace.activeRole,
        setActiveRole,
        locations: scopedLocations,
        selectedLocationId: resolvedActiveLocationId,
        setSelectedLocationId,
        addLocation,
        updateLocation,
        deleteLocation,
        toggleShopConnection,
        connectShopToLocation,
        connectNewShopForBuyer,
        shops: scopedShops,
        platformShops,
        activeShopId: resolvedActiveShopId,
        setActiveShopId,
        registerShop,
        updateShop,
        deleteShop,
        selectedCatalogueShopId,
        setSelectedCatalogueShopId,
        branches: scopedBranches,
        platformBranches,
        shopkeeperBranches,
        discoverableBranches,
        selectedBranchId: resolvedSelectedBranchId,
        setSelectedBranchId,
        addBranch,
        updateBranch,
        deleteBranch,
        commonProducts: workspace.commonProducts,
        shopProducts: scopedShopProducts,
        platformShopProducts,
        branchInventory: scopedBranchInventory,
        productRequests: scopedProductRequests,
        carts: scopedCarts,
        orders: scopedOrders,
        monthlyLedgerEntries: scopedMonthlyLedgerEntries,
        notifications: scopedNotifications,
        activeNotifications,
        unreadNotificationCount,
        resolvedInventory,
        resolvedCarts,
        focusedOrderId,
        setFocusedOrderId,
        focusedLedgerEntryId,
        setFocusedLedgerEntryId,
        focusedRequestId,
        setFocusedRequestId,
        addShopProduct,
        assignShopProductToBranch,
        updateShopProduct,
        deleteShopProduct,
        updateBranchInventory,
        removeBranchInventory,
        addProductRequest,
        approveProductRequest,
        rejectProductRequest,
        loadCuratedCatalog,
        addToCart,
        updateCartItemQuantity,
        removeCartItem,
        clearBranchCart,
        syncCartPrices,
        placeOrder,
        updateOrderStatus,
        cancelOrder,
        requestOrderMonthlyLedger,
        respondToMonthlyLedgerEntry,
        markMonthlyLedgerSettled,
        markNotificationRead,
        markAllNotificationsRead,
        notification,
        notify,
        dismissNotification,
        resetWorkspace,
      }}
    >
      {children}
    </NammaShopContext.Provider>
  );
}

export function useNammaShop() {
  const ctx = useContext(NammaShopContext);
  if (!ctx) {
    throw new Error("useNammaShop must be used within a NammaShopProvider");
  }
  return ctx;
}
