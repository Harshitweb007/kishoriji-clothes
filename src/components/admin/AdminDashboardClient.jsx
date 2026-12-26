"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  Tags,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  AlertTriangle,
  Tag,
  MessageSquare,
  Search,
  Eye,
  Calendar,
} from "lucide-react";
import { ORDER_STATUSES } from "@/lib/constants";
import {
  formatPrice,
  getProductPriceSummary,
  getSaleStatus,
  isProductSaleActive,
  normalizeProductSizes,
} from "@/lib/format";
import {
  formatDeliveryDate,
  formatTrackingDateTime,
  normalizeOrderStatus,
} from "@/lib/order-tracking";
import { PRODUCT_IMAGE_FALLBACK, normalizeImageUrl } from "@/lib/image-utils";
import { useToast } from "@/context/ToastContext";
import ProductFormModal from "@/components/admin/ProductFormModal";
import ContactQueriesTab from "@/components/admin/ContactQueriesTab";
import OrderDetailModal from "@/components/admin/OrderDetailModal";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import Pagination from "@/components/ui/Pagination";

const OVERVIEW_PAGE_SIZE = 5;
const PRODUCTS_PAGE_SIZE = 8;
const CATEGORIES_PAGE_SIZE = 8;
const ORDERS_PAGE_SIZE = 10;
const CUSTOMERS_PAGE_SIZE = 10;

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "products", label: "Products & Sales", icon: Package },
  { id: "categories", label: "Categories", icon: Tags },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "queries", label: "Contact Queries", icon: MessageSquare },
  { id: "customers", label: "Customers", icon: Users },
];

const SALE_BADGE_MAP = {
  active: { label: "SALE ACTIVE", className: "bg-red-600 text-white" },
  scheduled: { label: "SCHEDULED", className: "bg-amber-100 text-amber-800" },
  expired: { label: "EXPIRED", className: "bg-neutral-200 text-neutral-700" },
  off: { label: "Not On Sale", className: "bg-neutral-100 text-neutral-600" },
};

export default function AdminDashboardClient({ adminName }) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [saleFilter, setSaleFilter] = useState("all"); // "all" | "on_sale" | "not_on_sale"
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState({
    stats: {
      totalProducts: 0,
      onSaleCount: 0,
      totalCustomers: 0,
      totalOrders: 0,
      pendingOrders: 0,
      revenue: 0,
      totalQueries: 0,
      newQueriesCount: 0,
    },
    lowStockProducts: [],
    recentOrders: [],
  });
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [modalProduct, setModalProduct] = useState(undefined);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");
  const [newCategoryImage, setNewCategoryImage] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [savingCategory, setSavingCategory] = useState(false);

  const [recentOrdersPage, setRecentOrdersPage] = useState(1);
  const [lowStockPage, setLowStockPage] = useState(1);
  const [productsPage, setProductsPage] = useState(1);
  const [categoriesPage, setCategoriesPage] = useState(1);
  const [ordersPage, setOrdersPage] = useState(1);
  const [customersPage, setCustomersPage] = useState(1);

  useEffect(() => {
    setProductsPage(1);
  }, [saleFilter]);

  useEffect(() => {
    setOrdersPage(1);
  }, [orderSearch, orderStatusFilter]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, prRes, catRes, ordRes, cusRes] = await Promise.all([
        fetch("/api/admin/overview", { cache: "no-store" }),
        fetch("/api/products?limit=200", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/orders?all=true", { cache: "no-store" }),
        fetch("/api/admin/customers", { cache: "no-store" }),
      ]);

      if (ovRes.ok) setOverview(await ovRes.json());
      if (prRes.ok) {
        const d = await prRes.json();
        setProducts(d.products || []);
      }
      if (catRes.ok) {
        const d = await catRes.json();
        setCategories(d.categories || []);
      }
      if (ordRes.ok) {
        const d = await ordRes.json();
        setOrders(d.orders || []);
      }
      if (cusRes.ok) {
        const d = await cusRes.json();
        setCustomers(d.customers || []);
      }
    } catch {
      showToast("Failed to load dashboard data.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredProducts = useMemo(() => {
    if (saleFilter === "on_sale") {
      return products.filter((p) => isProductSaleActive(p));
    }
    if (saleFilter === "not_on_sale") {
      return products.filter((p) => !isProductSaleActive(p));
    }
    return products;
  }, [products, saleFilter]);

  const onSaleCount = useMemo(
    () => products.filter((p) => isProductSaleActive(p)).length,
    [products]
  );

  async function handleQuickSaleToggle(p) {
    // Turning ON without a valid salePrice on any size opens edit modal
    if (!p.isOnSale) {
      const hasValidSale = normalizeProductSizes(p).some(
        (v) => v.salePrice !== null && v.salePrice >= 0 && v.salePrice < v.price
      );
      if (!hasValidSale) {
        setModalProduct({ ...p, isOnSale: true });
        return;
      }
    }

    const res = await fetch(`/api/products/${p._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isOnSale: !p.isOnSale,
        salePrice: p.salePrice,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not update sale.", "error");
      return;
    }
    showToast(
      !p.isOnSale ? `Sale enabled for ${p.name}` : `Sale turned off for ${p.name}`,
      "success"
    );
    loadAll();
  }

  async function handleDeleteProduct(productId, name) {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/products/${productId}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Product deleted", "info");
      loadAll();
    } else {
      const data = await res.json();
      showToast(data.error || "Delete failed", "error");
    }
  }

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const status = normalizeOrderStatus(o.orderStatus);
      if (orderStatusFilter !== "all" && status !== orderStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(o.orderNumber || "").toLowerCase().includes(q) ||
        String(o.shippingAddress?.fullName || "").toLowerCase().includes(q) ||
        String(o.shippingAddress?.email || "").toLowerCase().includes(q) ||
        String(o.shippingAddress?.phone || "").toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  function handleOrderUpdated(updatedOrder) {
    setOrders((prev) =>
      prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o))
    );
    setSelectedOrder(updatedOrder);
    loadAll();
  }

  function startEditCategory(cat) {
    setEditingCategoryId(cat._id);
    setNewCategoryName(cat.name || "");
    setNewCategoryDesc(cat.description || "");
    setNewCategoryImage(cat.image || "");
  }

  function cancelEditCategory() {
    setEditingCategoryId(null);
    setNewCategoryName("");
    setNewCategoryDesc("");
    setNewCategoryImage("");
  }

  async function handleSaveCategory(e) {
    e.preventDefault();
    if (!newCategoryName.trim() || savingCategory) return;

    const rawImg = newCategoryImage.trim();
    if (rawImg && !normalizeImageUrl(rawImg)) {
      showToast("Please enter a valid image URL or Google Drive sharing link.", "error");
      return;
    }

    setSavingCategory(true);
    try {
      const url = editingCategoryId
        ? `/api/categories/${editingCategoryId}`
        : "/api/categories";
      const method = editingCategoryId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCategoryName,
          description: newCategoryDesc,
          image: rawImg ? normalizeImageUrl(rawImg) : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not save category", "error");
        return;
      }

      showToast(editingCategoryId ? "Category updated" : "Category added", "success");
      cancelEditCategory();
      loadAll();
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleDeleteCategory(id, name) {
    if (!window.confirm(`Delete category "${name}"?`)) return;
    const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (editingCategoryId === id) cancelEditCategory();
      showToast("Category deleted", "info");
      loadAll();
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between sm:pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-0.5 text-xs text-muted sm:mt-1 sm:text-sm">
            Welcome, {adminName}. Manage products, sales, orders & customers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalProduct(null)}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover sm:w-fit"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar -mx-3 mt-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors sm:text-sm ${
              activeTab === id
                ? "bg-primary text-white"
                : "border border-border bg-white text-foreground hover:bg-neutral-50"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
            {id === "queries" && (overview.stats.newQueriesCount || 0) > 0 && (
              <span
                className={`ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
                  activeTab === id
                    ? "bg-red-500 text-white"
                    : "bg-red-600 text-white"
                }`}
              >
                {overview.stats.newQueriesCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading store data...
        </div>
      ) : (
        <div className="mt-5 sm:mt-6">
          {/* OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-6">
                <div className="rounded-2xl border border-border bg-white p-4 sm:p-5">
                  <p className="text-[11px] font-medium text-muted sm:text-xs">Revenue</p>
                  <p className="mt-1.5 text-xl font-semibold text-foreground sm:text-2xl">
                    {formatPrice(overview.stats.revenue)}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-white p-4 sm:p-5">
                  <p className="text-[11px] font-medium text-muted sm:text-xs">Orders</p>
                  <p className="mt-1.5 text-xl font-semibold text-foreground sm:text-2xl">
                    {overview.stats.totalOrders}
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-700">
                    {overview.stats.pendingOrders} pending
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-white p-4 sm:p-5">
                  <p className="text-[11px] font-medium text-muted sm:text-xs">Products</p>
                  <p className="mt-1.5 text-xl font-semibold text-foreground sm:text-2xl">
                    {overview.stats.totalProducts}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("products");
                    setSaleFilter("on_sale");
                  }}
                  className="rounded-2xl border border-red-200 bg-red-50/70 p-4 text-left transition-colors hover:bg-red-50 sm:p-5"
                >
                  <p className="flex items-center gap-1 text-[11px] font-medium text-red-700 sm:text-xs">
                    <Tag className="h-3.5 w-3.5" />
                    On Sale Now
                  </p>
                  <p className="mt-1.5 text-xl font-bold text-red-700 sm:text-2xl">
                    {onSaleCount}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("queries")}
                  className="rounded-2xl border border-border bg-white p-4 text-left transition-colors hover:bg-neutral-50 sm:p-5"
                >
                  <p className="flex items-center gap-1 text-[11px] font-medium text-muted sm:text-xs">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Queries
                  </p>
                  <p className="mt-1.5 text-xl font-semibold text-foreground sm:text-2xl">
                    {overview.stats.totalQueries || 0}
                  </p>
                  {(overview.stats.newQueriesCount || 0) > 0 && (
                    <p className="mt-0.5 text-[11px] font-semibold text-red-600">
                      {overview.stats.newQueriesCount} unread
                    </p>
                  )}
                </button>
                <div className="rounded-2xl border border-border bg-white p-4 sm:p-5">
                  <p className="text-[11px] font-medium text-muted sm:text-xs">Customers</p>
                  <p className="mt-1.5 text-xl font-semibold text-foreground sm:text-2xl">
                    {overview.stats.totalCustomers}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <section className="rounded-2xl border border-border bg-white p-4 sm:p-5">
                  <h2 className="text-base font-semibold text-foreground">
                    Recent Orders
                  </h2>
                  {overview.recentOrders.length === 0 ? (
                    <p className="mt-3 text-sm text-muted">No orders placed yet.</p>
                  ) : (
                    <>
                    <ul className="mt-3 divide-y divide-border">
                      {overview.recentOrders
                        .slice(
                          (recentOrdersPage - 1) * OVERVIEW_PAGE_SIZE,
                          recentOrdersPage * OVERVIEW_PAGE_SIZE
                        )
                        .map((order) => (
                        <li key={order._id}>
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-3 text-left text-sm transition-colors hover:bg-neutral-50"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-foreground">
                                  {order.orderNumber}
                                </span>
                                <OrderStatusBadge status={order.orderStatus} />
                              </div>
                              <p className="mt-0.5 truncate text-xs text-muted">
                                {order.shippingAddress?.fullName} &middot;{" "}
                                {order.items?.length || 0} item(s)
                              </p>
                            </div>
                            <span className="shrink-0 font-semibold text-foreground">
                              {formatPrice(order.totalAmount)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <Pagination
                      page={recentOrdersPage}
                      totalItems={overview.recentOrders.length}
                      pageSize={OVERVIEW_PAGE_SIZE}
                      itemLabel="orders"
                      compact
                      onPageChange={setRecentOrdersPage}
                    />
                    </>
                  )}
                </section>

                <section className="rounded-2xl border border-border bg-white p-4 sm:p-5">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Low Stock (≤ 10)
                  </h2>
                  {overview.lowStockProducts.length === 0 ? (
                    <p className="mt-3 text-sm text-muted">
                      All products have healthy stock levels.
                    </p>
                  ) : (
                    <>
                    <ul className="mt-3 divide-y divide-border">
                      {overview.lowStockProducts
                        .slice(
                          (lowStockPage - 1) * OVERVIEW_PAGE_SIZE,
                          lowStockPage * OVERVIEW_PAGE_SIZE
                        )
                        .map((p) => (
                        <li
                          key={p._id}
                          className="flex items-center justify-between gap-3 py-3 text-sm"
                        >
                          <span className="truncate text-foreground">{p.name}</span>
                          <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            {p.stock} left
                          </span>
                        </li>
                      ))}
                    </ul>
                    <Pagination
                      page={lowStockPage}
                      totalItems={overview.lowStockProducts.length}
                      pageSize={OVERVIEW_PAGE_SIZE}
                      itemLabel="products"
                      compact
                      onPageChange={setLowStockPage}
                    />
                    </>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* PRODUCTS & SALE MANAGEMENT */}
          {activeTab === "products" && (
            <div className="space-y-4">
              {/* On Sale / Not On Sale Filter Bar */}
              <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSaleFilter("all")}
                  className={`min-h-9 shrink-0 rounded-full px-4 text-xs font-semibold transition-colors ${
                    saleFilter === "all"
                      ? "bg-primary text-white"
                      : "border border-border bg-white text-foreground"
                  }`}
                >
                  All ({products.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSaleFilter("on_sale")}
                  className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-4 text-xs font-semibold transition-colors ${
                    saleFilter === "on_sale"
                      ? "bg-red-600 text-white"
                      : "border border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  <Tag className="h-3 w-3" />
                  On Sale ({onSaleCount})
                </button>
                <button
                  type="button"
                  onClick={() => setSaleFilter("not_on_sale")}
                  className={`min-h-9 shrink-0 rounded-full px-4 text-xs font-semibold transition-colors ${
                    saleFilter === "not_on_sale"
                      ? "bg-primary text-white"
                      : "border border-border bg-white text-foreground"
                  }`}
                >
                  Not On Sale ({products.length - onSaleCount})
                </button>
              </div>

              {/* Mobile Cards */}
              <div className="space-y-3 md:hidden">
                {filteredProducts
                  .slice(
                    (productsPage - 1) * PRODUCTS_PAGE_SIZE,
                    productsPage * PRODUCTS_PAGE_SIZE
                  )
                  .map((p) => {
                  const status = getSaleStatus(p);
                  const badge = SALE_BADGE_MAP[status];
                  const summary = getProductPriceSummary(p);
                  const variants = normalizeProductSizes(p);
                  return (
                    <div
                      key={p._id}
                      className="space-y-3 rounded-2xl border border-border bg-white p-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                          {p.images?.[0] && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={normalizeImageUrl(p.images[0]) || PRODUCT_IMAGE_FALLBACK}
                              alt={p.name}
                              className="h-full w-full object-cover"
                              onError={(e) => {
                                if (!e.currentTarget.src.endsWith(PRODUCT_IMAGE_FALLBACK)) {
                                  e.currentTarget.src = PRODUCT_IMAGE_FALLBACK;
                                }
                              }}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.className}`}>
                              {badge.label}
                            </span>
                            <span className="text-[11px] uppercase text-muted">
                              {p.season || "all"}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-sm font-semibold text-foreground">
                            {p.name}
                          </p>
                          <div className="flex flex-wrap items-baseline gap-1.5 text-sm">
                            <span className={`font-bold ${status === "active" ? "text-red-600" : "text-foreground"}`}>
                              {summary.hasPriceRange
                                ? `${formatPrice(summary.minPrice)}–${formatPrice(summary.maxPrice)}`
                                : formatPrice(summary.minPrice)}
                            </span>
                            {status === "active" && (
                              <>
                                {!summary.hasPriceRange && (
                                  <span className="text-xs text-muted line-through">
                                    {formatPrice(summary.minOriginalPrice)}
                                  </span>
                                )}
                                {summary.maxDiscountPercent > 0 && (
                                  <span className="text-xs font-semibold text-emerald-700">
                                    {summary.hasPriceRange
                                      ? `Up to ${summary.maxDiscountPercent}% OFF`
                                      : `${summary.maxDiscountPercent}% OFF`}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                          <p className="text-[11px] text-muted">
                            {variants.length} size{variants.length === 1 ? "" : "s"} &middot; Stock: {summary.totalStock}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 border-t border-border pt-2.5">
                        <button
                          type="button"
                          onClick={() => handleQuickSaleToggle(p)}
                          className={`flex-1 min-h-9 rounded-full text-xs font-semibold ${
                            p.isOnSale
                              ? "border border-neutral-300 bg-white text-foreground"
                              : "bg-red-600 text-white"
                          }`}
                        >
                          {p.isOnSale ? "Turn Sale Off" : "Enable Sale"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setModalProduct(p)}
                          aria-label={`Edit ${p.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-foreground"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p._id, p.name)}
                          aria-label={`Delete ${p.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-red-200 text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-hidden rounded-2xl border border-border bg-white md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Season</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Sale Status</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredProducts
                      .slice(
                        (productsPage - 1) * PRODUCTS_PAGE_SIZE,
                        productsPage * PRODUCTS_PAGE_SIZE
                      )
                      .map((p) => {
                      const status = getSaleStatus(p);
                      const badge = SALE_BADGE_MAP[status];
                      const summary = getProductPriceSummary(p);
                      const variants = normalizeProductSizes(p);
                      return (
                        <tr key={p._id} className="hover:bg-neutral-50/70">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-12 w-10 shrink-0 overflow-hidden rounded-md bg-neutral-100">
                                {p.images?.[0] && (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={normalizeImageUrl(p.images[0]) || PRODUCT_IMAGE_FALLBACK}
                                    alt={p.name}
                                    className="h-full w-full object-cover"
                                    onError={(e) => {
                                      if (!e.currentTarget.src.endsWith(PRODUCT_IMAGE_FALLBACK)) {
                                        e.currentTarget.src = PRODUCT_IMAGE_FALLBACK;
                                      }
                                    }}
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-foreground">
                                  {p.name}
                                </p>
                                <p className="text-xs text-muted">
                                  {p.category} &middot; {variants.length} size{variants.length === 1 ? "" : "s"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 capitalize text-muted">
                            {p.season || "all"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-baseline gap-1.5">
                              <span
                                className={`font-semibold ${
                                  status === "active" ? "text-red-600" : "text-foreground"
                                }`}
                              >
                                {summary.hasPriceRange
                                  ? `${formatPrice(summary.minPrice)}–${formatPrice(summary.maxPrice)}`
                                  : formatPrice(summary.minPrice)}
                              </span>
                              {status === "active" && (
                                <>
                                  {!summary.hasPriceRange && (
                                    <span className="text-xs text-muted line-through">
                                      {formatPrice(summary.minOriginalPrice)}
                                    </span>
                                  )}
                                  {summary.maxDiscountPercent > 0 && (
                                    <span className="text-xs font-semibold text-emerald-700">
                                      ({summary.hasPriceRange
                                        ? `Up to ${summary.maxDiscountPercent}% OFF`
                                        : `${summary.maxDiscountPercent}% OFF`})
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded px-2 py-0.5 text-[11px] font-bold ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleQuickSaleToggle(p)}
                                className="text-xs font-medium text-muted underline hover:text-foreground"
                              >
                                {p.isOnSale ? "Disable" : "Enable"}
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                summary.totalStock === 0
                                  ? "bg-red-50 text-red-700"
                                  : summary.totalStock <= 10
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {summary.totalStock}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setModalProduct(p)}
                                aria-label={`Edit ${p.name}`}
                                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-neutral-100 hover:text-foreground"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p._id, p.name)}
                                aria-label={`Delete ${p.name}`}
                                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={productsPage}
                totalItems={filteredProducts.length}
                pageSize={PRODUCTS_PAGE_SIZE}
                itemLabel="products"
                onPageChange={setProductsPage}
              />
            </div>
          )}

          {/* CATEGORIES */}
          {activeTab === "categories" && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <form
                onSubmit={handleSaveCategory}
                className="h-fit space-y-4 rounded-2xl border border-border bg-white p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-foreground">
                    {editingCategoryId ? "Edit Category" : "Add Category"}
                  </h2>
                  {editingCategoryId && (
                    <button
                      type="button"
                      onClick={cancelEditCategory}
                      className="text-xs font-medium text-muted hover:text-foreground"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground">
                    Category Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="e.g. Poshak, Sweaters"
                    className="mt-1 h-11 w-full rounded-xl border border-border px-3.5 text-base focus:border-foreground focus:outline-none sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground">
                    Image URL / Google Drive URL
                  </label>
                  <input
                    type="text"
                    value={newCategoryImage}
                    onChange={(e) => setNewCategoryImage(e.target.value)}
                    placeholder="https://drive.google.com/file/d/... or https://..."
                    className="mt-1 h-11 w-full rounded-xl border border-border px-3.5 text-base focus:border-foreground focus:outline-none sm:text-sm"
                  />
                  <p className="mt-1 text-[11px] text-muted">
                    Supports direct image URLs and Google Drive sharing links (set access to &ldquo;Anyone with the link&rdquo;).
                  </p>
                  {newCategoryImage.trim() && (
                    <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-border bg-neutral-50 p-2.5">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-[#d9c496] bg-white">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={normalizeImageUrl(newCategoryImage) || PRODUCT_IMAGE_FALLBACK}
                          alt="Category preview"
                          onError={(e) => {
                            if (e.currentTarget.dataset.fallbackApplied) return;
                            e.currentTarget.dataset.fallbackApplied = "1";
                            e.currentTarget.src = PRODUCT_IMAGE_FALLBACK;
                          }}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-foreground">
                          {normalizeImageUrl(newCategoryImage)
                            ? "Preview ready"
                            : "Invalid image URL"}
                        </p>
                        <button
                          type="button"
                          onClick={() => setNewCategoryImage("")}
                          className="text-[11px] font-medium text-red-600 hover:underline"
                        >
                          Remove image
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={newCategoryDesc}
                    onChange={(e) => setNewCategoryDesc(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border px-3.5 py-2 text-base focus:border-foreground focus:outline-none sm:text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingCategory}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {savingCategory && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingCategoryId ? "Update Category" : "Create Category"}
                </button>
              </form>

              <div className="rounded-2xl border border-border bg-white p-4 sm:p-5 lg:col-span-2">
                <h2 className="text-base font-semibold text-foreground">
                  Existing Categories ({categories.length})
                </h2>
                <ul className="mt-3 divide-y divide-border">
                  {categories
                    .slice(
                      (categoriesPage - 1) * CATEGORIES_PAGE_SIZE,
                      categoriesPage * CATEGORIES_PAGE_SIZE
                    )
                    .map((cat) => (
                    <li
                      key={cat._id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-[#d9c496] bg-[#f4ebd8]">
                          {cat.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={normalizeImageUrl(cat.image) || PRODUCT_IMAGE_FALLBACK}
                              alt={cat.name}
                              onError={(e) => {
                                if (e.currentTarget.dataset.fallbackApplied) return;
                                e.currentTarget.dataset.fallbackApplied = "1";
                                e.currentTarget.src = PRODUCT_IMAGE_FALLBACK;
                              }}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted">
                              <Tags className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {cat.name}
                          </p>
                          <p className="text-xs text-muted">
                            {cat.productCount || 0} products
                            {!cat.image ? " · No image" : ""}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditCategory(cat)}
                          aria-label={`Edit ${cat.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-neutral-100 hover:text-foreground"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat._id, cat.name)}
                          aria-label={`Delete ${cat.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={categoriesPage}
                  totalItems={categories.length}
                  pageSize={CATEGORIES_PAGE_SIZE}
                  itemLabel="categories"
                  onPageChange={setCategoriesPage}
                />
              </div>
            </div>
          )}

          {/* ORDERS */}
          {activeTab === "orders" && (
            <div className="space-y-4">
              {/* Search & Filter Bar */}
              <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-3.5 sm:p-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search by Order ID, customer name, email, or phone..."
                    className="h-11 w-full rounded-xl border border-border bg-neutral-50 pl-9 pr-3 text-sm text-foreground focus:border-foreground focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setOrderStatusFilter("all")}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      orderStatusFilter === "all"
                        ? "bg-primary text-white"
                        : "bg-neutral-100 text-muted hover:text-foreground"
                    }`}
                  >
                    All ({orders.length})
                  </button>
                  {ORDER_STATUSES.map((st) => {
                    const count = orders.filter(
                      (o) => normalizeOrderStatus(o.orderStatus) === st
                    ).length;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setOrderStatusFilter(st)}
                        className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                          orderStatusFilter === st
                            ? "bg-primary text-white"
                            : "bg-neutral-100 text-muted hover:text-foreground"
                        }`}
                      >
                        {st} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mobile order cards */}
              <div className="space-y-3 md:hidden">
                {filteredOrders.length === 0 ? (
                  <div className="rounded-2xl border border-border bg-white p-8 text-center text-sm text-muted">
                    {orders.length === 0
                      ? "No orders placed yet."
                      : "No orders match your search or filter."}
                  </div>
                ) : (
                  filteredOrders
                    .slice(
                      (ordersPage - 1) * ORDERS_PAGE_SIZE,
                      ordersPage * ORDERS_PAGE_SIZE
                    )
                    .map((order) => {
                    const estText = formatDeliveryDate(order.estimatedDeliveryDate);
                    const delText = formatDeliveryDate(order.deliveredAt);
                    const status = normalizeOrderStatus(order.orderStatus);
                    return (
                      <div
                        key={order._id}
                        className="space-y-3 rounded-2xl border border-border bg-white p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="break-all text-sm font-semibold text-foreground">
                              {order.orderNumber}
                            </p>
                            <p className="text-xs text-muted">
                              {order.shippingAddress?.fullName} &middot;{" "}
                              {order.items?.length || 0} item(s)
                            </p>
                            <p className="text-[11px] text-muted">
                              {formatTrackingDateTime(order.createdAt)}
                            </p>
                          </div>
                          <span className="shrink-0 text-sm font-semibold text-foreground">
                            {formatPrice(order.totalAmount)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <OrderStatusBadge status={status} />
                          <span className="text-[11px] text-muted">
                            {order.paymentMethod} &middot; {order.paymentStatus}
                          </span>
                        </div>

                        {(delText || estText) && (
                          <p className="flex items-center gap-1.5 text-xs text-muted">
                            <Calendar className="h-3.5 w-3.5 shrink-0" />
                            {status === "Delivered" && delText
                              ? `Delivered: ${delText}`
                              : `Est. Delivery: ${estText}`}
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                        >
                          <Eye className="h-4 w-4" />
                          View & Manage Order
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop orders table */}
              <div className="hidden overflow-x-auto rounded-2xl border border-border bg-white md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-3">Order ID</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Delivery</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted">
                          {orders.length === 0
                            ? "No orders have been placed yet."
                            : "No orders match your search or filter."}
                        </td>
                      </tr>
                    ) : (
                      filteredOrders
                        .slice(
                          (ordersPage - 1) * ORDERS_PAGE_SIZE,
                          ordersPage * ORDERS_PAGE_SIZE
                        )
                        .map((order) => {
                        const status = normalizeOrderStatus(order.orderStatus);
                        const estText = formatDeliveryDate(order.estimatedDeliveryDate);
                        const delText = formatDeliveryDate(order.deliveredAt);
                        return (
                          <tr
                            key={order._id}
                            onClick={() => setSelectedOrder(order)}
                            className="cursor-pointer transition-colors hover:bg-neutral-50/80"
                          >
                            <td className="px-4 py-3 font-semibold text-foreground">
                              {order.orderNumber}
                              <p className="text-[11px] font-normal text-muted">
                                {order.items?.length || 0} item(s) &middot; {order.paymentMethod}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-foreground">
                                {order.shippingAddress?.fullName}
                              </p>
                              <p className="text-xs text-muted">
                                {order.shippingAddress?.email}
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                              {formatTrackingDateTime(order.createdAt)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                              {status === "Delivered" && delText
                                ? delText
                                : status === "Cancelled" || status === "Returned"
                                  ? "—"
                                  : estText || "Not set"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-semibold text-foreground">
                              {formatPrice(order.totalAmount)}
                            </td>
                            <td className="px-4 py-3">
                              <OrderStatusBadge status={status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedOrder(order);
                                }}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-foreground hover:bg-neutral-100"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Manage
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={ordersPage}
                totalItems={filteredOrders.length}
                pageSize={ORDERS_PAGE_SIZE}
                itemLabel="orders"
                onPageChange={setOrdersPage}
              />
            </div>
          )}

          {/* CONTACT QUERIES */}
          {activeTab === "queries" && (
            <ContactQueriesTab
              onCountsChange={({ totalQueries, newQueriesCount }) =>
                setOverview((prev) => {
                  if (
                    prev.stats.totalQueries === totalQueries &&
                    prev.stats.newQueriesCount === newQueriesCount
                  ) {
                    return prev;
                  }
                  return {
                    ...prev,
                    stats: {
                      ...prev.stats,
                      totalQueries,
                      newQueriesCount,
                    },
                  };
                })
              }
            />
          )}

          {/* CUSTOMERS */}
          {activeTab === "customers" && (
            <>
              <div className="space-y-3 md:hidden">
                {customers
                  .slice(
                    (customersPage - 1) * CUSTOMERS_PAGE_SIZE,
                    customersPage * CUSTOMERS_PAGE_SIZE
                  )
                  .map((c) => (
                  <div
                    key={c._id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-white p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{c.name}</p>
                      <p className="truncate text-xs text-muted">{c.email}</p>
                      <span className="mt-1 inline-block rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-700">
                        {c.role} &middot; {c.orderCount} orders
                      </span>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-foreground">
                      {formatPrice(c.totalSpent)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-hidden rounded-2xl border border-border bg-white md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Orders</th>
                      <th className="px-4 py-3">Total Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {customers
                      .slice(
                        (customersPage - 1) * CUSTOMERS_PAGE_SIZE,
                        customersPage * CUSTOMERS_PAGE_SIZE
                      )
                      .map((c) => (
                      <tr key={c._id} className="hover:bg-neutral-50/70">
                        <td className="px-4 py-3 font-medium text-foreground">{c.name}</td>
                        <td className="px-4 py-3 text-muted">{c.email}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              c.role === "admin"
                                ? "bg-neutral-900 text-white"
                                : "bg-neutral-100 text-neutral-700"
                            }`}
                          >
                            {c.role}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted">{c.orderCount}</td>
                        <td className="px-4 py-3 font-semibold text-foreground">
                          {formatPrice(c.totalSpent)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={customersPage}
                totalItems={customers.length}
                pageSize={CUSTOMERS_PAGE_SIZE}
                itemLabel="customers"
                onPageChange={setCustomersPage}
              />
            </>
          )}
        </div>
      )}

      {modalProduct !== undefined && (
        <ProductFormModal
          product={modalProduct}
          categories={categories}
          onClose={() => setModalProduct(undefined)}
          onSaved={() => {
            setModalProduct(undefined);
            loadAll();
          }}
        />
      )}

      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onUpdated={handleOrderUpdated}
        />
      )}
    </main>
  );
}
