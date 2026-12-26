"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CreditCard,
  Loader2,
  Lock,
  ShoppingBag,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { SITE_CONFIG } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import ProductImage from "@/components/ui/ProductImage";

export default function CheckoutPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { cart, loading: cartLoading, clearLocalCart } = useCart();
  const { showToast } = useToast();

  const [summaryOpen, setSummaryOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pinCode: "",
    paymentMethod: "COD",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name || "",
        email: prev.email || user.email || "",
        phone: prev.phone || user.phone || "",
      }));
    }
  }, [user]);

  if (authLoading || cartLoading) {
    return (
      <main className="mx-auto flex min-h-[50vh] max-w-4xl items-center justify-center px-4 text-sm text-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Preparing checkout...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-md px-4 py-14 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-neutral-100 text-foreground">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold text-foreground">
          Sign in to check out
        </h1>
        <p className="mt-2 text-sm text-muted">
          Sign in or create an account to place and track your order.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            href="/login?next=/checkout"
            className="flex min-h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-white"
          >
            Sign In to Continue
          </Link>
          <Link
            href="/register?next=/checkout"
            className="flex min-h-11 items-center justify-center rounded-full border border-border text-sm font-medium text-foreground"
          >
            Create Account
          </Link>
        </div>
      </main>
    );
  }

  if (!cart.items || cart.items.length === 0) {
    return (
      <main className="mx-auto max-w-md px-4 py-20 text-center">
        <ShoppingBag className="mx-auto h-10 w-10 text-muted" />
        <h1 className="mt-4 text-xl font-semibold text-foreground">
          No items to check out
        </h1>
        <Link
          href="/products"
          className="mt-6 inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-white"
        >
          Browse Products
        </Link>
      </main>
    );
  }

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: "" }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setError("");

    const localErrors = {};
    if (form.fullName.trim().length < 2) localErrors.fullName = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      localErrors.email = "Enter a valid email address.";
    }
    if (!/^[0-9+\-\s]{10,15}$/.test(form.phone.trim())) {
      localErrors.phone = "Enter a valid 10-digit phone number.";
    }
    if (form.address.trim().length < 8) {
      localErrors.address = "Enter your complete street address.";
    }
    if (form.city.trim().length < 2) localErrors.city = "City is required.";
    if (form.state.trim().length < 2) localErrors.state = "State is required.";
    if (!/^[0-9]{6}$/.test(form.pinCode.trim())) {
      localErrors.pinCode = "Enter a valid 6-digit PIN code.";
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setError("Please fix the highlighted fields before placing your order.");
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    if (form.paymentMethod === "ONLINE") {
      await handleRazorpayCheckout();
      return;
    }

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        if (Array.isArray(data.issues)) {
          const nextFieldErrors = {};
          for (const issue of data.issues) {
            const key = issue.path?.[0];
            if (key && !nextFieldErrors[key]) {
              nextFieldErrors[key] = issue.message;
            }
          }
          setFieldErrors(nextFieldErrors);
        }
        setError(data.error || "Could not place your order.");
        setSubmitting(false);
        return;
      }

      clearLocalCart();
      showToast("Order placed successfully!", "success");
      router.push(`/orders/${data.order.orderNumber}?placed=1`);
    } catch {
      setError("Network error while placing your order.");
      setSubmitting(false);
    }
  }

  async function handleRazorpayCheckout() {
    try {
      const razorpayKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      if (!razorpayKeyId) {
        setError("Razorpay is not configured. Missing NEXT_PUBLIC_RAZORPAY_KEY_ID.");
        setSubmitting(false);
        return;
      }

      if (typeof window === "undefined" || typeof window.Razorpay !== "function") {
        setError("Payment gateway is still loading. Please try again in a moment.");
        setSubmitting(false);
        return;
      }

      // STEP 1: Create Razorpay order on server (authoritative amount from DB cart)
      const createRes = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useCart: true, currency: "INR" }),
      });
      const orderData = await createRes.json();
      if (!createRes.ok || !orderData.order_id) {
        setError(orderData.error || "Could not initiate payment. Please try again.");
        setSubmitting(false);
        return;
      }

      const shippingAddress = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pinCode: form.pinCode.trim(),
      };

      // STEP 2: Open Razorpay Standard Checkout modal
      const options = {
        key: razorpayKeyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: SITE_CONFIG.name,
        description: `${SITE_CONFIG.tagline} — Order Payment`,
        order_id: orderData.order_id,
        prefill: {
          name: shippingAddress.fullName,
          email: shippingAddress.email,
          contact: shippingAddress.phone,
        },
        notes: {
          city: shippingAddress.city,
        },
        theme: {
          color: "#0d2a5c",
        },
        modal: {
          ondismiss: () => {
            setError("Payment cancelled. You can retry whenever you're ready.");
            showToast("Payment cancelled", "info");
            setSubmitting(false);
          },
        },
        handler: async (response) => {
          try {
            // STEP 3: Verify HMAC-SHA256 signature on backend and create Paid order
            const verifyRes = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                shippingAddress,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.verified || !verifyData.order) {
              setError(
                verifyData.error ||
                  "Payment verification failed. Please contact support with your payment ID."
              );
              showToast("Payment verification failed", "error");
              setSubmitting(false);
              return;
            }

            clearLocalCart();
            showToast("Payment successful! Order placed.", "success");
            router.push(`/orders/${verifyData.order.orderNumber}?placed=1`);
          } catch {
            setError(
              "Network error while verifying payment. Please do not pay again and contact support."
            );
            setSubmitting(false);
          }
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (failedResp) => {
        const desc =
          failedResp?.error?.description ||
          "Payment failed. Please try another payment method.";
        setError(desc);
        showToast(desc, "error");
        setSubmitting(false);
      });
      rzp.open();
    } catch {
      setError("Unable to open Razorpay checkout. Please try again.");
      setSubmitting(false);
    }
  }

  const inputClass =
    "mt-1.5 h-12 w-full rounded-xl border border-border bg-white px-3.5 text-base text-foreground focus:border-foreground focus:outline-none sm:h-11 sm:text-sm";

  return (
    <main className="mx-auto max-w-7xl px-3 pb-28 pt-5 sm:px-6 sm:py-8 lg:px-8 lg:pb-12">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />
      <div className="border-b border-border pb-4 sm:pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Checkout
        </h1>
        <p className="mt-0.5 text-xs text-muted sm:mt-1 sm:text-sm">
          Totals are securely verified on the server.
        </p>
      </div>

      {/* Collapsible Mobile Order Summary */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-white lg:hidden">
        <button
          type="button"
          onClick={() => setSummaryOpen((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3.5 text-sm font-medium text-foreground"
        >
          <span className="inline-flex items-center gap-1.5">
            {summaryOpen ? "Hide" : "Show"} Order Summary ({cart.itemCount})
            {summaryOpen ? (
              <ChevronUp className="h-4 w-4 text-muted" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted" />
            )}
          </span>
          <span className="text-base font-semibold">
            {formatPrice(cart.totalAmount)}
          </span>
        </button>

        {summaryOpen && (
          <div className="border-t border-border px-4 py-3">
            <ul className="space-y-3">
              {cart.items.map((item) => (
                <li key={item._id} className="flex items-center gap-3">
                  <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-md bg-neutral-100">
                    {item.image && (
                      <ProductImage
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="40px"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-foreground">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-muted">
                      {item.selectedSize} &middot; Qty {item.quantity}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-foreground">
                    {formatPrice(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd>{formatPrice(cart.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Delivery</dt>
                <dd>{cart.deliveryCharge === 0 ? "Free" : formatPrice(cart.deliveryCharge)}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>

      <form
        id="checkout-form"
        onSubmit={handleSubmit}
        className="mt-4 grid grid-cols-1 gap-6 lg:mt-6 lg:grid-cols-3 lg:gap-8"
      >
        <section className="space-y-5 lg:col-span-2">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="rounded-2xl border border-border bg-white p-4 sm:p-6">
            <h2 className="text-base font-semibold text-foreground">
              Shipping Address
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="co-name" className="block text-sm font-medium text-foreground">
                  Full Name
                </label>
                <input
                  id="co-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={form.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                  className={`${inputClass} ${fieldErrors.fullName ? "border-red-500" : ""}`}
                />
                {fieldErrors.fullName && (
                  <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.fullName}</p>
                )}
              </div>

              <div>
                <label htmlFor="co-email" className="block text-sm font-medium text-foreground">
                  Email Address
                </label>
                <input
                  id="co-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  className={`${inputClass} ${fieldErrors.email ? "border-red-500" : ""}`}
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="co-phone" className="block text-sm font-medium text-foreground">
                  Phone Number
                </label>
                <input
                  id="co-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  required
                  placeholder="10-digit mobile number"
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  className={`${inputClass} ${fieldErrors.phone ? "border-red-500" : ""}`}
                />
                {fieldErrors.phone && (
                  <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.phone}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="co-address" className="block text-sm font-medium text-foreground">
                  Street Address
                </label>
                <textarea
                  id="co-address"
                  rows={2}
                  required
                  autoComplete="street-address"
                  placeholder="House / Flat no., Building, Street, Landmark"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-base text-foreground focus:border-foreground focus:outline-none sm:text-sm ${
                    fieldErrors.address ? "border-red-500" : "border-border"
                  }`}
                />
                {fieldErrors.address && (
                  <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.address}</p>
                )}
              </div>

              <div>
                <label htmlFor="co-city" className="block text-sm font-medium text-foreground">
                  City
                </label>
                <input
                  id="co-city"
                  type="text"
                  required
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={(e) => updateField("city", e.target.value)}
                  className={`${inputClass} ${fieldErrors.city ? "border-red-500" : ""}`}
                />
                {fieldErrors.city && (
                  <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.city}</p>
                )}
              </div>

              <div>
                <label htmlFor="co-state" className="block text-sm font-medium text-foreground">
                  State
                </label>
                <input
                  id="co-state"
                  type="text"
                  required
                  autoComplete="address-level1"
                  value={form.state}
                  onChange={(e) => updateField("state", e.target.value)}
                  className={`${inputClass} ${fieldErrors.state ? "border-red-500" : ""}`}
                />
                {fieldErrors.state && (
                  <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.state}</p>
                )}
              </div>

              <div>
                <label htmlFor="co-pin" className="block text-sm font-medium text-foreground">
                  PIN Code
                </label>
                <input
                  id="co-pin"
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  required
                  maxLength={6}
                  pattern="[0-9]{6}"
                  placeholder="6-digit PIN code"
                  value={form.pinCode}
                  onChange={(e) =>
                    updateField("pinCode", e.target.value.replace(/[^0-9]/g, ""))
                  }
                  className={`${inputClass} ${fieldErrors.pinCode ? "border-red-500" : ""}`}
                />
                {fieldErrors.pinCode && (
                  <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.pinCode}</p>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-white p-4 sm:p-6">
            <h2 className="text-base font-semibold text-foreground">
              Payment Method
            </h2>
            <div className="mt-3.5 space-y-3">
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors sm:p-4 ${
                  form.paymentMethod === "COD"
                    ? "border-primary bg-neutral-50"
                    : "border-border bg-white hover:bg-neutral-50/70"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={form.paymentMethod === "COD"}
                  onChange={() => setForm({ ...form, paymentMethod: "COD" })}
                  className="h-4 w-4 accent-neutral-900"
                />
                <Banknote className="h-5 w-5 shrink-0 text-foreground" />
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Cash on Delivery (COD)
                  </p>
                  <p className="text-xs text-muted">
                    Pay in cash or UPI when your parcel arrives.
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors sm:p-4 ${
                  form.paymentMethod === "ONLINE"
                    ? "border-primary bg-neutral-50"
                    : "border-border bg-white hover:bg-neutral-50/70"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={form.paymentMethod === "ONLINE"}
                  onChange={() => setForm({ ...form, paymentMethod: "ONLINE" })}
                  className="h-4 w-4 accent-neutral-900"
                />
                <CreditCard className="h-5 w-5 shrink-0 text-foreground" />
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Online Payment (Razorpay)
                  </p>
                  <p className="text-xs text-muted">
                    Pay securely using UPI, Cards, Netbanking, or Wallets.
                  </p>
                </div>
              </label>
            </div>
            <p className="mt-3.5 rounded-xl border border-[#d9c496] bg-[#faf5eb] px-3 py-2 text-[11px] leading-relaxed text-muted lg:hidden">
              <strong className="text-foreground">No Return &amp; No Refund Policy:</strong>{" "}
              All orders are final once confirmed.{" "}
              <Link href="/policies" className="underline hover:text-primary">
                View policy
              </Link>
            </p>
          </div>
        </section>

        {/* Desktop Summary */}
        <aside className="hidden lg:col-span-1 lg:block">
          <div className="sticky top-24 rounded-2xl border border-border bg-white p-6">
            <h2 className="text-base font-semibold text-foreground">
              Order Summary ({cart.itemCount})
            </h2>

            <ul className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <li key={item._id} className="flex items-center gap-3">
                  <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                    {item.image && (
                      <ProductImage
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-foreground">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-muted">
                      {item.selectedSize} &middot; {item.selectedColor} &middot;
                      Qty {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 text-xs font-semibold text-foreground">
                    {formatPrice(item.lineTotal)}
                  </p>
                </li>
              ))}
            </ul>

            <dl className="mt-5 space-y-2.5 border-t border-border pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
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
                <dt className="text-foreground">Final Payable</dt>
                <dd className="text-foreground">
                  {formatPrice(cart.totalAmount)}
                </dd>
              </div>
            </dl>

            <p className="mt-5 rounded-xl border border-[#d9c496] bg-[#faf5eb] px-3 py-2 text-[11px] leading-relaxed text-muted">
              <strong className="text-foreground">No Return &amp; No Refund Policy:</strong>{" "}
              All orders are final once confirmed. Please verify size, color, and address before ordering.{" "}
              <Link href="/policies" className="underline hover:text-primary">
                View policy
              </Link>
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {form.paymentMethod === "ONLINE"
                ? `Pay Now (${formatPrice(cart.totalAmount)})`
                : `Place Order (${formatPrice(cart.totalAmount)})`}
            </button>
          </div>
        </aside>
      </form>

      {/* Sticky Mobile Bottom Place Order / Pay Now Bar */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 px-4 pt-2.5 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted">Final Payable</p>
            <p className="text-lg font-bold leading-tight text-foreground">
              {formatPrice(cart.totalAmount)}
            </p>
          </div>
          <button
            type="submit"
            form="checkout-form"
            disabled={submitting}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {form.paymentMethod === "ONLINE" ? "Pay Now" : "Place Order"}
          </button>
        </div>
      </div>
    </main>
  );
}
