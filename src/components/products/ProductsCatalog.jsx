"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X, SearchX, ArrowUpDown, Tag } from "lucide-react";
import { PRICE_RANGES, PRODUCT_SIZES } from "@/lib/constants";
import ProductCard from "@/components/products/ProductCard";
import ProductSkeleton from "@/components/products/ProductSkeleton";

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Popular" },
  { value: "price_asc", label: "Price: Low–High" },
  { value: "price_desc", label: "Price: High–Low" },
];

export default function ProductsCatalog() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const q = searchParams.get("q") || "";
  const season = (searchParams.get("season") || "").toLowerCase();
  const sale = (searchParams.get("sale") || "").toLowerCase();
  const category = searchParams.get("category") || "all";
  const brand = searchParams.get("brand") || "all";
  const size = searchParams.get("size") || "all";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const sort = searchParams.get("sort") || "newest";
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [facets, setFacets] = useState({ brands: [], categories: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileFiltersOpen]);

  const updateParams = useCallback(
    (updates) => {
      const next = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (!value || value === "all") {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      });
      if (!("page" in updates)) next.delete("page");
      const queryStr = next.toString();
      router.push(queryStr ? `/products?${queryStr}` : "/products", {
        scroll: false,
      });
    },
    [router, searchParams]
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");

    const params = new URLSearchParams(searchParams.toString());
    if (!params.get("limit")) params.set("limit", "12");

    fetch(`/api/products?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load products.");
        setProducts(data.products || []);
        setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
        setFacets(data.facets || { brands: [], categories: [] });
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(err.message || "Could not load products.");
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [searchParams]);

  const activeFilterChips = [];
  if (q) activeFilterChips.push({ label: `"${q}"`, key: "q" });
  if (season === "winter") activeFilterChips.push({ label: "Winter", key: "season" });
  if (season === "summer") activeFilterChips.push({ label: "Summer", key: "season" });
  if (sale === "true") activeFilterChips.push({ label: "On Sale", key: "sale" });
  if (category !== "all") activeFilterChips.push({ label: category, key: "category" });
  if (brand !== "all") activeFilterChips.push({ label: brand, key: "brand" });
  if (size !== "all") activeFilterChips.push({ label: `Size ${size}`, key: "size" });
  if (minPrice || maxPrice) {
    activeFilterChips.push({
      label: `₹${minPrice || 0}–${maxPrice ? `₹${maxPrice}` : "Max"}`,
      key: "price",
    });
  }

  function clearChip(key) {
    if (key === "price") updateParams({ minPrice: "", maxPrice: "" });
    else updateParams({ [key]: "" });
  }

  function clearAll() {
    router.push("/products");
  }

  const pageTitle = q
    ? `Results for "${q}"`
    : season === "winter"
    ? "Winter Collection"
    : season === "summer"
    ? "Summer Collection"
    : sale === "true"
    ? "Sale Items"
    : category !== "all"
    ? category
    : "Shop All";

  const FilterPanel = (
    <div className="space-y-6">
      {/* On Sale quick filter */}
      <div>
        <button
          type="button"
          onClick={() => updateParams({ sale: sale === "true" ? "" : "true" })}
          className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors ${
            sale === "true"
              ? "border-red-600 bg-red-600 text-white"
              : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
          }`}
        >
          <Tag className="h-4 w-4" />
          On Sale Only
        </button>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Category
        </h3>
        <div className="mt-2.5 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
          <button
            type="button"
            onClick={() => updateParams({ category: "all" })}
            className={`min-h-10 rounded-full border px-4 text-sm transition-colors lg:rounded-lg lg:border-0 lg:px-3 lg:text-left ${
              category === "all"
                ? "border-primary bg-primary font-medium text-white"
                : "border-border bg-white text-foreground hover:bg-neutral-100"
            }`}
          >
            All Categories
          </button>
          {facets.categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => updateParams({ category: cat })}
              className={`min-h-10 rounded-full border px-4 text-sm transition-colors lg:rounded-lg lg:border-0 lg:px-3 lg:text-left ${
                category.toLowerCase() === cat.toLowerCase()
                  ? "border-primary bg-primary font-medium text-white"
                  : "border-border bg-white text-foreground hover:bg-neutral-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Size
        </h3>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => updateParams({ size: "all" })}
            className={`min-h-9 rounded-lg border px-3 text-xs font-medium transition-colors sm:min-h-10 sm:text-sm ${
              size === "all"
                ? "border-primary bg-primary text-white"
                : "border-border bg-white text-foreground hover:border-foreground"
            }`}
          >
            All
          </button>
          {PRODUCT_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => updateParams({ size: s })}
              className={`min-h-9 min-w-10 rounded-lg border px-2.5 text-xs font-medium transition-colors sm:min-h-10 sm:text-sm ${
                size.toUpperCase() === s
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-white text-foreground hover:border-foreground"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Price Range
        </h3>
        <div className="mt-2.5 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
          {PRICE_RANGES.map((preset) => {
            const active =
              (minPrice || "") === preset.min && (maxPrice || "") === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  updateParams({ minPrice: preset.min, maxPrice: preset.max })
                }
                className={`min-h-10 rounded-full border px-4 text-sm transition-colors lg:rounded-lg lg:border-0 lg:px-3 lg:text-left ${
                  active
                    ? "border-primary bg-primary font-medium text-white"
                    : "border-border bg-white text-foreground hover:bg-neutral-100"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {facets.brands.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Brand
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            <button
              type="button"
              onClick={() => updateParams({ brand: "all" })}
              className={`min-h-10 rounded-full border px-4 text-sm transition-colors lg:rounded-lg lg:border-0 lg:px-3 lg:text-left ${
                brand === "all"
                  ? "border-primary bg-primary font-medium text-white"
                  : "border-border bg-white text-foreground hover:bg-neutral-100"
              }`}
            >
              All Brands
            </button>
            {facets.brands.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => updateParams({ brand: b })}
                className={`min-h-10 rounded-full border px-4 text-sm transition-colors lg:rounded-lg lg:border-0 lg:px-3 lg:text-left ${
                  brand.toLowerCase() === b.toLowerCase()
                    ? "border-primary bg-primary font-medium text-white"
                    : "border-border bg-white text-foreground hover:bg-neutral-100"
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl pb-8">
      {/* Mobile sticky Filter | Sort bar */}
      <div className="sticky top-14 z-30 grid grid-cols-2 divide-x divide-border border-b border-border bg-white/95 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          className="flex h-12 items-center justify-center gap-2 text-sm font-medium text-foreground active:bg-neutral-100"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filter
          {activeFilterChips.length > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold text-white">
              {activeFilterChips.length}
            </span>
          )}
        </button>

        <div className="relative flex h-12 items-center justify-center">
          <ArrowUpDown className="pointer-events-none mr-1.5 h-4 w-4 text-foreground" />
          <label className="sr-only" htmlFor="mobile-sort-select">
            Sort products
          </label>
          <select
            id="mobile-sort-select"
            value={sort}
            onChange={(e) => updateParams({ sort: e.target.value })}
            className="h-full bg-transparent pr-2 text-sm font-medium text-foreground focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="px-3 pt-4 sm:px-6 sm:pt-8 lg:px-8">
        <div className="flex items-end justify-between gap-4 lg:border-b lg:border-border lg:pb-5">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {pageTitle}
            </h1>
            <p className="mt-0.5 text-xs text-muted sm:mt-1 sm:text-sm">
              {loading
                ? "Loading..."
                : `${pagination.total} ${pagination.total === 1 ? "item" : "items"}`}
            </p>
          </div>

          <div className="hidden lg:block">
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => updateParams({ sort: e.target.value })}
              className="min-h-11 rounded-lg border border-border bg-white px-3.5 text-sm font-medium text-foreground focus:border-foreground focus:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mobile Quick Filter Pills (On Sale + Categories) */}
        <div className="no-scrollbar -mx-3 mt-3 flex gap-2 overflow-x-auto px-3 pb-1 lg:hidden">
          <button
            type="button"
            onClick={() => updateParams({ sale: sale === "true" ? "" : "true" })}
            className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
              sale === "true"
                ? "border-red-600 bg-red-600 text-white"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            <Tag className="h-3 w-3" />
            On Sale
          </button>
          <button
            type="button"
            onClick={() => updateParams({ category: "all" })}
            className={`min-h-9 shrink-0 rounded-full border px-4 text-xs font-medium ${
              category === "all"
                ? "border-primary bg-primary text-white"
                : "border-border bg-white text-foreground"
            }`}
          >
            All
          </button>
          {facets.categories.map((cat) => (
            <button
              key={`pill-${cat}`}
              type="button"
              onClick={() => updateParams({ category: cat })}
              className={`min-h-9 shrink-0 rounded-full border px-4 text-xs font-medium ${
                category.toLowerCase() === cat.toLowerCase()
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-white text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {activeFilterChips.length > 0 && (
          <div className="no-scrollbar mt-3 flex items-center gap-2 overflow-x-auto pb-1">
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => clearChip(chip.key)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground"
              >
                {chip.label}
                <X className="h-3.5 w-3.5 text-muted" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAll}
              className="shrink-0 px-1 text-xs font-medium text-muted underline"
            >
              Clear all
            </button>
          </div>
        )}

        <div className="mt-4 flex gap-8 lg:mt-6">
          <aside className="hidden w-60 shrink-0 lg:block">
            <div className="sticky top-24 rounded-2xl border border-border bg-white p-5">
              {FilterPanel}
              {activeFilterChips.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="mt-5 min-h-10 w-full rounded-lg border border-border text-sm font-medium text-foreground hover:bg-neutral-100"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            {error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-800">
                {error}
              </div>
            ) : loading ? (
              <ProductSkeleton count={8} />
            ) : products.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-white px-6 py-14 text-center">
                <SearchX className="h-10 w-10 text-muted" />
                <h2 className="mt-4 text-lg font-semibold text-foreground">
                  No products found
                </h2>
                <p className="mt-1.5 max-w-sm text-sm text-muted">
                  Try clearing a filter or browsing all collections.
                </p>
                <button
                  type="button"
                  onClick={clearAll}
                  className="mt-6 inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-white"
                >
                  Show All Clothing
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2.5 sm:gap-5 md:grid-cols-3">
                  {products.map((product) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>

                {pagination.totalPages > 1 && (
                  <div className="mt-8 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => updateParams({ page: page - 1 })}
                      className="min-h-11 rounded-full border border-border bg-white px-5 text-sm font-medium text-foreground disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="text-xs font-medium text-muted sm:text-sm">
                      {pagination.page} / {pagination.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= pagination.totalPages}
                      onClick={() => updateParams({ page: page + 1 })}
                      className="min-h-11 rounded-full border border-border bg-white px-5 text-sm font-medium text-foreground disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile bottom-sheet Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div
            className="fixed inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-3xl bg-white shadow-2xl"
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
          >
            <div className="flex flex-col items-center border-b border-border px-5 pb-3 pt-2.5">
              <span className="h-1 w-10 rounded-full bg-neutral-300" />
              <div className="mt-2.5 flex w-full items-center justify-between">
                <h2 className="text-base font-semibold text-foreground">
                  Filter Products
                </h2>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="flex h-9 w-9 items-center justify-center rounded-full active:bg-neutral-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-5">
              {FilterPanel}
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-border bg-white px-5 py-3.5">
              <button
                type="button"
                onClick={() => {
                  clearAll();
                  setMobileFiltersOpen(false);
                }}
                className="min-h-12 rounded-full border border-border text-sm font-semibold text-foreground"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="min-h-12 rounded-full bg-primary text-sm font-semibold text-white"
              >
                Show {pagination.total} Items
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
