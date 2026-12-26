import { SITE_CONFIG } from "@/lib/constants";

export function formatPrice(amount) {
  const value = Number(amount) || 0;
  return `${SITE_CONFIG.currencySymbol}${value.toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  })}`;
}

/**
 * Returns the numeric sale price value from an object if set and valid.
 */
export function getRawSalePrice(obj) {
  if (!obj) return null;
  if (typeof obj.salePrice === "number" && Number.isFinite(obj.salePrice) && obj.salePrice > 0) {
    return obj.salePrice;
  }
  return null;
}

/**
 * Checks whether the product's sale toggle and optional date window are active.
 */
export function isSaleScheduleActive(product, now = new Date()) {
  if (!product || !product.isOnSale) return false;

  const currentMs = now instanceof Date ? now.getTime() : new Date(now).getTime();

  if (product.saleStartDate) {
    const startMs = new Date(product.saleStartDate).getTime();
    if (!Number.isNaN(startMs) && currentMs < startMs) return false;
  }

  if (product.saleEndDate) {
    const endMs = new Date(product.saleEndDate).getTime();
    if (!Number.isNaN(endMs) && currentMs > endMs) return false;
  }

  return true;
}

/**
 * Normalizes product.sizes into structured variant objects while staying
 * 100% compatible with legacy MongoDB products storing string arrays (["S","M"]).
 */
export function normalizeProductSizes(product) {
  if (!product) return [];

  const fallbackPrice = Math.max(0, Number(product.price) || 0);
  const fallbackSale = getRawSalePrice(product);
  const fallbackStock = Math.max(0, parseInt(product.stock ?? 0, 10) || 0);

  const rawSizes = Array.isArray(product.sizes) ? product.sizes : [];
  if (rawSizes.length === 0) {
    return [
      {
        size: "Standard",
        price: fallbackPrice,
        salePrice: fallbackSale,
        stock: fallbackStock,
        isLegacy: true,
      },
    ];
  }

  return rawSizes
    .map((entry) => {
      if (typeof entry === "string") {
        const label = entry.trim();
        if (!label) return null;
        return {
          size: label,
          price: fallbackPrice,
          salePrice: fallbackSale,
          stock: fallbackStock,
          isLegacy: true,
        };
      }
      if (entry && typeof entry === "object" && entry.size) {
        const price = Math.max(0, Number(entry.price ?? fallbackPrice) || 0);
        const salePrice =
          entry.salePrice === null || entry.salePrice === undefined || entry.salePrice === ""
            ? null
            : Math.max(0, Number(entry.salePrice));
        const stock = Math.max(0, parseInt(entry.stock ?? 0, 10) || 0);
        return {
          size: String(entry.size).trim(),
          price,
          salePrice: Number.isFinite(salePrice) ? salePrice : null,
          stock,
          isLegacy: false,
        };
      }
      return null;
    })
    .filter(Boolean);
}

export function isStructuredSizesProduct(product) {
  return (
    Array.isArray(product?.sizes) &&
    product.sizes.length > 0 &&
    typeof product.sizes[0] === "object" &&
    product.sizes[0] !== null &&
    Boolean(product.sizes[0].size)
  );
}

export function getDiscountPercent(originalPrice, salePrice) {
  const orig = Number(originalPrice);
  const sale = Number(salePrice);
  if (
    !Number.isFinite(orig) ||
    !Number.isFinite(sale) ||
    orig <= 0 ||
    sale < 0 ||
    sale >= orig
  ) {
    return 0;
  }
  return Math.round(((orig - sale) / orig) * 100);
}

/**
 * Returns exact server-safe pricing & stock details for a specific product size.
 */
export function getVariantPricing(product, selectedSize, now = new Date()) {
  const variants = normalizeProductSizes(product);
  const target = String(selectedSize || "").trim().toLowerCase();
  const variant =
    variants.find((v) => v.size.toLowerCase() === target) || variants[0] || null;

  if (!variant) {
    const fallback = Math.max(0, Number(product?.price) || 0);
    return {
      variant: null,
      size: selectedSize || "",
      originalPrice: fallback,
      effectivePrice: fallback,
      salePrice: null,
      isOnSale: false,
      discountPercent: 0,
      stock: 0,
      matched: false,
    };
  }

  const matched = Boolean(target) && variant.size.toLowerCase() === target;
  const scheduleActive = isSaleScheduleActive(product, now);
  const rawSale = getRawSalePrice(variant);
  const variantSaleActive =
    scheduleActive && rawSale !== null && rawSale >= 0 && rawSale < variant.price;

  return {
    variant,
    size: variant.size,
    originalPrice: variant.price,
    effectivePrice: variantSaleActive ? rawSale : variant.price,
    salePrice: variantSaleActive ? rawSale : null,
    isOnSale: variantSaleActive,
    discountPercent: variantSaleActive
      ? getDiscountPercent(variant.price, rawSale)
      : 0,
    stock: variant.stock,
    matched,
  };
}

/**
 * Summarizes price range, sale state, max discount, and total stock across all sizes.
 */
export function getProductPriceSummary(product, now = new Date()) {
  const variants = normalizeProductSizes(product);
  if (variants.length === 0) {
    const p = Math.max(0, Number(product?.price) || 0);
    return {
      minPrice: p,
      maxPrice: p,
      minOriginalPrice: p,
      maxOriginalPrice: p,
      hasPriceRange: false,
      anyOnSale: false,
      maxDiscountPercent: 0,
      totalStock: 0,
    };
  }

  const scheduleActive = isSaleScheduleActive(product, now);
  let minPrice = Infinity;
  let maxPrice = -Infinity;
  let minOriginalPrice = Infinity;
  let maxOriginalPrice = -Infinity;
  let anyOnSale = false;
  let maxDiscountPercent = 0;
  let totalStock = 0;

  const structured = isStructuredSizesProduct(product);

  for (const v of variants) {
    const rawSale = getRawSalePrice(v);
    const active = scheduleActive && rawSale !== null && rawSale > 0 && rawSale < v.price;
    const eff = active ? rawSale : v.price;

    if (eff < minPrice) minPrice = eff;
    if (eff > maxPrice) maxPrice = eff;
    if (v.price < minOriginalPrice) minOriginalPrice = v.price;
    if (v.price > maxOriginalPrice) maxOriginalPrice = v.price;

    if (active) {
      anyOnSale = true;
      const pct = getDiscountPercent(v.price, rawSale);
      if (pct > maxDiscountPercent) maxDiscountPercent = pct;
    }

    if (structured) {
      totalStock += v.stock;
    }
  }

  if (!structured) {
    totalStock = Math.max(0, parseInt(product?.stock ?? 0, 10) || 0);
  }

  return {
    minPrice: Number.isFinite(minPrice) ? minPrice : 0,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : 0,
    minOriginalPrice: Number.isFinite(minOriginalPrice) ? minOriginalPrice : 0,
    maxOriginalPrice: Number.isFinite(maxOriginalPrice) ? maxOriginalPrice : 0,
    hasPriceRange: minPrice !== maxPrice,
    anyOnSale,
    maxDiscountPercent,
    totalStock,
  };
}

/**
 * Checks whether a product has ANY active sale (either product-level or size-level).
 */
export function isProductSaleActive(product, now = new Date()) {
  return getProductPriceSummary(product, now).anyOnSale;
}

/**
 * Returns human-friendly sale lifecycle state for Admin dashboard display:
 * "active" | "scheduled" | "expired" | "off"
 */
export function getSaleStatus(product, now = new Date()) {
  if (!product || !product.isOnSale) return "off";

  const variants = normalizeProductSizes(product);
  const hasValidDiscount = variants.some((v) => {
    const sp = getRawSalePrice(v);
    return sp !== null && sp > 0 && sp < v.price;
  });

  if (!hasValidDiscount) return "off";

  const currentMs = now instanceof Date ? now.getTime() : new Date(now).getTime();

  if (product.saleStartDate) {
    const startMs = new Date(product.saleStartDate).getTime();
    if (!Number.isNaN(startMs) && currentMs < startMs) return "scheduled";
  }

  if (product.saleEndDate) {
    const endMs = new Date(product.saleEndDate).getTime();
    if (!Number.isNaN(endMs) && currentMs > endMs) return "expired";
  }

  return "active";
}

export function getEffectivePrice(product, now = new Date()) {
  return getProductPriceSummary(product, now).minPrice;
}

export function getProductDiscountPercent(product, now = new Date()) {
  return getProductPriceSummary(product, now).maxDiscountPercent;
}

export function calculateOrderTotals(subtotal) {
  const cleanSubtotal = Math.max(0, Math.round(Number(subtotal) || 0));
  const deliveryCharge =
    cleanSubtotal === 0 || cleanSubtotal >= SITE_CONFIG.freeShippingThreshold
      ? 0
      : SITE_CONFIG.standardDeliveryCharge;
  return {
    subtotal: cleanSubtotal,
    deliveryCharge,
    totalAmount: cleanSubtotal + deliveryCharge,
    freeShippingRemaining: Math.max(
      0,
      SITE_CONFIG.freeShippingThreshold - cleanSubtotal
    ),
  };
}

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function escapeRegex(text) {
  return String(text || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `KT-${datePart}-${randomPart}`;
}

export function serializeDoc(doc) {
  return JSON.parse(JSON.stringify(doc));
}
