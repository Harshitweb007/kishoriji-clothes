"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Minus,
  Plus,
  Check,
  ArrowLeft,
  Truck,
  RefreshCw,
  ShieldCheck,
  Loader2,
  CalendarClock,
} from "lucide-react";
import {
  formatPrice,
  getProductPriceSummary,
  getVariantPricing,
  normalizeProductSizes,
} from "@/lib/format";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import ProductCard from "@/components/products/ProductCard";
import ProductImage from "@/components/ui/ProductImage";

export default function ProductDetailsClient({ product, related }) {
  const router = useRouter();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const carouselRef = useRef(null);

  const images =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : [];
  const colors =
    Array.isArray(product.colors) && product.colors.length > 0
      ? product.colors
      : [{ name: "Standard", hex: "#111827" }];

  const summary = useMemo(() => getProductPriceSummary(product), [product]);
  const sizeVariants = useMemo(
    () =>
      normalizeProductSizes(product).map((v) => ({
        ...v,
        pricing: getVariantPricing(product, v.size),
      })),
    [product]
  );

  // If sizes have distinct prices, start unselected ("Select a size") as requested;
  // otherwise auto-select the first in-stock size for fast single-price shopping.
  const hasMultiplePrices = useMemo(() => {
    const unique = new Set(sizeVariants.map((v) => v.pricing.effectivePrice));
    return unique.size > 1;
  }, [sizeVariants]);

  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState(() => {
    if (hasMultiplePrices) return "";
    const firstAvail = sizeVariants.find((v) => v.stock > 0);
    return firstAvail?.size || sizeVariants[0]?.size || "";
  });
  const [selectedColor, setSelectedColor] = useState(colors[0].name);
  const [quantity, setQuantity] = useState(1);
  const [sizeError, setSizeError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);

  const selectedVariant = useMemo(() => {
    if (!selectedSize) return null;
    return sizeVariants.find((v) => v.size === selectedSize) || null;
  }, [selectedSize, sizeVariants]);

  // Clamp quantity whenever the customer switches to a size with lower stock
  useEffect(() => {
    if (selectedVariant) {
      setQuantity((q) => {
        if (selectedVariant.stock <= 0) return 1;
        return Math.min(q, selectedVariant.stock);
      });
    }
  }, [selectedVariant]);

  const maxStock = selectedVariant
    ? Math.max(0, Number(selectedVariant.stock) || 0)
    : summary.totalStock;
  const allOutOfStock = summary.totalStock <= 0;
  const currentOutOfStock = selectedVariant ? maxStock === 0 : allOutOfStock;

  const displayOnSale = selectedVariant
    ? selectedVariant.pricing.isOnSale
    : summary.anyOnSale;
  const displayEffectivePrice = selectedVariant
    ? selectedVariant.pricing.effectivePrice
    : summary.minPrice;
  const displayOriginalPrice = selectedVariant
    ? selectedVariant.pricing.originalPrice
    : summary.minOriginalPrice;
  const displayDiscountPercent = selectedVariant
    ? selectedVariant.pricing.discountPercent
    : summary.maxDiscountPercent;

  function handleMobileScroll() {
    const el = carouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== selectedImage && idx >= 0 && idx < images.length) {
      setSelectedImage(idx);
    }
  }

  function ensureSizeSelected() {
    if (!selectedSize) {
      setSizeError("Please select a size to continue.");
      showToast("Please select a size first", "info");
      return false;
    }
    if (selectedVariant && selectedVariant.stock <= 0) {
      setSizeError(`Size ${selectedSize} is currently out of stock.`);
      return false;
    }
    setSizeError("");
    return true;
  }

  async function handleAddToCart() {
    if (allOutOfStock || submitting) return;
    if (!ensureSizeSelected()) return;
    setSubmitting(true);
    await addToCart({
      productId: product._id,
      quantity,
      selectedSize,
      selectedColor,
    });
    setSubmitting(false);
  }

  async function handleBuyNow() {
    if (allOutOfStock || buyingNow) return;
    if (!ensureSizeSelected()) return;
    setBuyingNow(true);
    const result = await addToCart({
      productId: product._id,
      quantity,
      selectedSize,
      selectedColor,
      silent: true,
    });
    setBuyingNow(false);
    if (result.ok) {
      router.push("/checkout");
    }
  }

  const backHref =
    product.season === "winter"
      ? "/products?season=winter"
      : product.season === "summer"
      ? "/products?season=summer"
      : "/products";

  return (
    <div className="mx-auto max-w-7xl pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
      <div className="px-3 pt-3 sm:px-0 sm:pt-0">
        <Link
          href={backHref}
          className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to{" "}
          {product.season === "winter"
            ? "Winter"
            : product.season === "summer"
            ? "Summer"
            : "Shop All"}
        </Link>
      </div>

      <div className="mt-2 grid grid-cols-1 gap-5 sm:mt-5 lg:grid-cols-2 lg:gap-12">
        {/* Mobile Swipeable Snap Gallery */}
        <div className="relative lg:hidden">
          <div
            ref={carouselRef}
            onScroll={handleMobileScroll}
            className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto bg-neutral-100"
          >
            {images.length > 0 ? (
              images.map((img, idx) => (
                <div
                  key={`${img}-${idx}`}
                  className="relative aspect-[3/4] w-full shrink-0 snap-center"
                >
                  <ProductImage
                    src={img}
                    alt={`${product.name} photo ${idx + 1}`}
                    fill
                    priority={idx === 0}
                    sizes="100vw"
                    className="object-cover"
                  />
                </div>
              ))
            ) : (
              <div className="flex aspect-[3/4] w-full items-center justify-center text-sm text-muted">
                No image available
              </div>
            )}
          </div>

          {displayOnSale && (
            <span className="absolute left-3 top-3 rounded-md bg-red-600 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm">
              SALE
            </span>
          )}

          {images.length > 1 && (
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
              {images.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    selectedImage === idx ? "w-5 bg-neutral-900" : "w-1.5 bg-white/80"
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Desktop Gallery */}
        <div className="hidden space-y-3 lg:block">
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-border bg-neutral-100">
            {images[selectedImage] ? (
              <ProductImage
                src={images[selectedImage]}
                alt={product.name}
                fill
                priority
                sizes="50vw"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted">
                No image available
              </div>
            )}
            {displayOnSale && (
              <span className="absolute left-3.5 top-3.5 rounded-md bg-red-600 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm">
                SALE
              </span>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`relative h-24 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${
                    selectedImage === idx
                      ? "border-primary"
                      : "border-transparent hover:border-neutral-300"
                  }`}
                >
                  <ProductImage
                    src={img}
                    alt={`${product.name} view ${idx + 1}`}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="flex flex-col px-4 sm:px-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
            <span>{product.brand}</span>
            <span>&middot;</span>
            <span>{product.category}</span>
            {product.season && product.season !== "all" && (
              <>
                <span>&middot;</span>
                <Link
                  href={`/products?season=${product.season}`}
                  className="hover:text-foreground hover:underline"
                >
                  {product.season}
                </Link>
              </>
            )}
          </div>

          <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-foreground sm:mt-2 sm:text-3xl">
            {product.name}
          </h1>

          {/* Dynamic Price Display */}
          <div className="mt-3 flex flex-wrap items-baseline gap-2.5 sm:mt-4 sm:gap-3">
            {!selectedVariant && summary.hasPriceRange ? (
              <>
                <span
                  className={`text-2xl font-bold sm:text-3xl ${
                    displayOnSale ? "text-red-600" : "text-foreground"
                  }`}
                >
                  {formatPrice(summary.minPrice)} – {formatPrice(summary.maxPrice)}
                </span>
                {displayOnSale && displayDiscountPercent > 0 && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    Up to {displayDiscountPercent}% OFF
                  </span>
                )}
              </>
            ) : (
              <>
                <span
                  className={`text-2xl font-bold sm:text-3xl ${
                    displayOnSale ? "text-red-600" : "text-foreground"
                  }`}
                >
                  {formatPrice(displayEffectivePrice)}
                </span>
                {displayOnSale && (
                  <>
                    <span className="text-base text-muted line-through sm:text-lg">
                      {formatPrice(displayOriginalPrice)}
                    </span>
                    {displayDiscountPercent > 0 && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        {displayDiscountPercent}% OFF
                      </span>
                    )}
                  </>
                )}
              </>
            )}
          </div>

          {displayOnSale && product.saleEndDate && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-red-600">
              <CalendarClock className="h-3.5 w-3.5" />
              Sale ends{" "}
              {new Date(product.saleEndDate).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </p>
          )}

          {/* Size-specific Stock Badge */}
          <div className="mt-2.5">
            {allOutOfStock ? (
              <span className="inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
                Out of Stock
              </span>
            ) : !selectedVariant ? (
              <span className="inline-flex items-center rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-foreground">
                Select a size to see exact price &amp; stock
              </span>
            ) : maxStock === 0 ? (
              <span className="inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
                Size {selectedSize} is Out of Stock
              </span>
            ) : maxStock <= 5 ? (
              <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                Only {maxStock} left in size {selectedSize}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                In Stock ({maxStock} left in {selectedSize})
              </span>
            )}
          </div>

          {/* Colors */}
          <div className="mt-5 sm:mt-6">
            <p className="text-sm font-medium text-foreground">
              Color: <span className="font-normal text-muted">{selectedColor}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {colors.map((color) => {
                const active = selectedColor === color.name;
                return (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => setSelectedColor(color.name)}
                    className={`flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-neutral-100 text-foreground"
                        : "border-border bg-white text-muted hover:border-foreground"
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-black/15"
                      style={{ backgroundColor: color.hex }}
                    />
                    {color.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector with live prices & disabled out-of-stock sizes */}
          <div className="mt-5 sm:mt-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-foreground">
                Size:{" "}
                <span className="font-normal text-muted">
                  {selectedSize || "Select a size"}
                </span>
              </p>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {sizeVariants.map((sv) => {
                const active = selectedSize === sv.size;
                const unavailable = sv.stock <= 0;
                return (
                  <button
                    key={sv.size}
                    type="button"
                    disabled={unavailable}
                    onClick={() => {
                      setSelectedSize(sv.size);
                      setSizeError("");
                    }}
                    className={`flex min-h-12 min-w-14 flex-col items-center justify-center rounded-xl border px-3.5 py-1.5 text-sm font-semibold transition-colors active:scale-95 ${
                      unavailable
                        ? "cursor-not-allowed border-border bg-neutral-100 text-neutral-400 line-through"
                        : active
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-white text-foreground hover:border-foreground"
                    }`}
                  >
                    <span>{sv.size}</span>
                    {hasMultiplePrices && !unavailable && (
                      <span
                        className={`text-[10px] font-medium ${
                          active ? "text-neutral-200" : "text-muted"
                        }`}
                      >
                        {formatPrice(sv.pricing.effectivePrice)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {sizeError && (
              <p className="mt-2 text-xs font-medium text-red-600">{sizeError}</p>
            )}
          </div>

          {/* Quantity */}
          <div className="mt-5 sm:mt-6">
            <p className="text-sm font-medium text-foreground">Quantity</p>
            <div className="mt-2.5 inline-flex items-center rounded-xl border border-border bg-white">
              <button
                type="button"
                disabled={quantity <= 1 || currentOutOfStock}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-12 w-12 items-center justify-center text-foreground active:bg-neutral-100 disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-10 text-center text-sm font-semibold">
                {currentOutOfStock ? 0 : quantity}
              </span>
              <button
                type="button"
                disabled={quantity >= maxStock || currentOutOfStock || !selectedVariant}
                onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                aria-label="Increase quantity"
                className="flex h-12 w-12 items-center justify-center text-foreground active:bg-neutral-100 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Desktop Action Buttons */}
          <div className="mt-8 hidden gap-3 lg:flex">
            <button
              type="button"
              disabled={currentOutOfStock || submitting}
              onClick={handleAddToCart}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border border-primary bg-white px-6 text-sm font-semibold text-primary transition-colors hover:bg-neutral-50 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShoppingBag className="h-4 w-4" />
              )}
              {currentOutOfStock ? "Out of Stock" : "Add to Cart"}
            </button>

            <button
              type="button"
              disabled={currentOutOfStock || buyingNow}
              onClick={handleBuyNow}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              {buyingNow && <Loader2 className="h-4 w-4 animate-spin" />}
              {selectedVariant
                ? `Buy Now · ${formatPrice(displayEffectivePrice * quantity)}`
                : "Buy Now"}
            </button>
          </div>

          {/* Collapsible Description & Shipping Info for uncluttered mobile UX */}
          <div className="mt-6 divide-y divide-border border-y border-border">
            <details open className="group py-3.5">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-foreground">
                <span>Product Description</span>
                <span className="text-lg font-normal leading-none text-muted transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-neutral-700 sm:text-[15px]">
                {product.description}
              </p>
            </details>

            <details className="group py-3.5">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-foreground">
                <span>Delivery &amp; Policies</span>
                <span className="text-lg font-normal leading-none text-muted transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <div className="mt-3 space-y-2.5 text-xs text-muted sm:text-sm">
                <div className="flex items-center gap-2.5">
                  <Truck className="h-4 w-4 shrink-0 text-foreground" />
                  <span>Free standard delivery on orders above ₹1,499</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>
                    <strong className="text-foreground">
                      No return &amp; no refund policy.
                    </strong>{" "}
                    All sales are final.{" "}
                    <Link href="/policies" className="underline hover:text-primary">
                      Read policy
                    </Link>
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-foreground" />
                  <span>Online payment &amp; Cash on Delivery available</span>
                </div>
              </div>
            </details>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related?.length > 0 && (
        <section className="mt-8 border-t border-border px-3 pt-6 sm:px-0 lg:mt-14 lg:pt-12">
          <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-2xl">
            You Might Also Like
          </h2>
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item._id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Bottom Bar: shows live selected price + easy-to-tap Add to Cart */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 px-3 pt-2 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center gap-2.5">
          <div className="min-w-0 shrink-0">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
              {selectedVariant ? `Size ${selectedSize}` : "Price"}
            </p>
            <p
              className={`text-base font-bold leading-tight ${
                displayOnSale ? "text-red-600" : "text-foreground"
              }`}
            >
              {selectedVariant
                ? formatPrice(displayEffectivePrice * quantity)
                : summary.hasPriceRange
                ? `From ${formatPrice(summary.minPrice)}`
                : formatPrice(summary.minPrice)}
            </p>
          </div>

          <button
            type="button"
            disabled={currentOutOfStock || submitting}
            onClick={handleAddToCart}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-[13px] font-semibold text-white active:scale-[0.98] disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShoppingBag className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">
              {currentOutOfStock ? "Sold Out" : "Add to Cart"}
            </span>
          </button>

          <button
            type="button"
            disabled={currentOutOfStock || buyingNow}
            onClick={handleBuyNow}
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full border border-primary bg-white px-4 text-[13px] font-semibold text-primary active:scale-[0.98] disabled:opacity-50"
          >
            {buyingNow ? <Loader2 className="h-4 w-4 animate-spin" /> : "Buy"}
          </button>
        </div>
      </div>
    </div>
  );
}
