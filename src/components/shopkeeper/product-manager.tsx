"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useNammaShop } from "@/context/nammashop-context";
import { PRODUCT_CATEGORIES } from "@/data/sample-data";
import {
  CheckCircleIcon,
  EmptyCatalogueIllustration,
  EmptyInventoryIllustration,
  EmptyShopIllustration,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from "@/components/icons";
import { Badge, StockStatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CommonProduct,
  getStockStatus,
  ProductCategory,
  ProductRequestStatus,
  ResolvedInventoryItem,
} from "@/types/nammashop";

interface ProductFormState {
  commonProductId: string;
  branchIds: string[];
  sku: string;
  name: string;
  brand: string;
  category: ProductCategory;
  packSize: string;
  unit: string;
  wholesalePrice: string;
  mrp: string;
  stockQuantity: string;
  reorderThreshold: string;
  isActive: boolean;
}

type ProductFormErrors = Partial<Record<keyof ProductFormState, string>>;

interface EditProductFormState {
  sku: string;
  name: string;
  brand: string;
  packSize: string;
  unit: string;
  wholesalePrice: string;
  mrp: string;
  stockQuantity: string;
  reorderThreshold: string;
  isActive: boolean;
}

type EditFormErrors = Partial<Record<keyof EditProductFormState, string>>;

interface AssignBranchFormState {
  branchId: string;
  stockQuantity: string;
  reorderThreshold: string;
}

type AssignBranchErrors = Partial<Record<keyof AssignBranchFormState, string>>;

interface RequestFormState {
  name: string;
  brand: string;
  category: ProductCategory;
  packSize: string;
  unit: string;
  notes: string;
}

type RequestFormErrors = Partial<
  Record<keyof RequestFormState | "duplicate", string>
>;

function makeProductKey(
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

export function ProductManager() {
  const {
    shops,
    activeShopId,
    shopkeeperBranches,
    selectedBranchId,
    setSelectedBranchId,
    commonProducts,
    shopProducts: allShopProducts,
    productRequests,
    resolvedInventory,
    addShopProduct,
    assignShopProductToBranch,
    updateShopProduct,
    updateBranchInventory,
    removeBranchInventory,
    deleteShopProduct,
    addProductRequest,
    approveProductRequest,
    rejectProductRequest,
    loadCuratedCatalog,
    focusedRequestId,
    setFocusedRequestId,
  } = useNammaShop();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [catalogMode, setCatalogMode] = useState<"pick" | "custom">("pick");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCategory, setCatalogCategory] = useState<string>("all");

  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestStatusFilter, setRequestStatusFilter] = useState<
    "all" | ProductRequestStatus
  >("all");

  const [editingItem, setEditingItem] = useState<ResolvedInventoryItem | null>(
    null
  );
  const [assigningItem, setAssigningItem] =
    useState<ResolvedInventoryItem | null>(null);
  const [deletingItem, setDeletingItem] =
    useState<ResolvedInventoryItem | null>(null);

  const activeShop =
    shops.find((s) => s.id === activeShopId) ?? shops[0] ?? null;

  const [newProductForm, setNewProductForm] = useState<ProductFormState>({
    commonProductId: "",
    branchIds: [],
    sku: "",
    name: "",
    brand: "",
    category: PRODUCT_CATEGORIES[0],
    packSize: "",
    unit: "",
    wholesalePrice: "",
    mrp: "",
    stockQuantity: "",
    reorderThreshold: "10",
    isActive: true,
  });
  const [newProductErrors, setNewProductErrors] = useState<ProductFormErrors>(
    {}
  );
  const [isSubmittingAdd, setIsSubmittingAdd] = useState(false);
  const addSubmitLock = useRef(false);

  const [editForm, setEditForm] = useState<EditProductFormState>({
    sku: "",
    name: "",
    brand: "",
    packSize: "",
    unit: "",
    wholesalePrice: "",
    mrp: "",
    stockQuantity: "",
    reorderThreshold: "",
    isActive: true,
  });
  const [editErrors, setEditErrors] = useState<EditFormErrors>({});
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const editSubmitLock = useRef(false);

  const [assignForm, setAssignForm] = useState<AssignBranchFormState>({
    branchId: "",
    stockQuantity: "",
    reorderThreshold: "10",
  });
  const [assignErrors, setAssignErrors] = useState<AssignBranchErrors>({});
  const [isSubmittingAssign, setIsSubmittingAssign] = useState(false);
  const assignSubmitLock = useRef(false);

  const [requestForm, setRequestForm] = useState<RequestFormState>({
    name: "",
    brand: "",
    category: PRODUCT_CATEGORIES[0],
    packSize: "",
    unit: "",
    notes: "",
  });
  const [requestErrors, setRequestErrors] = useState<RequestFormErrors>({});
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const requestSubmitLock = useRef(false);

  const shopCatalogItems = useMemo(() => {
    if (!activeShop) return [];
    return resolvedInventory.filter((item) => item.shopId === activeShop.id);
  }, [resolvedInventory, activeShop]);

  const activeShopProducts = useMemo(() => {
    if (!activeShop) return [];
    return allShopProducts.filter((sp) => sp.shopId === activeShop.id);
  }, [allShopProducts, activeShop]);

  const listedCommonProductIds = useMemo(
    () => new Set(activeShopProducts.map((sp) => sp.commonProductId)),
    [activeShopProducts]
  );

  const approvedCommonProducts = useMemo(
    () => commonProducts.filter((cp) => cp.isApproved !== false),
    [commonProducts]
  );

  const filteredCatalogOptions = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return approvedCommonProducts.filter((cp) => {
      if (catalogCategory !== "all" && cp.category !== catalogCategory) {
        return false;
      }
      if (!q) return true;
      return (
        cp.name.toLowerCase().includes(q) ||
        (cp.brand ?? "").toLowerCase().includes(q) ||
        cp.category.toLowerCase().includes(q) ||
        cp.packSize.toLowerCase().includes(q)
      );
    });
  }, [approvedCommonProducts, catalogSearch, catalogCategory]);

  const selectedCommonProduct = useMemo(
    () =>
      newProductForm.commonProductId
        ? approvedCommonProducts.find(
            (cp) => cp.id === newProductForm.commonProductId
          ) ?? null
        : null,
    [approvedCommonProducts, newProductForm.commonProductId]
  );

  const effectiveBranchId =
    selectedBranchId === "all" ||
    shopkeeperBranches.some((b) => b.id === selectedBranchId)
      ? selectedBranchId
      : "all";

  const filteredProducts = useMemo(() => {
    return shopCatalogItems.filter((item) => {
      if (effectiveBranchId !== "all" && item.branchId !== effectiveBranchId) {
        return false;
      }
      if (selectedCategory !== "all" && item.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !item.name.toLowerCase().includes(q) &&
          !item.sku.toLowerCase().includes(q) &&
          !(item.brand ?? "").toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [shopCatalogItems, effectiveBranchId, selectedCategory, searchQuery]);

  const pendingRequestsCount = useMemo(
    () => productRequests.filter((r) => r.status === "pending").length,
    [productRequests]
  );

  useEffect(() => {
    if (!focusedRequestId) return;
    const el = document.getElementById(`request-row-${focusedRequestId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [focusedRequestId]);

  const effectiveRequestFilter = focusedRequestId ? "all" : requestStatusFilter;

  const visibleRequests = useMemo(() => {
    if (effectiveRequestFilter === "all") return productRequests;
    return productRequests.filter((r) => r.status === effectiveRequestFilter);
  }, [productRequests, effectiveRequestFilter]);

  const handleOpenAddModal = (preselectedCommon?: CommonProduct) => {
    const defaultBranchId =
      selectedBranchId !== "all" &&
      shopkeeperBranches.some((b) => b.id === selectedBranchId)
        ? selectedBranchId
        : shopkeeperBranches[0]?.id ?? "";

    setCatalogSearch("");
    setCatalogCategory("all");
    setCatalogMode("pick");

    if (preselectedCommon) {
      setNewProductForm({
        commonProductId: preselectedCommon.id,
        branchIds: defaultBranchId ? [defaultBranchId] : [],
        sku: "",
        name: preselectedCommon.name,
        brand: preselectedCommon.brand ?? "",
        category: preselectedCommon.category,
        packSize: preselectedCommon.packSize,
        unit: preselectedCommon.unit,
        wholesalePrice: "",
        mrp: "",
        stockQuantity: "",
        reorderThreshold: "10",
        isActive: true,
      });
    } else {
      setNewProductForm({
        commonProductId: "",
        branchIds: defaultBranchId ? [defaultBranchId] : [],
        sku: "",
        name: "",
        brand: "",
        category: PRODUCT_CATEGORIES[0],
        packSize: "",
        unit: "",
        wholesalePrice: "",
        mrp: "",
        stockQuantity: "",
        reorderThreshold: "10",
        isActive: true,
      });
    }

    setNewProductErrors({});
    addSubmitLock.current = false;
    setIsSubmittingAdd(false);
    setAddModalOpen(true);
  };

  const closeAddModal = () => {
    setAddModalOpen(false);
    setNewProductErrors({});
    addSubmitLock.current = false;
    setIsSubmittingAdd(false);
  };

  const handleSelectCommonProduct = (cp: CommonProduct) => {
    if (listedCommonProductIds.has(cp.id)) return;
    setCatalogMode("pick");
    setNewProductForm((prev) => ({
      ...prev,
      commonProductId: cp.id,
      name: cp.name,
      brand: cp.brand ?? "",
      category: cp.category,
      packSize: cp.packSize,
      unit: cp.unit,
    }));
    setNewProductErrors((prev) => ({
      ...prev,
      commonProductId: undefined,
      name: undefined,
      packSize: undefined,
      unit: undefined,
    }));
  };

  const handleOpenRequestModal = (prefillName?: string) => {
    setRequestForm({
      name: prefillName?.trim() ?? "",
      brand: "",
      category:
        catalogCategory !== "all"
          ? (catalogCategory as ProductCategory)
          : PRODUCT_CATEGORIES[0],
      packSize: "",
      unit: "",
      notes: "",
    });
    setRequestErrors({});
    requestSubmitLock.current = false;
    setIsSubmittingRequest(false);
    setRequestModalOpen(true);
  };

  const closeRequestModal = () => {
    setRequestModalOpen(false);
    setRequestErrors({});
    requestSubmitLock.current = false;
    setIsSubmittingRequest(false);
  };

  const toggleBranchSelection = (branchId: string) => {
    setNewProductForm((prev) => {
      const exists = prev.branchIds.includes(branchId);
      return {
        ...prev,
        branchIds: exists
          ? prev.branchIds.filter((id) => id !== branchId)
          : [...prev.branchIds, branchId],
      };
    });
    if (newProductErrors.branchIds) {
      setNewProductErrors((prev) => ({ ...prev, branchIds: undefined }));
    }
  };

  const handleOpenEdit = (item: ResolvedInventoryItem) => {
    setEditingItem(item);
    setEditForm({
      sku: item.sku,
      name: item.name,
      brand: item.brand ?? "",
      packSize: item.packSize,
      unit: item.unit,
      wholesalePrice: String(item.wholesalePrice),
      mrp: String(item.mrp),
      stockQuantity: String(item.stockQuantity),
      reorderThreshold: String(item.reorderThreshold),
      isActive: item.isActive,
    });
    setEditErrors({});
    editSubmitLock.current = false;
    setIsSubmittingEdit(false);
  };

  const closeEditModal = () => {
    setEditingItem(null);
    setEditErrors({});
    editSubmitLock.current = false;
    setIsSubmittingEdit(false);
  };

  const getUnassignedBranches = (shopProductId: string) => {
    const assignedBranchIds = new Set(
      shopCatalogItems
        .filter((item) => item.shopProductId === shopProductId)
        .map((item) => item.branchId)
    );
    return shopkeeperBranches.filter((b) => !assignedBranchIds.has(b.id));
  };

  const handleOpenAssignBranch = (item: ResolvedInventoryItem) => {
    const available = getUnassignedBranches(item.shopProductId);
    setAssigningItem(item);
    setAssignForm({
      branchId: available[0]?.id ?? "",
      stockQuantity: "",
      reorderThreshold: String(item.reorderThreshold),
    });
    setAssignErrors({});
    assignSubmitLock.current = false;
    setIsSubmittingAssign(false);
  };

  const closeAssignModal = () => {
    setAssigningItem(null);
    setAssignErrors({});
    assignSubmitLock.current = false;
    setIsSubmittingAssign(false);
  };

  const validateNewProduct = (form: ProductFormState): ProductFormErrors => {
    const errors: ProductFormErrors = {};
    if (catalogMode === "pick" && !form.commonProductId) {
      errors.commonProductId =
        "Select a product from the Common Catalogue or switch to custom entry.";
    }
    if (
      form.commonProductId &&
      listedCommonProductIds.has(form.commonProductId)
    ) {
      errors.commonProductId =
        "Your shop already lists this Common Product. Use + Branch or Edit on the existing listing.";
    }
    if (form.branchIds.length === 0) {
      errors.branchIds = "Select at least one branch.";
    }
    const cleanSku = form.sku.trim().toUpperCase();
    if (!cleanSku) {
      errors.sku = "SKU code is required.";
    } else if (activeShopProducts.some((sp) => sp.sku === cleanSku)) {
      errors.sku = "This SKU already exists in your shop.";
    }
    if (!form.name.trim()) {
      errors.name = "Product name is required.";
    }
    if (!form.packSize.trim()) {
      errors.packSize = "Pack size is required.";
    }
    if (!form.unit.trim()) {
      errors.unit = "Unit is required.";
    }

    if (
      !form.commonProductId &&
      form.name.trim() &&
      form.packSize.trim() &&
      form.unit.trim()
    ) {
      const candidateKey = makeProductKey(
        form.name,
        form.category,
        form.packSize,
        form.unit,
        form.brand
      );
      const matchingCommon = commonProducts.find(
        (cp) =>
          makeProductKey(cp.name, cp.category, cp.packSize, cp.unit, cp.brand) ===
          candidateKey
      );
      if (matchingCommon && listedCommonProductIds.has(matchingCommon.id)) {
        errors.name = `"${matchingCommon.name}" is already listed in your shop.`;
      }
    }

    const wholesale = Number(form.wholesalePrice);
    if (
      !form.wholesalePrice.trim() ||
      Number.isNaN(wholesale) ||
      wholesale <= 0
    ) {
      errors.wholesalePrice = "Enter a valid price above 0.";
    }
    const mrp = Number(form.mrp);
    if (!form.mrp.trim() || Number.isNaN(mrp) || mrp <= 0) {
      errors.mrp = "Enter a valid MRP above 0.";
    } else if (wholesale > 0 && mrp < wholesale) {
      errors.mrp = "MRP must be at least the wholesale price.";
    }
    const stock = Number(form.stockQuantity);
    if (
      form.stockQuantity.trim() === "" ||
      Number.isNaN(stock) ||
      stock < 0
    ) {
      errors.stockQuantity = "Enter 0 or higher.";
    }
    const threshold = Number(form.reorderThreshold);
    if (
      form.reorderThreshold.trim() === "" ||
      Number.isNaN(threshold) ||
      threshold < 0
    ) {
      errors.reorderThreshold = "Enter 0 or higher.";
    }
    return errors;
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (addSubmitLock.current) return;

    const errors = validateNewProduct(newProductForm);
    setNewProductErrors(errors);
    if (Object.keys(errors).length > 0) return;

    addSubmitLock.current = true;
    setIsSubmittingAdd(true);

    const res = addShopProduct({
      commonProductId: newProductForm.commonProductId || undefined,
      branchIds: newProductForm.branchIds,
      sku: newProductForm.sku,
      name: newProductForm.name,
      brand: newProductForm.brand.trim() || undefined,
      category: newProductForm.category,
      packSize: newProductForm.packSize,
      unit: newProductForm.unit,
      wholesalePrice: Number(newProductForm.wholesalePrice),
      mrp: Number(newProductForm.mrp),
      stockQuantity: Number(newProductForm.stockQuantity),
      reorderThreshold: Number(newProductForm.reorderThreshold),
      isActive: newProductForm.isActive,
    });

    if (res.ok) {
      closeAddModal();
    } else {
      addSubmitLock.current = false;
      setIsSubmittingAdd(false);
    }
  };

  const validateEditProduct = (form: EditProductFormState): EditFormErrors => {
    const errors: EditFormErrors = {};
    const cleanSku = form.sku.trim().toUpperCase();
    if (!cleanSku) {
      errors.sku = "SKU code is required.";
    } else if (
      editingItem &&
      activeShopProducts.some(
        (sp) => sp.id !== editingItem.shopProductId && sp.sku === cleanSku
      )
    ) {
      errors.sku = "Another product in this shop already uses this SKU.";
    }
    if (!form.name.trim()) {
      errors.name = "Product name is required.";
    }
    if (!form.packSize.trim()) {
      errors.packSize = "Pack size is required.";
    }
    if (!form.unit.trim()) {
      errors.unit = "Unit is required.";
    }
    const wholesale = Number(form.wholesalePrice);
    if (
      !form.wholesalePrice.trim() ||
      Number.isNaN(wholesale) ||
      wholesale <= 0
    ) {
      errors.wholesalePrice = "Enter a valid price above 0.";
    }
    const mrp = Number(form.mrp);
    if (!form.mrp.trim() || Number.isNaN(mrp) || mrp <= 0) {
      errors.mrp = "Enter a valid MRP above 0.";
    } else if (wholesale > 0 && mrp < wholesale) {
      errors.mrp = "MRP must be at least the wholesale price.";
    }
    const stock = Number(form.stockQuantity);
    if (
      form.stockQuantity.trim() === "" ||
      Number.isNaN(stock) ||
      stock < 0
    ) {
      errors.stockQuantity = "Enter 0 or higher.";
    }
    const threshold = Number(form.reorderThreshold);
    if (
      form.reorderThreshold.trim() === "" ||
      Number.isNaN(threshold) ||
      threshold < 0
    ) {
      errors.reorderThreshold = "Enter 0 or higher.";
    }
    return errors;
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || editSubmitLock.current) return;

    const errors = validateEditProduct(editForm);
    setEditErrors(errors);
    if (Object.keys(errors).length > 0) return;

    editSubmitLock.current = true;
    setIsSubmittingEdit(true);

    const res = updateShopProduct(editingItem.shopProductId, {
      sku: editForm.sku,
      name: editForm.name,
      brand: editForm.brand.trim() || undefined,
      packSize: editForm.packSize,
      unit: editForm.unit,
      wholesalePrice: Number(editForm.wholesalePrice),
      mrp: Number(editForm.mrp),
      isActive: editForm.isActive,
    });

    if (!res.ok) {
      editSubmitLock.current = false;
      setIsSubmittingEdit(false);
      return;
    }

    updateBranchInventory(
      editingItem.inventoryId,
      {
        stockQuantity: Number(editForm.stockQuantity),
        reorderThreshold: Number(editForm.reorderThreshold),
      },
      `Updated "${editForm.name.trim()}".`
    );

    closeEditModal();
  };

  const handleAssignBranchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningItem || assignSubmitLock.current) return;

    const errors: AssignBranchErrors = {};
    if (!assignForm.branchId) {
      errors.branchId = "Select a branch.";
    }
    const stock = Number(assignForm.stockQuantity);
    if (
      assignForm.stockQuantity.trim() === "" ||
      Number.isNaN(stock) ||
      stock < 0
    ) {
      errors.stockQuantity = "Enter 0 or higher.";
    }
    const threshold = Number(assignForm.reorderThreshold);
    if (
      assignForm.reorderThreshold.trim() === "" ||
      Number.isNaN(threshold) ||
      threshold < 0
    ) {
      errors.reorderThreshold = "Enter 0 or higher.";
    }

    setAssignErrors(errors);
    if (Object.keys(errors).length > 0) return;

    assignSubmitLock.current = true;
    setIsSubmittingAssign(true);

    assignShopProductToBranch(
      assigningItem.shopProductId,
      assignForm.branchId,
      stock,
      threshold
    );

    closeAssignModal();
  };

  const validateRequestForm = (form: RequestFormState): RequestFormErrors => {
    const errors: RequestFormErrors = {};
    if (!form.name.trim()) {
      errors.name = "Product name is required.";
    }
    if (!form.packSize.trim()) {
      errors.packSize = "Pack size is required.";
    }
    if (!form.unit.trim()) {
      errors.unit = "Unit is required.";
    }
    if (form.name.trim() && form.packSize.trim() && form.unit.trim()) {
      const reqKey = makeProductKey(
        form.name,
        form.category,
        form.packSize,
        form.unit,
        form.brand
      );
      const existsInCommon = approvedCommonProducts.some(
        (cp) =>
          makeProductKey(
            cp.name,
            cp.category,
            cp.packSize,
            cp.unit,
            cp.brand
          ) === reqKey
      );
      if (existsInCommon) {
        errors.duplicate =
          "This product already exists in the Common Product Catalogue.";
      } else {
        const existsPending = productRequests.some(
          (r) =>
            r.status === "pending" &&
            makeProductKey(r.name, r.category, r.packSize, r.unit, r.brand) ===
              reqKey
        );
        if (existsPending) {
          errors.duplicate =
            "A pending request for this product already exists.";
        }
      }
    }
    return errors;
  };

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop || requestSubmitLock.current) return;

    const errors = validateRequestForm(requestForm);
    setRequestErrors(errors);
    if (Object.keys(errors).length > 0) return;

    requestSubmitLock.current = true;
    setIsSubmittingRequest(true);

    const res = addProductRequest({
      requestedByRole: "shopkeeper",
      requestedById: activeShop.id,
      name: requestForm.name,
      brand: requestForm.brand.trim() || undefined,
      category: requestForm.category,
      packSize: requestForm.packSize,
      unit: requestForm.unit,
      notes: requestForm.notes,
    });

    if (res.ok) {
      closeRequestModal();
    } else {
      requestSubmitLock.current = false;
      setIsSubmittingRequest(false);
    }
  };

  const getInputClass = (hasError?: boolean) =>
    `w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
      hasError
        ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
        : "border-slate-200 focus:border-emerald-700 focus:ring-emerald-700/15"
    }`;

  if (!activeShop) {
    return (
      <EmptyState
        illustration={<EmptyShopIllustration />}
        title="Register your first shop."
        description="Register a provision shop in the Shopkeeper Portal before adding products and managing branch pricing."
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

  const deletingItemBranchCount = deletingItem
    ? shopCatalogItems.filter(
        (item) => item.shopProductId === deletingItem.shopProductId
      ).length
    : 0;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-slate-900">
                {activeShop.name} · Product Catalogue
              </h2>
              <Badge variant="green" dot>
                Shopkeeper Portal
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Select from the shared Common Catalogue or request new items, set
              shop pricing, and manage branch-level stock.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/shopkeeper"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              ← Shopkeeper Portal
            </Link>
            <a
              href="#product-requests"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                pendingRequestsCount > 0
                  ? "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100/70"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span>Requests</span>
              <span className="rounded bg-white/80 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                {pendingRequestsCount}
              </span>
            </a>
            <button
              type="button"
              onClick={() => handleOpenRequestModal()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-900"
            >
              <PlusIcon className="h-3.5 w-3.5 text-emerald-700" />
              <span>Request New Product</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenAddModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Add Product SKU</span>
            </button>
          </div>
        </div>
      </section>

      {/* Branch Tabs & Filters */}
      <section className="space-y-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-3.5">
          <button
            type="button"
            onClick={() => setSelectedBranchId("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              effectiveBranchId === "all"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
            }`}
          >
            All Branches ({shopkeeperBranches.length})
          </button>
          {shopkeeperBranches.map((branch) => (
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
              {branch.branchCode} · {branch.area}
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products by name, brand, or SKU"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>
          <div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter by product category"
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
        </div>
      </section>

      {/* Empty State or Products Table */}
      {shopCatalogItems.length === 0 ? (
        <EmptyState
          illustration={<EmptyInventoryIllustration />}
          title="Add your first product."
          description="Pick an item from the shared Common Catalogue or define a custom product, set your wholesale pricing, and assign stock to branches."
          action={
            <button
              type="button"
              onClick={() => handleOpenAddModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.2)] transition-colors hover:bg-emerald-900"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Add Product</span>
            </button>
          }
          secondaryAction={
            <button
              type="button"
              onClick={() => handleOpenRequestModal()}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Request New Product
            </button>
          }
        />
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          compact
          illustration={<EmptyCatalogueIllustration />}
          title="No matching SKUs"
          description="No products match the selected branch, category, or search term."
          action={
            <button
              type="button"
              onClick={() => {
                setSelectedBranchId("all");
                setSelectedCategory("all");
                setSearchQuery("");
              }}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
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
              branch listings ({activeShopProducts.length} unique shop SKUs)
            </p>
            <Link
              href="/shopkeeper/inventory"
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Open Inventory Overview →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-[13px]">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 sm:px-5">SKU & Product</th>
                  <th className="px-4 py-3 sm:px-5">Branch</th>
                  <th className="px-4 py-3 sm:px-5">Pack</th>
                  <th className="px-4 py-3 sm:px-5">Wholesale / MRP</th>
                  <th className="px-4 py-3 sm:px-5">Stock</th>
                  <th className="px-4 py-3 sm:px-5">Visibility</th>
                  <th className="px-4 py-3 text-right sm:px-5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => {
                  const branch = shopkeeperBranches.find(
                    (b) => b.id === product.branchId
                  );
                  const status = getStockStatus(
                    product.stockQuantity,
                    product.reorderThreshold
                  );
                  const unassignedBranches = getUnassignedBranches(
                    product.shopProductId
                  );

                  return (
                    <tr
                      key={product.inventoryId}
                      className="hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3.5 sm:px-5">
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
                        <p className="mt-0.5 text-xs text-slate-500">
                          <span className="font-mono text-[11px]">
                            {product.sku}
                          </span>{" "}
                          · {product.category}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 sm:px-5">
                        <p className="font-mono font-medium text-slate-800">
                          {branch?.branchCode}
                        </p>
                        <p className="text-slate-500">{branch?.area}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 sm:px-5">
                        {product.packSize} / {product.unit}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums sm:px-5">
                        <p className="font-semibold text-slate-900">
                          ₹{product.wholesalePrice.toLocaleString("en-IN")}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          MRP ₹{product.mrp.toLocaleString("en-IN")}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 sm:px-5">
                        <div className="flex flex-col items-start gap-1">
                          <StockStatusBadge status={status} />
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {product.stockQuantity} {product.unit}s
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 sm:px-5">
                        <button
                          type="button"
                          onClick={() =>
                            updateShopProduct(
                              product.shopProductId,
                              { isActive: !product.isActive },
                              `"${product.name}" is now ${
                                product.isActive ? "hidden from" : "visible in"
                              } buyer catalogues.`
                            )
                          }
                          className="cursor-pointer"
                          title="Toggle catalogue visibility"
                        >
                          <Badge
                            variant={product.isActive ? "green" : "neutral"}
                            dot
                          >
                            {product.isActive ? "Visible" : "Hidden"}
                          </Badge>
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-right sm:px-5">
                        <div className="inline-flex items-center gap-1.5">
                          {unassignedBranches.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleOpenAssignBranch(product)}
                              className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
                              title="Add this product to another branch"
                            >
                              + Branch
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(product)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem(product)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-400 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${product.name}`}
                            title="Delete product"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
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

      {/* Product Requests & Review Section */}
      <section
        id="product-requests"
        className="space-y-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Missing Product Requests &amp; Review
              </h3>
              <Badge
                variant={pendingRequestsCount > 0 ? "amber" : "neutral"}
                dot
              >
                {pendingRequestsCount} Pending
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Submit missing products and review workspace requests. Approved
              items immediately enter the shared Common Product Catalogue.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {approvedCommonProducts.length === 0 && (
              <button
                type="button"
                onClick={loadCuratedCatalog}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Load Standard Catalog
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenRequestModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Request New Product</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "pending", "approved", "rejected"] as const).map(
            (status) => {
              const count =
                status === "all"
                  ? productRequests.length
                  : productRequests.filter((r) => r.status === status).length;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    setFocusedRequestId(null);
                    setRequestStatusFilter(status);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    effectiveRequestFilter === status
                      ? "bg-emerald-800 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                  }`}
                >
                  {status === "all" ? "All Requests" : status} ({count})
                </button>
              );
            }
          )}
        </div>

        {productRequests.length === 0 ? (
          <EmptyState
            compact
            illustration={<EmptyCatalogueIllustration />}
            title="No product requests yet"
            description="Can't find an item in the Common Product Catalogue? Submit a request so it can be reviewed and added for all shops."
            action={
              <button
                type="button"
                onClick={() => handleOpenRequestModal()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                <span>Request New Product</span>
              </button>
            }
          />
        ) : visibleRequests.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500">
            No {requestStatusFilter} product requests found.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200/80">
            {visibleRequests.map((req) => {
              const resolvedCommon = req.resolvedCommonProductId
                ? approvedCommonProducts.find(
                    (cp) => cp.id === req.resolvedCommonProductId
                  )
                : undefined;
              const isAlreadyListed = resolvedCommon
                ? listedCommonProductIds.has(resolvedCommon.id)
                : false;

              const statusVariant =
                req.status === "approved"
                  ? "green"
                  : req.status === "rejected"
                  ? "red"
                  : "amber";
              const isFocused = focusedRequestId === req.id;

              return (
                <div
                  key={req.id}
                  id={`request-row-${req.id}`}
                  className={`flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center ${
                    isFocused
                      ? "bg-emerald-50/70 ring-2 ring-inset ring-emerald-600"
                      : ""
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-slate-900">
                        {req.name}
                      </p>
                      {req.brand && (
                        <Badge variant="outline">{req.brand}</Badge>
                      )}
                      <Badge variant={statusVariant} dot>
                        {req.status === "pending"
                          ? "Pending"
                          : req.status === "approved"
                          ? "Approved"
                          : "Rejected"}
                      </Badge>
                      {isFocused && (
                        <Badge variant="green">From Notification</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">
                      {req.category} · {req.packSize} / {req.unit} · Requested
                      by{" "}
                      <span className="font-medium capitalize">
                        {req.requestedByRole}
                      </span>
                    </p>
                    {req.notes && (
                      <p className="text-xs text-slate-500">{req.notes}</p>
                    )}
                    {req.status === "approved" && resolvedCommon && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <CheckCircleIcon className="h-3.5 w-3.5" />
                        <span>
                          Added to Common Catalogue ({resolvedCommon.name})
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {req.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => approveProductRequest(req.id)}
                          className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectProductRequest(req.id)}
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {req.status === "approved" &&
                      resolvedCommon &&
                      (isAlreadyListed ? (
                        <Badge variant="neutral">Listed in Shop</Badge>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenAddModal(resolvedCommon)}
                          className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100"
                        >
                          List in Shop
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add Product Modal */}
      <Modal
        open={addModalOpen}
        onClose={closeAddModal}
        title="Add Shop Product SKU"
        subtitle="Pick a shared Common Product or enter a custom product, then configure your shop pricing and branch stock."
      >
        <form onSubmit={handleCreateProduct} noValidate className="space-y-4">
          {/* Hybrid Common Product Selection */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                1. Product Identity (Common Catalogue)
              </span>
              <div className="flex items-center gap-2">
                {catalogMode === "pick" && selectedCommonProduct && (
                  <button
                    type="button"
                    onClick={() =>
                      setNewProductForm((prev) => ({
                        ...prev,
                        commonProductId: "",
                      }))
                    }
                    className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
                  >
                    Change selection
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (catalogMode === "pick") {
                      setCatalogMode("custom");
                      setNewProductForm((prev) => ({
                        ...prev,
                        commonProductId: "",
                      }));
                    } else {
                      setCatalogMode("pick");
                    }
                    setNewProductErrors((prev) => ({
                      ...prev,
                      commonProductId: undefined,
                    }));
                  }}
                  className="text-xs font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline"
                >
                  {catalogMode === "pick"
                    ? "Enter custom product instead"
                    : "Browse Common Catalogue"}
                </button>
              </div>
            </div>

            {catalogMode === "pick" ? (
              selectedCommonProduct ? (
                <div className="rounded-lg border border-emerald-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-slate-900">
                          {selectedCommonProduct.name}
                        </p>
                        {selectedCommonProduct.brand && (
                          <Badge variant="outline">
                            {selectedCommonProduct.brand}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {selectedCommonProduct.category} ·{" "}
                        {selectedCommonProduct.packSize} /{" "}
                        {selectedCommonProduct.unit}
                      </p>
                    </div>
                    <Badge variant="green" dot>
                      Linked Template
                    </Badge>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="relative sm:col-span-2">
                      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                        placeholder="Search by product name, brand, or category..."
                        className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-2.5 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                      />
                    </div>
                    <select
                      value={catalogCategory}
                      onChange={(e) => setCatalogCategory(e.target.value)}
                      aria-label="Filter common products by category"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                    >
                      <option value="all">All Categories</option>
                      {PRODUCT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {approvedCommonProducts.length === 0 ? (
                    <div className="space-y-2 rounded-lg border border-dashed border-slate-200 bg-white p-3.5 text-center">
                      <p className="text-xs text-slate-600">
                        The Common Product Catalogue has no items yet.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={loadCuratedCatalog}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Load Standard Catalog
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            closeAddModal();
                            handleOpenRequestModal(catalogSearch);
                          }}
                          className="rounded-lg bg-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                        >
                          Request New Product
                        </button>
                      </div>
                    </div>
                  ) : filteredCatalogOptions.length === 0 ? (
                    <div className="space-y-2 rounded-lg border border-dashed border-slate-200 bg-white p-3.5 text-center">
                      <p className="text-xs text-slate-600">
                        No matching Common Product found.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            closeAddModal();
                            handleOpenRequestModal(catalogSearch);
                          }}
                          className="rounded-lg bg-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                        >
                          Request New Product
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCatalogMode("custom");
                            if (catalogSearch.trim()) {
                              setNewProductForm((prev) => ({
                                ...prev,
                                name: catalogSearch.trim(),
                              }));
                            }
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Create Custom Definition
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                      {filteredCatalogOptions.map((cp) => {
                        const alreadyListed = listedCommonProductIds.has(cp.id);
                        return (
                          <div
                            key={cp.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate font-medium text-slate-900">
                                  {cp.name}
                                </span>
                                {cp.brand && (
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                    {cp.brand}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {cp.category} · {cp.packSize} / {cp.unit}
                              </p>
                            </div>
                            {alreadyListed ? (
                              <Badge variant="neutral">Already Listed</Badge>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSelectCommonProduct(cp)}
                                className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                              >
                                Select
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Can&apos;t find your item in the shared list?</span>
                    <button
                      type="button"
                      onClick={() => {
                        closeAddModal();
                        handleOpenRequestModal(catalogSearch);
                      }}
                      className="font-semibold text-emerald-700 hover:text-emerald-800"
                    >
                      + Request New Product
                    </button>
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="prod-name"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Product name *
                    </label>
                    <input
                      id="prod-name"
                      type="text"
                      value={newProductForm.name}
                      onChange={(e) => {
                        setNewProductForm({
                          ...newProductForm,
                          commonProductId: "",
                          name: e.target.value,
                        });
                        if (newProductErrors.name) {
                          setNewProductErrors({
                            ...newProductErrors,
                            name: undefined,
                          });
                        }
                      }}
                      placeholder="Enter product name"
                      className={getInputClass(Boolean(newProductErrors.name))}
                    />
                    {newProductErrors.name && (
                      <p className="mt-1 text-xs text-red-600">
                        {newProductErrors.name}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="prod-brand"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Brand (optional)
                    </label>
                    <input
                      id="prod-brand"
                      type="text"
                      value={newProductForm.brand}
                      onChange={(e) =>
                        setNewProductForm({
                          ...newProductForm,
                          commonProductId: "",
                          brand: e.target.value,
                        })
                      }
                      placeholder="Enter brand name"
                      className={getInputClass(false)}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="prod-category"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Category
                    </label>
                    <select
                      id="prod-category"
                      value={newProductForm.category}
                      onChange={(e) =>
                        setNewProductForm({
                          ...newProductForm,
                          commonProductId: "",
                          category: e.target.value as ProductCategory,
                        })
                      }
                      className={getInputClass(false)}
                    >
                      {PRODUCT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="prod-pack"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Pack size *
                    </label>
                    <input
                      id="prod-pack"
                      type="text"
                      value={newProductForm.packSize}
                      onChange={(e) => {
                        setNewProductForm({
                          ...newProductForm,
                          commonProductId: "",
                          packSize: e.target.value,
                        });
                        if (newProductErrors.packSize) {
                          setNewProductErrors({
                            ...newProductErrors,
                            packSize: undefined,
                          });
                        }
                      }}
                      placeholder="e.g. 25 kg"
                      className={getInputClass(
                        Boolean(newProductErrors.packSize)
                      )}
                    />
                    {newProductErrors.packSize && (
                      <p className="mt-1 text-xs text-red-600">
                        {newProductErrors.packSize}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="prod-unit"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Unit *
                    </label>
                    <input
                      id="prod-unit"
                      type="text"
                      value={newProductForm.unit}
                      onChange={(e) => {
                        setNewProductForm({
                          ...newProductForm,
                          commonProductId: "",
                          unit: e.target.value,
                        });
                        if (newProductErrors.unit) {
                          setNewProductErrors({
                            ...newProductErrors,
                            unit: undefined,
                          });
                        }
                      }}
                      placeholder="e.g. Bag"
                      className={getInputClass(Boolean(newProductErrors.unit))}
                    />
                    {newProductErrors.unit && (
                      <p className="mt-1 text-xs text-red-600">
                        {newProductErrors.unit}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {newProductErrors.commonProductId && (
              <p className="text-xs text-red-600">
                {newProductErrors.commonProductId}
              </p>
            )}
          </div>

          {/* Shop-Specific Pricing, SKU & Branch Assignments */}
          <div className="space-y-4">
            <span className="block text-xs font-semibold text-slate-800">
              2. Shop Listing, Pricing &amp; Branch Stock
            </span>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Assign to branches *
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                {shopkeeperBranches.map((branch) => {
                  const checked = newProductForm.branchIds.includes(branch.id);
                  return (
                    <label
                      key={branch.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                        checked
                          ? "border-emerald-700 bg-emerald-50/50 text-emerald-950"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBranchSelection(branch.id)}
                        className="h-3.5 w-3.5 accent-emerald-800"
                      />
                      <span className="truncate font-medium">
                        {branch.branchCode}
                      </span>
                      <span className="truncate text-slate-500">
                        · {branch.area}
                      </span>
                    </label>
                  );
                })}
              </div>
              {newProductErrors.branchIds && (
                <p className="mt-1 text-xs text-red-600">
                  {newProductErrors.branchIds}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prod-sku"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Shop SKU code *
                </label>
                <input
                  id="prod-sku"
                  type="text"
                  value={newProductForm.sku}
                  onChange={(e) => {
                    setNewProductForm({
                      ...newProductForm,
                      sku: e.target.value,
                    });
                    if (newProductErrors.sku) {
                      setNewProductErrors({
                        ...newProductErrors,
                        sku: undefined,
                      });
                    }
                  }}
                  placeholder="Enter SKU code"
                  className={getInputClass(Boolean(newProductErrors.sku))}
                />
                {newProductErrors.sku && (
                  <p className="mt-1 text-xs text-red-600">
                    {newProductErrors.sku}
                  </p>
                )}
              </div>

              <div className="flex items-end pb-1">
                <label className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={newProductForm.isActive}
                    onChange={(e) =>
                      setNewProductForm({
                        ...newProductForm,
                        isActive: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 accent-emerald-800"
                  />
                  <span>Visible in Buyer Catalogue</span>
                </label>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prod-wholesale"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Wholesale price (₹) *
                </label>
                <input
                  id="prod-wholesale"
                  type="number"
                  min={1}
                  value={newProductForm.wholesalePrice}
                  onChange={(e) => {
                    setNewProductForm({
                      ...newProductForm,
                      wholesalePrice: e.target.value,
                    });
                    if (newProductErrors.wholesalePrice) {
                      setNewProductErrors({
                        ...newProductErrors,
                        wholesalePrice: undefined,
                      });
                    }
                  }}
                  placeholder="Enter wholesale price"
                  className={getInputClass(
                    Boolean(newProductErrors.wholesalePrice)
                  )}
                />
                {newProductErrors.wholesalePrice && (
                  <p className="mt-1 text-xs text-red-600">
                    {newProductErrors.wholesalePrice}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="prod-mrp"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  MRP (₹) *
                </label>
                <input
                  id="prod-mrp"
                  type="number"
                  min={1}
                  value={newProductForm.mrp}
                  onChange={(e) => {
                    setNewProductForm({
                      ...newProductForm,
                      mrp: e.target.value,
                    });
                    if (newProductErrors.mrp) {
                      setNewProductErrors({
                        ...newProductErrors,
                        mrp: undefined,
                      });
                    }
                  }}
                  placeholder="Enter MRP"
                  className={getInputClass(Boolean(newProductErrors.mrp))}
                />
                {newProductErrors.mrp && (
                  <p className="mt-1 text-xs text-red-600">
                    {newProductErrors.mrp}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prod-stock"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Opening stock per branch *
                </label>
                <input
                  id="prod-stock"
                  type="number"
                  min={0}
                  value={newProductForm.stockQuantity}
                  onChange={(e) => {
                    setNewProductForm({
                      ...newProductForm,
                      stockQuantity: e.target.value,
                    });
                    if (newProductErrors.stockQuantity) {
                      setNewProductErrors({
                        ...newProductErrors,
                        stockQuantity: undefined,
                      });
                    }
                  }}
                  placeholder="Enter stock quantity"
                  className={getInputClass(
                    Boolean(newProductErrors.stockQuantity)
                  )}
                />
                {newProductErrors.stockQuantity && (
                  <p className="mt-1 text-xs text-red-600">
                    {newProductErrors.stockQuantity}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="prod-threshold"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Reorder threshold *
                </label>
                <input
                  id="prod-threshold"
                  type="number"
                  min={0}
                  value={newProductForm.reorderThreshold}
                  onChange={(e) => {
                    setNewProductForm({
                      ...newProductForm,
                      reorderThreshold: e.target.value,
                    });
                    if (newProductErrors.reorderThreshold) {
                      setNewProductErrors({
                        ...newProductErrors,
                        reorderThreshold: undefined,
                      });
                    }
                  }}
                  placeholder="Enter threshold"
                  className={getInputClass(
                    Boolean(newProductErrors.reorderThreshold)
                  )}
                />
                {newProductErrors.reorderThreshold && (
                  <p className="mt-1 text-xs text-red-600">
                    {newProductErrors.reorderThreshold}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeAddModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingAdd}
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Create Product
            </button>
          </div>
        </form>
      </Modal>

      {/* Request New Product Modal */}
      <Modal
        open={requestModalOpen}
        onClose={closeRequestModal}
        title="Request New Common Product"
        subtitle="Submit a product missing from the shared Common Product Catalogue for approval."
      >
        <form onSubmit={handleSubmitRequest} noValidate className="space-y-4">
          {requestErrors.duplicate && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {requestErrors.duplicate}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="req-name"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Product name *
              </label>
              <input
                id="req-name"
                type="text"
                value={requestForm.name}
                onChange={(e) => {
                  setRequestForm({ ...requestForm, name: e.target.value });
                  if (requestErrors.name || requestErrors.duplicate) {
                    setRequestErrors({
                      ...requestErrors,
                      name: undefined,
                      duplicate: undefined,
                    });
                  }
                }}
                placeholder="Enter product name"
                className={getInputClass(Boolean(requestErrors.name))}
              />
              {requestErrors.name && (
                <p className="mt-1 text-xs text-red-600">{requestErrors.name}</p>
              )}
            </div>
            <div>
              <label
                htmlFor="req-brand"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Brand (optional)
              </label>
              <input
                id="req-brand"
                type="text"
                value={requestForm.brand}
                onChange={(e) => {
                  setRequestForm({ ...requestForm, brand: e.target.value });
                  if (requestErrors.duplicate) {
                    setRequestErrors({ ...requestErrors, duplicate: undefined });
                  }
                }}
                placeholder="Enter brand name"
                className={getInputClass(false)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="req-category"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Category *
              </label>
              <select
                id="req-category"
                value={requestForm.category}
                onChange={(e) =>
                  setRequestForm({
                    ...requestForm,
                    category: e.target.value as ProductCategory,
                  })
                }
                className={getInputClass(false)}
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="req-pack"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Pack size *
              </label>
              <input
                id="req-pack"
                type="text"
                value={requestForm.packSize}
                onChange={(e) => {
                  setRequestForm({ ...requestForm, packSize: e.target.value });
                  if (requestErrors.packSize || requestErrors.duplicate) {
                    setRequestErrors({
                      ...requestErrors,
                      packSize: undefined,
                      duplicate: undefined,
                    });
                  }
                }}
                placeholder="e.g. 5 kg"
                className={getInputClass(Boolean(requestErrors.packSize))}
              />
              {requestErrors.packSize && (
                <p className="mt-1 text-xs text-red-600">
                  {requestErrors.packSize}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="req-unit"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Unit *
              </label>
              <input
                id="req-unit"
                type="text"
                value={requestForm.unit}
                onChange={(e) => {
                  setRequestForm({ ...requestForm, unit: e.target.value });
                  if (requestErrors.unit || requestErrors.duplicate) {
                    setRequestErrors({
                      ...requestErrors,
                      unit: undefined,
                      duplicate: undefined,
                    });
                  }
                }}
                placeholder="e.g. Bag"
                className={getInputClass(Boolean(requestErrors.unit))}
              />
              {requestErrors.unit && (
                <p className="mt-1 text-xs text-red-600">{requestErrors.unit}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="req-notes"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Notes / description (optional)
            </label>
            <textarea
              id="req-notes"
              rows={3}
              value={requestForm.notes}
              onChange={(e) =>
                setRequestForm({ ...requestForm, notes: e.target.value })
              }
              placeholder="Optional variant notes, grade, or packaging details"
              className={getInputClass(false)}
            />
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeRequestModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingRequest}
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Submit Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Product Modal */}
      <Modal
        open={Boolean(editingItem)}
        onClose={closeEditModal}
        title={editingItem ? `Edit · ${editingItem.name}` : "Edit Product"}
        subtitle={
          editingItem
            ? `Shop SKU ${editingItem.sku} · Pricing, SKU, and visibility apply across your shop's branches.`
            : undefined
        }
      >
        <form onSubmit={handleSaveEdit} noValidate className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
            Changes to SKU, price, visibility, and stock affect only your shop.
            If you modify product name, brand, or pack size, your listing links
            to a separate catalog definition without changing other shops.
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-prod-sku"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Shop SKU code *
              </label>
              <input
                id="edit-prod-sku"
                type="text"
                value={editForm.sku}
                onChange={(e) => {
                  setEditForm({ ...editForm, sku: e.target.value });
                  if (editErrors.sku) {
                    setEditErrors({ ...editErrors, sku: undefined });
                  }
                }}
                placeholder="Enter SKU code"
                className={getInputClass(Boolean(editErrors.sku))}
              />
              {editErrors.sku && (
                <p className="mt-1 text-xs text-red-600">{editErrors.sku}</p>
              )}
            </div>

            <div className="flex items-end pb-1">
              <label className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={editForm.isActive}
                  onChange={(e) =>
                    setEditForm({ ...editForm, isActive: e.target.checked })
                  }
                  className="h-3.5 w-3.5 accent-emerald-800"
                />
                <span>Visible in Buyer Catalogue</span>
              </label>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-prod-name"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Product name *
              </label>
              <input
                id="edit-prod-name"
                type="text"
                value={editForm.name}
                onChange={(e) => {
                  setEditForm({ ...editForm, name: e.target.value });
                  if (editErrors.name) {
                    setEditErrors({ ...editErrors, name: undefined });
                  }
                }}
                placeholder="Enter product name"
                className={getInputClass(Boolean(editErrors.name))}
              />
              {editErrors.name && (
                <p className="mt-1 text-xs text-red-600">{editErrors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="edit-prod-brand"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Brand (optional)
              </label>
              <input
                id="edit-prod-brand"
                type="text"
                value={editForm.brand}
                onChange={(e) =>
                  setEditForm({ ...editForm, brand: e.target.value })
                }
                placeholder="Enter brand name"
                className={getInputClass(false)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-prod-pack"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Pack size *
              </label>
              <input
                id="edit-prod-pack"
                type="text"
                value={editForm.packSize}
                onChange={(e) => {
                  setEditForm({ ...editForm, packSize: e.target.value });
                  if (editErrors.packSize) {
                    setEditErrors({ ...editErrors, packSize: undefined });
                  }
                }}
                placeholder="Enter pack size"
                className={getInputClass(Boolean(editErrors.packSize))}
              />
              {editErrors.packSize && (
                <p className="mt-1 text-xs text-red-600">
                  {editErrors.packSize}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="edit-prod-unit"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Unit *
              </label>
              <input
                id="edit-prod-unit"
                type="text"
                value={editForm.unit}
                onChange={(e) => {
                  setEditForm({ ...editForm, unit: e.target.value });
                  if (editErrors.unit) {
                    setEditErrors({ ...editErrors, unit: undefined });
                  }
                }}
                placeholder="Enter unit"
                className={getInputClass(Boolean(editErrors.unit))}
              />
              {editErrors.unit && (
                <p className="mt-1 text-xs text-red-600">{editErrors.unit}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-prod-wholesale"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Wholesale price (₹) *
              </label>
              <input
                id="edit-prod-wholesale"
                type="number"
                min={1}
                value={editForm.wholesalePrice}
                onChange={(e) => {
                  setEditForm({ ...editForm, wholesalePrice: e.target.value });
                  if (editErrors.wholesalePrice) {
                    setEditErrors({
                      ...editErrors,
                      wholesalePrice: undefined,
                    });
                  }
                }}
                placeholder="Enter wholesale price"
                className={getInputClass(Boolean(editErrors.wholesalePrice))}
              />
              {editErrors.wholesalePrice && (
                <p className="mt-1 text-xs text-red-600">
                  {editErrors.wholesalePrice}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="edit-prod-mrp"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                MRP (₹) *
              </label>
              <input
                id="edit-prod-mrp"
                type="number"
                min={1}
                value={editForm.mrp}
                onChange={(e) => {
                  setEditForm({ ...editForm, mrp: e.target.value });
                  if (editErrors.mrp) {
                    setEditErrors({ ...editErrors, mrp: undefined });
                  }
                }}
                placeholder="Enter MRP"
                className={getInputClass(Boolean(editErrors.mrp))}
              />
              {editErrors.mrp && (
                <p className="mt-1 text-xs text-red-600">{editErrors.mrp}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-prod-stock"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Branch stock quantity *
              </label>
              <input
                id="edit-prod-stock"
                type="number"
                min={0}
                value={editForm.stockQuantity}
                onChange={(e) => {
                  setEditForm({ ...editForm, stockQuantity: e.target.value });
                  if (editErrors.stockQuantity) {
                    setEditErrors({
                      ...editErrors,
                      stockQuantity: undefined,
                    });
                  }
                }}
                placeholder="Enter stock quantity"
                className={getInputClass(Boolean(editErrors.stockQuantity))}
              />
              {editErrors.stockQuantity && (
                <p className="mt-1 text-xs text-red-600">
                  {editErrors.stockQuantity}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="edit-prod-threshold"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Branch reorder threshold *
              </label>
              <input
                id="edit-prod-threshold"
                type="number"
                min={0}
                value={editForm.reorderThreshold}
                onChange={(e) => {
                  setEditForm({
                    ...editForm,
                    reorderThreshold: e.target.value,
                  });
                  if (editErrors.reorderThreshold) {
                    setEditErrors({
                      ...editErrors,
                      reorderThreshold: undefined,
                    });
                  }
                }}
                placeholder="Enter threshold"
                className={getInputClass(Boolean(editErrors.reorderThreshold))}
              />
              {editErrors.reorderThreshold && (
                <p className="mt-1 text-xs text-red-600">
                  {editErrors.reorderThreshold}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeEditModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingEdit}
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Update Listing
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Existing Shop Product to Another Branch Modal */}
      <Modal
        open={Boolean(assigningItem)}
        onClose={closeAssignModal}
        title={
          assigningItem
            ? `Assign "${assigningItem.name}" to Branch`
            : "Assign to Branch"
        }
        subtitle="Uses the same shop SKU and price with independent branch stock."
      >
        {assigningItem && (
          <form
            onSubmit={handleAssignBranchSubmit}
            noValidate
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="assign-branch"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Target branch *
              </label>
              <select
                id="assign-branch"
                value={assignForm.branchId}
                onChange={(e) => {
                  setAssignForm({ ...assignForm, branchId: e.target.value });
                  if (assignErrors.branchId) {
                    setAssignErrors({ ...assignErrors, branchId: undefined });
                  }
                }}
                className={getInputClass(Boolean(assignErrors.branchId))}
              >
                {getUnassignedBranches(assigningItem.shopProductId).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.branchCode})
                  </option>
                ))}
              </select>
              {assignErrors.branchId && (
                <p className="mt-1 text-xs text-red-600">
                  {assignErrors.branchId}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="assign-stock"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Opening stock quantity *
                </label>
                <input
                  id="assign-stock"
                  type="number"
                  min={0}
                  value={assignForm.stockQuantity}
                  onChange={(e) => {
                    setAssignForm({
                      ...assignForm,
                      stockQuantity: e.target.value,
                    });
                    if (assignErrors.stockQuantity) {
                      setAssignErrors({
                        ...assignErrors,
                        stockQuantity: undefined,
                      });
                    }
                  }}
                  placeholder="Enter stock quantity"
                  className={getInputClass(Boolean(assignErrors.stockQuantity))}
                />
                {assignErrors.stockQuantity && (
                  <p className="mt-1 text-xs text-red-600">
                    {assignErrors.stockQuantity}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="assign-threshold"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Reorder threshold *
                </label>
                <input
                  id="assign-threshold"
                  type="number"
                  min={0}
                  value={assignForm.reorderThreshold}
                  onChange={(e) => {
                    setAssignForm({
                      ...assignForm,
                      reorderThreshold: e.target.value,
                    });
                    if (assignErrors.reorderThreshold) {
                      setAssignErrors({
                        ...assignErrors,
                        reorderThreshold: undefined,
                      });
                    }
                  }}
                  placeholder="Enter threshold"
                  className={getInputClass(
                    Boolean(assignErrors.reorderThreshold)
                  )}
                />
                {assignErrors.reorderThreshold && (
                  <p className="mt-1 text-xs text-red-600">
                    {assignErrors.reorderThreshold}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeAssignModal}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingAssign}
                className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Assign to Branch
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete Product Confirmation Modal */}
      <Modal
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        title="Delete Product"
        subtitle={
          deletingItemBranchCount > 1
            ? "Choose whether to remove this branch inventory entry or delete the product from the entire shop."
            : "This removes the product from your shop catalogue and branch inventory."
        }
      >
        {deletingItem && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600">
              Removing{" "}
              <span className="font-semibold text-slate-900">
                {deletingItem.name}
              </span>{" "}
              (<span className="font-mono">{deletingItem.sku}</span>)
              {deletingItemBranchCount > 1
                ? ` — currently stocked across ${deletingItemBranchCount} branches.`
                : "."}
            </p>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              {deletingItemBranchCount > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    removeBranchInventory(deletingItem.inventoryId);
                    setDeletingItem(null);
                  }}
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Remove From This Branch
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (deletingItemBranchCount > 1) {
                    deleteShopProduct(deletingItem.shopProductId);
                  } else {
                    removeBranchInventory(deletingItem.inventoryId);
                  }
                  setDeletingItem(null);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                {deletingItemBranchCount > 1
                  ? "Delete From All Branches"
                  : "Delete Product"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
