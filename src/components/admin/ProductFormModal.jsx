"use client";

import { useState } from "react";
import { X, Upload, Plus, Trash2, Loader2, Tag } from "lucide-react";
import { PRODUCT_SIZES, SEASONS } from "@/lib/constants";
import {
  formatPrice,
  getDiscountPercent,
  normalizeProductSizes,
} from "@/lib/format";
import {
  PRODUCT_IMAGE_FALLBACK,
  isValidImageUrl,
  normalizeImageUrl,
} from "@/lib/image-utils";
import { useToast } from "@/context/ToastContext";

function toDateTimeLocalValue(dateValue) {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function buildInitialSizeRows(product) {
  if (product) {
    return normalizeProductSizes(product).map((v) => ({
      size: v.size,
      price: v.price ?? "",
      salePrice: v.salePrice && v.salePrice > 0 ? v.salePrice : "",
      stock: v.stock ?? 0,
    }));
  }
  return ["0", "1", "2", "3", "4"].map((size) => ({
    size,
    price: "",
    salePrice: "",
    stock: 10,
  }));
}

export default function ProductFormModal({
  product,
  categories,
  onClose,
  onSaved,
}) {
  const { showToast } = useToast();
  const isEditing = Boolean(product?._id);

  const [name, setName] = useState(product?.name || "");
  const [description, setDescription] = useState(product?.description || "");
  const [brand, setBrand] = useState(product?.brand || "Kishori Ji");
  const [category, setCategory] = useState(
    product?.category || categories?.[0]?.name || ""
  );
  const [season, setSeason] = useState(product?.season || "all");
  const [gender, setGender] = useState(product?.gender || "unisex");

  // Size-based pricing rows: [{ size, price, salePrice, stock }]
  const [sizeRows, setSizeRows] = useState(() => buildInitialSizeRows(product));
  const [customSizeName, setCustomSizeName] = useState("");

  // Sale toggle + schedule dates (salePrice is configured per-size inside sizeRows)
  const [isOnSale, setIsOnSale] = useState(Boolean(product?.isOnSale));
  const [saleStartDate, setSaleStartDate] = useState(
    toDateTimeLocalValue(product?.saleStartDate)
  );
  const [saleEndDate, setSaleEndDate] = useState(
    toDateTimeLocalValue(product?.saleEndDate)
  );

  const [colors, setColors] = useState(
    product?.colors?.length
      ? product.colors
      : [{ name: "Black", hex: "#111827" }]
  );
  const [images, setImages] = useState(
    product?.images?.length ? product.images : []
  );
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#111827");
  const [tagsText, setTagsText] = useState((product?.tags || []).join(", "));
  const [isFeatured, setIsFeatured] = useState(Boolean(product?.isFeatured));
  const [isNewArrival, setIsNewArrival] = useState(
    Boolean(product?.isNewArrival)
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function updateSizeRow(index, field, value) {
    setSizeRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  }

  function addPresetSize(sizeName) {
    if (sizeRows.some((r) => r.size.toLowerCase() === sizeName.toLowerCase())) {
      return;
    }
    const lastRow = sizeRows[sizeRows.length - 1];
    setSizeRows((prev) => [
      ...prev,
      {
        size: sizeName,
        price: lastRow?.price ?? "",
        salePrice: lastRow?.salePrice ?? "",
        stock: lastRow?.stock ?? 10,
      },
    ]);
  }

  function addCustomSize() {
    const trimmed = customSizeName.trim().toUpperCase();
    if (!trimmed) return;
    if (sizeRows.some((r) => r.size.toLowerCase() === trimmed.toLowerCase())) {
      setError(`Size "${trimmed}" is already added.`);
      return;
    }
    setError("");
    addPresetSize(trimmed);
    setCustomSizeName("");
  }

  function removeSizeRow(index) {
    setSizeRows((prev) => prev.filter((_, i) => i !== index));
  }

  function addColor() {
    if (!newColorName.trim()) return;
    setColors((prev) => [
      ...prev,
      { name: newColorName.trim(), hex: newColorHex },
    ]);
    setNewColorName("");
  }

  function addImageUrl() {
    const trimmed = newImageUrl.trim();
    if (!trimmed) return;
    if (!isValidImageUrl(trimmed)) {
      setError(
        "Enter a valid image URL (Google Drive sharing link, HTTPS URL, or /images/... path)."
      );
      return;
    }
    setError("");
    setImages((prev) => [...prev, trimmed]);
    setNewImageUrl("");
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Image upload failed.");
        return;
      }
      setImages((prev) => [...prev, data.url]);
      showToast("Image uploaded", "success");
    } catch {
      setError("Network error while uploading image.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  const totalStock = sizeRows.reduce(
    (sum, r) => sum + Math.max(0, parseInt(r.stock, 10) || 0),
    0
  );
  const validPrices = sizeRows
    .map((r) => Number(r.price))
    .filter((n) => Number.isFinite(n) && n > 0);
  const minPricePreview = validPrices.length > 0 ? Math.min(...validPrices) : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (sizeRows.length === 0) {
      setError("Add at least one size configuration.");
      return;
    }

    const cleanedSizes = [];
    const seen = new Set();

    for (const row of sizeRows) {
      const sName = String(row.size || "").trim();
      if (!sName) {
        setError("Every size row must have a size name.");
        return;
      }
      if (seen.has(sName.toLowerCase())) {
        setError(`Duplicate size "${sName}". Each size must be unique.`);
        return;
      }
      seen.add(sName.toLowerCase());

      const origPrice = Number(row.price);
      if (!Number.isFinite(origPrice) || origPrice <= 0) {
        setError(`Enter a valid positive price for size ${sName}.`);
        return;
      }

      const rawSale = row.salePrice === "" || row.salePrice === null || row.salePrice === undefined
        ? null
        : Number(row.salePrice);

      if (rawSale !== null) {
        if (!Number.isFinite(rawSale) || rawSale < 0) {
          setError(`Sale price for size ${sName} cannot be negative.`);
          return;
        }
        if (rawSale >= origPrice) {
          setError(
            `Sale price for size ${sName} must be lower than its original price (${formatPrice(origPrice)}).`
          );
          return;
        }
      }

      const stk = parseInt(row.stock, 10);
      if (Number.isNaN(stk) || stk < 0) {
        setError(`Stock for size ${sName} cannot be negative.`);
        return;
      }

      cleanedSizes.push({
        size: sName,
        price: origPrice,
        salePrice: rawSale,
        stock: stk,
      });
    }

    if (isOnSale) {
      const anyDiscount = cleanedSizes.some(
        (sv) => sv.salePrice !== null && sv.salePrice < sv.price
      );
      if (!anyDiscount) {
        setError(
          "Enter a sale price for at least one size when sale is enabled."
        );
        return;
      }
    }

    if (
      saleStartDate &&
      saleEndDate &&
      new Date(saleEndDate) < new Date(saleStartDate)
    ) {
      setError("Sale end date must be after the sale start date.");
      return;
    }

    setSaving(true);

    const minOrigPrice = Math.min(...cleanedSizes.map((s) => s.price));
    const validSales = cleanedSizes
      .filter((s) => s.salePrice !== null && s.salePrice < s.price)
      .map((s) => s.salePrice);

    const payload = {
      name,
      description,
      brand,
      category,
      season,
      gender,
      price: minOrigPrice,
      isOnSale,
      salePrice: validSales.length > 0 ? Math.min(...validSales) : null,
      saleStartDate: saleStartDate ? new Date(saleStartDate).toISOString() : null,
      saleEndDate: saleEndDate ? new Date(saleEndDate).toISOString() : null,
      stock: cleanedSizes.reduce((sum, s) => sum + s.stock, 0),
      sizes: cleanedSizes,
      colors,
      images,
      tags: tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      isFeatured,
      isNewArrival,
    };

    try {
      const res = await fetch(
        isEditing ? `/api/products/${product._id}` : "/api/products",
        {
          method: isEditing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save product.");
        setSaving(false);
        return;
      }
      showToast(isEditing ? "Product updated" : "Product added", "success");
      onSaved();
    } catch {
      setError("Network error while saving product.");
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1 h-11 w-full rounded-xl border border-border bg-white px-3.5 text-base focus:border-foreground focus:outline-none sm:text-sm";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-6">
      <div
        className="flex h-[100dvh] w-full max-w-3xl flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[92vh] sm:rounded-2xl"
        style={{
          paddingTop: "env(safe-area-inset-top)",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5 sm:px-5 sm:py-4">
          <h2 className="text-lg font-semibold text-foreground">
            {isEditing ? "Edit Product" : "Add New Product"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-neutral-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-foreground">
                Product Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-foreground">
                Description
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border px-3.5 py-2.5 text-base focus:border-foreground focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          {/* SALE TOGGLE & SCHEDULE */}
          <div className="rounded-2xl border border-border bg-neutral-50/80 p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-100 text-red-600">
                  <Tag className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Enable Sale
                  </p>
                  <p className="text-xs text-muted">
                    When ON, enter individual Sale Prices in the size table below
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isOnSale}
                aria-label="Enable Sale"
                onClick={() => setIsOnSale((v) => !v)}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  isOnSale ? "bg-red-600" : "bg-neutral-300"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    isOnSale ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {isOnSale && (
              <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-foreground">
                    Sale Start Date (optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={saleStartDate}
                    onChange={(e) => setSaleStartDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground">
                    Sale End Date (optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={saleEndDate}
                    onChange={(e) => setSaleEndDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            )}
          </div>

          {/* DYNAMIC SIZE-BASED PRICING & STOCK BUILDER */}
          <div className="rounded-2xl border border-border bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Size-Based Pricing &amp; Stock
                </h3>
                <p className="text-xs text-muted">
                  Starting from{" "}
                  <strong className="text-foreground">
                    {minPricePreview > 0 ? formatPrice(minPricePreview) : "—"}
                  </strong>{" "}
                  &middot; Total stock:{" "}
                  <strong className="text-foreground">{totalStock}</strong>
                </p>
              </div>
            </div>

            {/* Quick-add preset size pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {PRODUCT_SIZES.map((s) => {
                const exists = sizeRows.some(
                  (r) => r.size.toLowerCase() === s.toLowerCase()
                );
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={exists}
                    onClick={() => addPresetSize(s)}
                    className={`min-h-8 rounded-full border px-3 text-xs font-semibold transition-colors ${
                      exists
                        ? "border-border bg-neutral-100 text-muted opacity-50"
                        : "border-primary bg-white text-primary hover:bg-primary hover:text-white"
                    }`}
                  >
                    + {s}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setSizeRows((prev) => {
                    const existingSet = new Set(
                      prev.map((r) => r.size.toLowerCase())
                    );
                    const additions = PRODUCT_SIZES.filter(
                      (s) => !existingSet.has(s.toLowerCase())
                    ).map((s) => ({
                      size: s,
                      price: prev[0]?.price ?? "",
                      salePrice: "",
                      stock: prev[0]?.stock ?? 10,
                    }));
                    return [...prev, ...additions];
                  });
                }}
                className="min-h-8 rounded-full border border-[#d9c496] bg-[#f4ebd8] px-3 text-xs font-semibold text-primary hover:bg-[#eadcc0]"
              >
                + All Sizes
              </button>

              <div className="ml-1 flex items-center gap-1">
                <input
                  type="text"
                  placeholder="Custom (e.g. 10)"
                  value={customSizeName}
                  onChange={(e) => setCustomSizeName(e.target.value)}
                  className="h-8 w-32 rounded-full border border-border px-3 text-xs focus:border-foreground focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addCustomSize}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-primary px-3 text-xs font-medium text-white hover:bg-primary-hover"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Size configuration rows */}
            {sizeRows.length === 0 ? (
              <p className="rounded-xl bg-neutral-50 py-6 text-center text-xs text-muted">
                No sizes configured yet. Tap a size pill above to add one.
              </p>
            ) : (
              <div className="space-y-2">
                {sizeRows.map((row, idx) => {
                  const orig = Number(row.price);
                  const sale = row.salePrice === "" ? NaN : Number(row.salePrice);
                  const pct =
                    isOnSale &&
                    Number.isFinite(orig) &&
                    Number.isFinite(sale) &&
                    sale >= 0 &&
                    sale < orig
                      ? getDiscountPercent(orig, sale)
                      : 0;

                  return (
                    <div
                      key={`${row.size}-${idx}`}
                      className="space-y-2 rounded-xl border border-border bg-neutral-50/70 p-3 sm:grid sm:grid-cols-12 sm:items-end sm:gap-2 sm:space-y-0"
                    >
                      <div className="flex items-center justify-between sm:col-span-2 sm:block">
                        <label className="text-[10px] font-semibold uppercase text-muted sm:block">
                          Size
                        </label>
                        <div className="flex items-center gap-2 sm:mt-1">
                          <span className="flex h-9 min-w-12 items-center justify-center rounded-lg bg-primary px-3 text-xs font-bold text-white sm:h-10 sm:w-full">
                            {row.size}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeSizeRow(idx)}
                            aria-label={`Remove size ${row.size}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 sm:hidden"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className={`grid gap-2 ${isOnSale ? "grid-cols-2" : "grid-cols-2"} sm:contents`}>
                        <div className={isOnSale ? "sm:col-span-3" : "sm:col-span-5"}>
                          <label className="block text-[10px] font-semibold uppercase text-muted">
                            Price (₹)
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            required
                            value={row.price}
                            onChange={(e) => updateSizeRow(idx, "price", e.target.value)}
                            placeholder="e.g. 999"
                            className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-2.5 text-base focus:border-foreground focus:outline-none sm:text-sm"
                          />
                        </div>

                        {isOnSale && (
                          <div className="sm:col-span-4">
                            <label className="flex items-center justify-between text-[10px] font-semibold uppercase text-muted">
                              <span>Sale (₹)</span>
                              {pct > 0 && (
                                <span className="font-bold text-emerald-700">
                                  -{pct}%
                                </span>
                              )}
                            </label>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              value={row.salePrice}
                              onChange={(e) =>
                                updateSizeRow(idx, "salePrice", e.target.value)
                              }
                              placeholder="Optional"
                              className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-2.5 text-base focus:border-foreground focus:outline-none sm:text-sm"
                            />
                          </div>
                        )}

                        <div className={isOnSale ? "col-span-2 sm:col-span-2" : "sm:col-span-4"}>
                          <label className="block text-[10px] font-semibold uppercase text-muted">
                            Stock
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            required
                            value={row.stock}
                            onChange={(e) => updateSizeRow(idx, "stock", e.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-2.5 text-base focus:border-foreground focus:outline-none sm:text-sm"
                          />
                        </div>
                      </div>

                      <div className="hidden justify-end sm:col-span-1 sm:flex">
                        <button
                          type="button"
                          onClick={() => removeSizeRow(idx)}
                          aria-label={`Remove size ${row.size}`}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-foreground">
                Collection / Season
              </label>
              <select
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                className={inputClass}
              >
                {SEASONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              >
                {categories.map((cat) => (
                  <option key={cat._id || cat.name} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground">
                Brand
              </label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground">
                Gender
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className={inputClass}
              >
                <option value="unisex">Unisex</option>
                <option value="men">Men</option>
                <option value="women">Women</option>
              </select>
            </div>
          </div>

          {/* Colors */}
          <div>
            <p className="text-sm font-medium text-foreground">Colors</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {colors.map((c, idx) => (
                <span
                  key={`${c.name}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-neutral-50 px-3 py-1 text-xs font-medium"
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: c.hex }}
                  />
                  {c.name}
                  <button
                    type="button"
                    onClick={() =>
                      setColors((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="ml-1 text-muted hover:text-red-600"
                    aria-label={`Remove color ${c.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Color name (e.g. Olive)"
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
                className="h-10 flex-1 min-w-[140px] rounded-xl border border-border px-3 text-base focus:border-foreground focus:outline-none sm:text-xs"
              />
              <input
                type="color"
                value={newColorHex}
                onChange={(e) => setNewColorHex(e.target.value)}
                className="h-10 w-12 cursor-pointer rounded-xl border border-border bg-white p-1"
              />
              <button
                type="button"
                onClick={addColor}
                className="inline-flex h-10 items-center gap-1 rounded-xl border border-border px-3 text-xs font-medium hover:bg-neutral-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Color
              </button>
            </div>
          </div>

          {/* Images */}
          <div>
            <p className="text-sm font-medium text-foreground">Product Images</p>
            <p className="mt-0.5 text-xs text-muted">
              Supports Google Drive sharing links (set sharing to &ldquo;Anyone with the link&rdquo;), HTTPS URLs, or file uploads.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {images.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="relative h-20 w-16 overflow-hidden rounded-lg border border-border bg-neutral-100"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={normalizeImageUrl(url) || PRODUCT_IMAGE_FALLBACK}
                    alt={`Product ${idx + 1}`}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      if (!e.currentTarget.src.endsWith(PRODUCT_IMAGE_FALLBACK)) {
                        e.currentTarget.src = PRODUCT_IMAGE_FALLBACK;
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setImages((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
                    aria-label="Remove image"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                placeholder="Paste Google Drive share link, HTTPS URL, or /images/..."
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                className="h-10 flex-1 rounded-xl border border-border px-3 text-base focus:border-foreground focus:outline-none sm:text-xs"
              />
              <button
                type="button"
                onClick={addImageUrl}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-border px-3 text-xs font-medium hover:bg-neutral-50"
              >
                Add URL
              </button>
              <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-neutral-900 px-3 text-xs font-medium text-white hover:bg-neutral-800">
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                Upload File
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground">
              Search Keywords (comma-separated)
            </label>
            <input
              type="text"
              placeholder="winter, hoodie, fleece, cotton"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-neutral-900"
              />
              Featured
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={isNewArrival}
                onChange={(e) => setIsNewArrival(e.target.checked)}
                className="h-4 w-4 accent-neutral-900"
              />
              New Arrival
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-full border border-border px-5 text-sm font-medium text-foreground hover:bg-neutral-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? "Save Changes" : "Create Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
