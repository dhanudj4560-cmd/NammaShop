export type UserRole = "buyer" | "shopkeeper";

export type BusinessType =
  | "Local / Household"
  | "PG / Hostel"
  | "Hotel / Restaurant"
  | "Retail / Office"
  | "Other Business";

export interface BusinessLocation {
  id: string;
  ownerUserId?: string;
  name: string;
  businessType: BusinessType;
  address: string;
  area: string;
  city: string;
  pinCode: string;
  contactName: string;
  phone: string;
  dailyMealsServed?: number;
  connectedShopIds: string[];
  latitude?: number;
  longitude?: number;
  isPrimary?: boolean;
}

export interface Shop {
  id: string;
  ownerUserId?: string;
  name: string;
  ownerName: string;
  tagline: string;
  area: string;
  phone: string;
  gstNumber: string;
  pickupHours: string;
  deliveryRadiusKm: number;
  specialties: string[];
}

export interface ShopBranch {
  id: string;
  shopId: string;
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
  isPrimary?: boolean;
}

/**
 * Public-safe buyer discovery projection of a registered shop branch.
 * Intentionally excludes private shopkeeper fields (ownerName, gstNumber, managerName).
 */
export interface DiscoverableShopBranch {
  shopId: string;
  shopName: string;
  tagline: string;
  pickupHours: string;
  deliveryRadiusKm: number;
  specialties: string[];
  branchId: string;
  branchName: string;
  branchCode: string;
  area: string;
  city?: string;
  pinCode?: string;
  address: string;
  phone: string;
  operatingHours: string;
  isPrimary?: boolean;
  latitude?: number;
  longitude?: number;
  hasCoordinates: boolean;
  activeProductCount: number;
}

export type ProductCategory =
  | "Grains & Rice"
  | "Pulses & Dals"
  | "Cooking Oils & Ghee"
  | "Flours & Sooji"
  | "Spices & Masala"
  | "Dairy & Beverages";

export type StockStatus = "In Stock" | "Low Stock" | "Out of Stock";

export interface CommonProduct {
  id: string;
  name: string;
  category: ProductCategory;
  packSize: string;
  unit: string;
  brand?: string;
  source?: "curated" | "shop" | "request";
  isApproved?: boolean;
  createdByShopId?: string;
  createdAt: string;
}

export interface ShopProduct {
  id: string;
  shopId: string;
  commonProductId: string;
  sku: string;
  wholesalePrice: number;
  mrp: number;
  isActive: boolean;
  updatedAt: string;
}

export interface BranchInventory {
  id: string;
  shopId: string;
  branchId: string;
  shopProductId: string;
  stockQuantity: number;
  reorderThreshold: number;
  lastUpdated: string;
}

export type ProductRequestStatus = "pending" | "approved" | "rejected";

export interface ProductRequest {
  id: string;
  ownerUserId?: string;
  requestedByRole: UserRole;
  requestedById: string;
  name: string;
  brand?: string;
  category: ProductCategory;
  packSize: string;
  unit: string;
  notes?: string;
  status: ProductRequestStatus;
  resolvedCommonProductId?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface CartItem {
  id: string;
  inventoryId: string;
  shopProductId: string;
  commonProductId: string;
  quantity: number;
  unitPriceSnapshot: number;
  mrpSnapshot: number;
  addedAt: string;
  updatedAt: string;
}

export interface BranchCart {
  id: string;
  locationId: string;
  shopId: string;
  branchId: string;
  items: CartItem[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type CartItemIssue =
  | "shop_disconnected"
  | "branch_missing"
  | "listing_missing"
  | "inactive_product"
  | "out_of_stock"
  | "insufficient_stock"
  | "price_changed";

export interface ResolvedCartItem {
  cartItemId: string;
  inventoryId: string;
  shopProductId: string;
  commonProductId: string;
  sku: string;
  name: string;
  brand?: string;
  category: ProductCategory;
  packSize: string;
  unit: string;
  quantity: number;
  unitPriceSnapshot: number;
  mrpSnapshot: number;
  currentWholesalePrice: number;
  currentMrp: number;
  availableStock: number;
  isActive: boolean;
  lineSubtotal: number;
  lineMrpTotal: number;
  lineSavings: number;
  hasPriceChanged: boolean;
  hasStockIssue: boolean;
  issues: CartItemIssue[];
  isOrderable: boolean;
  addedAt: string;
  updatedAt: string;
}

export interface ResolvedBranchCart {
  id: string;
  locationId: string;
  locationName: string;
  locationArea: string;
  shopId: string;
  shopName: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  branchArea: string;
  branchAddress: string;
  isShopConnected: boolean;
  items: ResolvedCartItem[];
  itemCount: number;
  totalUnits: number;
  subtotal: number;
  mrpTotal: number;
  totalSavings: number;
  hasPriceChanges: boolean;
  hasStockIssues: boolean;
  hasUnavailableItems: boolean;
  canPlaceOrder: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | "pending_confirmation"
  | "confirmed"
  | "packing"
  | "ready_for_pickup"
  | "completed"
  | "cancelled";

export interface OrderItem {
  id: string;
  inventoryId: string;
  shopProductId: string;
  commonProductId: string;
  sku: string;
  productName: string;
  brand?: string;
  category: ProductCategory;
  packSize: string;
  unit: string;
  quantity: number;
  unitWholesalePrice: number;
  unitMrp: number;
  lineTotal: number;
  lineMrpTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  pickupCode: string;
  locationId: string;
  locationName: string;
  locationArea: string;
  locationAddress: string;
  shopId: string;
  shopName: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  branchAddress: string;
  branchPhone: string;
  items: OrderItem[];
  itemCount: number;
  totalUnits: number;
  subtotal: number;
  mrpTotal: number;
  totalSavings: number;
  status: OrderStatus;
  stockDeducted: boolean;
  stockRestored: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string;
  readyAt?: string;
  completedAt?: string;
  cancelledAt?: string;
}

export function buildBranchCartId(
  locationId: string,
  shopId: string,
  branchId: string
): string {
  return `${locationId}::${shopId}::${branchId}`;
}

export interface ResolvedInventoryItem {
  inventoryId: string;
  shopProductId: string;
  commonProductId: string;
  shopId: string;
  branchId: string;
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
  isActive: boolean;
  lastUpdated: string;
}

export function getStockStatus(
  stockQuantity: number,
  reorderThreshold: number
): StockStatus {
  if (stockQuantity <= 0) return "Out of Stock";
  if (stockQuantity <= reorderThreshold) return "Low Stock";
  return "In Stock";
}

export type NotificationRecipientType = "buyer" | "shopkeeper" | "admin";

export type MonthlyLedgerStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "settled";

export interface MonthlyLedgerEntry {
  id: string;
  orderId: string;
  orderNumber: string;
  locationId: string;
  locationName: string;
  locationArea: string;
  shopId: string;
  shopName: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  amount: number;
  billingMonth: string; // YYYY-MM
  status: MonthlyLedgerStatus;
  note?: string;
  requestedAt: string;
  respondedAt?: string;
  settledAt?: string;
}

export type NotificationType =
  | "order_placed"
  | "order_confirmed"
  | "order_ready"
  | "order_completed"
  | "order_cancelled"
  | "ledger_requested"
  | "ledger_accepted"
  | "ledger_rejected"
  | "ledger_settled"
  | "product_request_approved"
  | "product_request_rejected";

export interface AppNotification {
  id: string;
  eventKey: string;
  recipientType: NotificationRecipientType;
  recipientId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedOrderId?: string;
  relatedLedgerEntryId?: string;
  relatedRequestId?: string;
  isRead: boolean;
  createdAt: string;
}

export function buildNotificationEventKey(
  type: NotificationType,
  recipientType: NotificationRecipientType,
  recipientId: string,
  relatedId: string
): string {
  return `${type}::${recipientType}::${recipientId}::${relatedId}`;
}
