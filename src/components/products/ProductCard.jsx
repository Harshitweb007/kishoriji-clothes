"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingBag, Loader2 } from "lucide-react";
import {
  formatPrice,
  getProductPriceSummary,
  normalizeProductSizes,
} from "@/lib/format";
import { useCart } from "@/context/CartContext";
import ProductImage from "@/components/ui/ProductImage";

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const [adding, setAdding] = useState(false);

  const summary = getProductPriceSummary(product);
  const variants = normalizeProductSizes(product);
  const firstInStock = variants.find((v) => v.stock > 0);
  const outOfStock = summary.totalStock <= 0 || !firstInStock;
  const href = `/products/${product.slug || product._id}`;

  async function handleQuickAdd(e) {
    e.preventDefault();
    e.stopPropagation();
    if (outOfStock || adding) return;

    setAdding(true);
    await addToCart({
      productId: product._id,
      quantity: 1,
      selectedSize: firstInStock.size,
      selectedColor: product.colors?.[0]?.name || "Standard",
    });
    setAdding(false);
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-border/90 bg-white shadow-[0_1px_4px_rgba(13,42,92,0.04)] transition-shadow sm:rounded-2xl hover:shadow-md">
      <Link
        href={href}
        className="relative aspect-[3/4] w-full overflow-hidden bg-[#f5efe4]"
      >
        <ProductImage
          src={product.images?.[0]}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {/* Visible SALE badge on top-left corner ONLY when any size has an active sale */}
        {summary.anyOnSale && (
          <span className="absolute left-2 top-2 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm sm:left-2.5 sm:top-2.5 sm:px-2.5 sm:py-1 sm:text-[11px]">
            SALE
          </span>
        )}

        {!outOfStock && (
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={adding}
            aria-label={`Quick add ${product.name} (Size ${firstInStock.size}) to cart`}
            className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white/95 text-foreground shadow-sm backdrop-blur transition-all active:scale-95 hover:bg-primary hover:text-white disabled:opacity-60 sm:bottom-2.5 sm:right-2.5 sm:h-10 sm:w-10"
          >
            {adding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShoppingBag className="h-4 w-4" />
            )}
          </button>
        )}

        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
            <span className="rounded-full bg-neutral-900 px-3 py-1 text-[11px] font-medium text-white">
              Out of Stock
            </span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-2.5 sm:p-4">
        <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted sm:text-[11px]">
          {product.brand}
        </p>

        <Link
          href={href}
          className="mt-0.5 line-clamp-2 text-[13px] font-medium leading-snug text-foreground hover:underline sm:mt-1 sm:text-[15px]"
        >
          {product.name}
        </Link>

        <div className="mt-auto flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-2 sm:pt-3">
          <span
            className={`text-[13px] font-bold sm:text-base ${
              summary.anyOnSale ? "text-red-600" : "text-foreground"
            }`}
          >
            {summary.hasPriceRange
              ? `From ${formatPrice(summary.minPrice)}`
              : formatPrice(summary.minPrice)}
          </span>
          {summary.anyOnSale && (
            <>
              {!summary.hasPriceRange && (
                <span className="text-[11px] text-muted line-through sm:text-xs">
                  {formatPrice(summary.minOriginalPrice)}
                </span>
              )}
              {summary.maxDiscountPercent > 0 && (
                <span className="text-[10px] font-semibold text-emerald-700 sm:text-xs">
                  {summary.hasPriceRange
                    ? `Up to ${summary.maxDiscountPercent}% OFF`
                    : `${summary.maxDiscountPercent}% OFF`}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
