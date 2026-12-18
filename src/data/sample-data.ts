import {
  AppNotification,
  BranchCart,
  BranchInventory,
  BusinessLocation,
  BusinessType,
  CommonProduct,
  MonthlyLedgerEntry,
  Order,
  ProductCategory,
  ProductRequest,
  Shop,
  ShopBranch,
  ShopProduct,
} from "@/types/nammashop";

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  "Grains & Rice",
  "Pulses & Dals",
  "Cooking Oils & Ghee",
  "Flours & Sooji",
  "Spices & Masala",
  "Dairy & Beverages",
];

export const BUSINESS_TYPES: BusinessType[] = [
  "Local / Household",
  "PG / Hostel",
  "Hotel / Restaurant",
  "Retail / Office",
  "Other Business",
];

export const INITIAL_BUYER_LOCATIONS: BusinessLocation[] = [];

export const INITIAL_SHOPS: Shop[] = [];

export const INITIAL_SHOP_BRANCHES: ShopBranch[] = [];

export const CURATED_COMMON_PRODUCTS: CommonProduct[] = [
  {
    id: "cp-curated-1",
    name: "Sona Masoori Raw Rice",
    brand: "India Gate",
    category: "Grains & Rice",
    packSize: "25 kg",
    unit: "Bag",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-2",
    name: "Basmati Rice Classic",
    brand: "Daawat",
    category: "Grains & Rice",
    packSize: "10 kg",
    unit: "Bag",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-3",
    name: "Unpolished Toor Dal",
    brand: "Tata Sampann",
    category: "Pulses & Dals",
    packSize: "5 kg",
    unit: "Pack",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-4",
    name: "Split Moong Dal",
    brand: "24 Mantra",
    category: "Pulses & Dals",
    packSize: "1 kg",
    unit: "Pack",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-5",
    name: "Refined Sunflower Oil",
    brand: "Fortune",
    category: "Cooking Oils & Ghee",
    packSize: "15 L",
    unit: "Tin",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-6",
    name: "Refined Sunflower Oil Pouch",
    brand: "Gold Winner",
    category: "Cooking Oils & Ghee",
    packSize: "1 L",
    unit: "Pouch",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-7",
    name: "Pure Cow Ghee",
    brand: "Nandini",
    category: "Cooking Oils & Ghee",
    packSize: "1 L",
    unit: "Jar",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-8",
    name: "Chakki Fresh Whole Wheat Atta",
    brand: "Aashirvaad",
    category: "Flours & Sooji",
    packSize: "10 kg",
    unit: "Bag",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-9",
    name: "Bombay Rava / Sooji",
    brand: "MTR",
    category: "Flours & Sooji",
    packSize: "1 kg",
    unit: "Pack",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-10",
    name: "Salem Turmeric Powder",
    brand: "Everest",
    category: "Spices & Masala",
    packSize: "500 g",
    unit: "Pack",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-11",
    name: "Guntur Red Chilli Powder",
    brand: "MTR",
    category: "Spices & Masala",
    packSize: "500 g",
    unit: "Pack",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cp-curated-12",
    name: "Good Life Toned Milk",
    brand: "Nandini",
    category: "Dairy & Beverages",
    packSize: "1 L",
    unit: "Carton",
    source: "curated",
    isApproved: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

export const INITIAL_COMMON_PRODUCTS: CommonProduct[] = CURATED_COMMON_PRODUCTS;

export const INITIAL_SHOP_PRODUCTS: ShopProduct[] = [];

export const INITIAL_BRANCH_INVENTORY: BranchInventory[] = [];

export const INITIAL_PRODUCT_REQUESTS: ProductRequest[] = [];

export const INITIAL_CARTS: BranchCart[] = [];

export const INITIAL_ORDERS: Order[] = [];

export const INITIAL_MONTHLY_LEDGER_ENTRIES: MonthlyLedgerEntry[] = [];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [];
