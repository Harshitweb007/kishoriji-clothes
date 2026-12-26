"use client";

import Link from "next/link";
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  Truck,
  Loader2,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import ProductImage from "@/components/ui/ProductImage";

export default function CartPage() {
  const { cart, loading, updatingId, updateCartItem, removeFromCart } = useCart();

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading your bag...
        </div>
      </main>
    );
  }

  if (!cart.items || cart.items.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-neutral-100 text-muted">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-foreground">
          Your shopping bag is empty
        </h1>
        <p className="mt-2 text-sm text-muted">
          Looks like you haven&apos;t added any clothing yet. Explore our latest
          essentials to get started.
        </p>
        <Link
          href="/products"
          className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-medium text-white hover:bg-primary-hover"
        >
          Continue Shopping
          <ArrowRight className="h-4 w-4" />
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-3 pb-28 pt-5 sm:px-6 sm:py-8 lg:px-8 lg:pb-12">
      <div className="flex items-end justify-between gap-3 border-b border-border pb-4 sm:pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Shopping Bag
          </h1>
          <p className="mt-0.5 text-xs text-muted sm:mt-1 sm:text-sm">
            {cart.itemCount} {cart.itemCount === 1 ? "item" : "items"}
          </p>
        </div>
        <Link
          href="/products"
          className="text-xs font-medium text-foreground hover:underline sm:text-sm"
        >
          Continue Shopping
        </Link>
      </div>

      {/* Free shipping bar */}
      <div className="mt-4 rounded-xl border border-border bg-white px-3.5 py-2.5 text-xs sm:px-4 sm:py-3 sm:text-sm">
        <div className="flex items-center gap-2 text-foreground">
          <Truck className="h-4 w-4 shrink-0" />
          {cart.freeShippingRemaining > 0 ? (
            <span>
              Add{" "}
              <strong className="font-semibold">
                {formatPrice(cart.freeShippingRemaining)}
              </strong>{" "}
              more for <strong>free delivery</strong>.
            </span>
          ) : (
            <span className="font-medium text-emerald-700">
              Free standard delivery unlocked!
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-6 lg:mt-6 lg:grid-cols-3 lg:gap-8">
        {/* Cart Items */}
        <section className="space-y-3 sm:space-y-4 lg:col-span-2">
          {cart.items.map((item) => {
            const busy = updatingId === item._id;
            return (
              <div
                key={item._id}
                className={`flex gap-3 rounded-2xl border border-border bg-white p-3 transition-opacity sm:gap-4 sm:p-4 ${
                  busy ? "opacity-60" : ""
                }`}
              >
                <Link
                  href={`/products/${item.slug || item.productId}`}
                  className="relative h-24 w-[76px] shrink-0 overflow-hidden rounded-xl bg-neutral-100 sm:h-32 sm:w-24"
                >
                  <ProductImage
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted sm:text-[11px]">
                        {item.brand}
                      </p>
                      <Link
                        href={`/products/${item.slug || item.productId}`}
                        className="mt-0.5 line-clamp-2 text-[13px] font-semibold leading-snug text-foreground hover:underline sm:text-base"
                      >
                        {item.name}
                      </Link>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => removeFromCart(item._id)}
                      aria-label={`Remove ${item.name}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted active:bg-red-50 hover:bg-red-50 hover:text-red-600 sm:h-9 sm:w-9"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Compact Variant Pickers */}
                  <div className="mt-2 flex flex-wrap gap-1.5 sm:gap-2">
                    {item.availableSizes?.length > 0 && (
                      <select
                        aria-label="Change size"
                        value={item.selectedSize}
                        disabled={busy}
                        onChange={(e) =>
                          updateCartItem(item._id, {
                            selectedSize: e.target.value,
                          })
                        }
                        className="h-8 rounded-lg border border-border bg-neutral-50 px-2 text-xs font-medium text-foreground focus:border-foreground focus:outline-none sm:h-9 sm:px-2.5"
                      >
                        {item.availableSizes.map((opt) => {
                          const sName = typeof opt === "string" ? opt : opt.size;
                          const sPrice = typeof opt === "object" ? opt.effectivePrice : null;
                          const sOut = typeof opt === "object" && opt.stock <= 0;
                          return (
                            <option key={sName} value={sName} disabled={sOut}>
                              Size: {sName}
                              {sPrice !== null ? ` (${formatPrice(sPrice)})` : ""}
                              {sOut ? " - Out of stock" : ""}
                            </option>
                          );
                        })}
                      </select>
                    )}

                    {item.availableColors?.length > 0 && (
                      <select
                        aria-label="Change color"
                        value={item.selectedColor}
                        disabled={busy}
                        onChange={(e) =>
                          updateCartItem(item._id, {
                            selectedColor: e.target.value,
                          })
                        }
                        className="h-8 max-w-[130px] rounded-lg border border-border bg-neutral-50 px-2 text-xs font-medium text-foreground focus:border-foreground focus:outline-none sm:h-9 sm:max-w-none sm:px-2.5"
                      >
                        {item.availableColors.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-2.5 sm:pt-3">
                    <div className="inline-flex items-center rounded-lg border border-border bg-white">
                      <button
                        type="button"
                        disabled={busy || item.quantity <= 1}
                        onClick={() =>
                          updateCartItem(item._id, {
                            quantity: item.quantity - 1,
                          })
                        }
                        aria-label="Decrease quantity"
                        className="flex h-9 w-9 items-center justify-center text-foreground active:bg-neutral-100 disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-7 text-center text-xs font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={busy || item.quantity >= item.stock}
                        onClick={() =>
                          updateCartItem(item._id, {
                            quantity: item.quantity + 1,
                          })
                        }
                        aria-label="Increase quantity"
                        className="flex h-9 w-9 items-center justify-center text-foreground active:bg-neutral-100 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      <p className={`text-sm font-semibold sm:text-base ${item.isOnSale ? "text-red-600" : "text-foreground"}`}>
                        {formatPrice(item.lineTotal)}
                      </p>
                      {item.isOnSale && (
                        <p className="text-[10px] sm:text-[11px]">
                          <span className="text-muted line-through">
                            {formatPrice(item.price * item.quantity)}
                          </span>{" "}
                          <span className="font-semibold text-emerald-700">
                            {item.discountPercent}% OFF
                          </span>
                        </p>
                      )}
                      {item.quantity > 1 && (
                        <p className="text-[10px] text-muted sm:text-[11px]">
                          {formatPrice(item.unitPrice)} each
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Summary Card (visible below items on mobile, sticky on desktop) */}
        <aside className="lg:col-span-1">
          <div className="rounded-2xl border border-border bg-white p-4 sm:p-6 lg:sticky lg:top-24">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              Price Details
            </h2>

            <dl className="mt-3 space-y-2.5 text-sm sm:mt-4 sm:space-y-3">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal ({cart.itemCount} items)</dt>
                <dd className="font-medium text-foreground">
                  {formatPrice(cart.subtotal)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Delivery</dt>
                <dd className="font-medium text-foreground">
                  {cart.deliveryCharge === 0 ? (
                    <span className="text-emerald-700">Free</span>
                  ) : (
                    formatPrice(cart.deliveryCharge)
                  )}
                </dd>
              </div>
              <div className="flex justify-between border-t border-border pt-3 text-base font-semibold">
                <dt className="text-foreground">Total Amount</dt>
                <dd className="text-foreground">
                  {formatPrice(cart.totalAmount)}
                </dd>
              </div>
            </dl>

            <Link
              href="/checkout"
              className="mt-5 hidden min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-hover lg:flex"
            >
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/products"
              className="mt-3 hidden min-h-11 w-full items-center justify-center rounded-full border border-border text-sm font-medium text-foreground hover:bg-neutral-50 lg:flex"
            >
              Continue Shopping
            </Link>
          </div>
        </aside>
      </div>

      {/* Sticky Thumb-Friendly Mobile Bottom Checkout Bar */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 px-4 pt-2.5 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted">
              Total ({cart.itemCount} {cart.itemCount === 1 ? "item" : "items"})
            </p>
            <p className="text-lg font-bold leading-tight text-foreground">
              {formatPrice(cart.totalAmount)}
            </p>
          </div>
          <Link
            href="/checkout"
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-semibold text-white active:scale-[0.98]"
          >
            Checkout
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </main>
  );
}
