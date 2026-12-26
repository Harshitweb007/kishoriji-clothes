"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ArrowLeft,
  Loader2,
  XCircle,
  RefreshCw,
} from "lucide-react";
import { formatPrice } from "@/lib/format";
import { formatTrackingDateTime } from "@/lib/order-tracking";
import ProductImage from "@/components/ui/ProductImage";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import OrderTrackingTimeline from "@/components/orders/OrderTrackingTimeline";

export default function OrderDetailPage({ params }) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const justPlaced = searchParams.get("placed") === "1";

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchOrder = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Order not found.");
        setOrder(data.order);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  if (loading) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center text-sm text-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading order tracking...
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-center">
        <XCircle className="mx-auto h-10 w-10 text-red-500" />
        <h1 className="mt-4 text-xl font-semibold text-foreground">
          {error || "Order not found"}
        </h1>
        <Link
          href="/profile"
          className="mt-6 inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-white"
        >
          Go to My Orders
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/profile"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Orders
        </Link>

        <button
          type="button"
          onClick={() => fetchOrder({ isRefresh: true })}
          disabled={refreshing}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-white px-3.5 text-xs font-medium text-foreground hover:bg-neutral-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh Status
        </button>
      </div>

      {justPlaced && (
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900 sm:p-4">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">Thank you! We have received your order.</p>
            <p className="mt-0.5 text-xs text-emerald-800">
              Order ID <strong className="break-all">{order.orderNumber}</strong> is saved and
              you can track every delivery update right here.
            </p>
          </div>
        </div>
      )}

      {/* Header card */}
      <div className="mt-4 rounded-2xl border border-border bg-white p-4 sm:mt-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="break-all text-lg font-semibold text-foreground sm:text-xl">
              Order {order.orderNumber}
            </h1>
            <p className="text-xs text-muted">
              Placed on {formatTrackingDateTime(order.createdAt)}
            </p>
          </div>
          <OrderStatusBadge status={order.orderStatus} className="w-fit" />
        </div>
      </div>

      {/* Live Tracking Timeline & Notifications */}
      <div className="mt-4 sm:mt-5">
        <OrderTrackingTimeline order={order} />
      </div>

      {/* Ordered Items, Address & Payment Summary */}
      <div className="mt-4 rounded-2xl border border-border bg-white p-4 sm:mt-5 sm:p-6">
        <h2 className="text-sm font-semibold text-foreground sm:text-base">
          Ordered Items ({order.items?.length || 0})
        </h2>

        <ul className="mt-2 divide-y divide-border">
          {order.items.map((item, idx) => (
            <li key={idx} className="flex items-center gap-3 py-3.5 sm:gap-4">
              <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                {item.image && (
                  <ProductImage
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {item.name}
                </p>
                <p className="text-xs text-muted">
                  Size {item.selectedSize} &middot; {item.selectedColor} &middot; Qty{" "}
                  {item.quantity}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold text-foreground">
                {formatPrice(item.price * item.quantity)}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-4 grid grid-cols-1 gap-6 border-t border-border pt-5 sm:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Shipping Address
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              <span className="font-medium text-foreground">
                {order.shippingAddress.fullName}
              </span>
              <br />
              {order.shippingAddress.address}
              <br />
              {order.shippingAddress.city}, {order.shippingAddress.state} –{" "}
              {order.shippingAddress.pinCode}
              <br />
              Phone: {order.shippingAddress.phone}
              <br />
              Email: {order.shippingAddress.email}
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Payment Summary
            </h2>
            <dl className="mt-2 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Payment Method</dt>
                <dd className="font-medium text-foreground">
                  {order.paymentMethod === "COD"
                    ? "Cash on Delivery"
                    : "Online (Razorpay)"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Payment Status</dt>
                <dd className="font-medium text-foreground">
                  {order.paymentStatus}
                </dd>
              </div>
              {order.razorpayPaymentId && (
                <div className="flex justify-between gap-3">
                  <dt className="shrink-0 text-muted">Payment ID</dt>
                  <dd className="break-all text-right text-xs font-medium text-foreground">
                    {order.razorpayPaymentId}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-medium text-foreground">
                  {formatPrice(order.subtotal)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Delivery</dt>
                <dd className="font-medium text-foreground">
                  {order.deliveryCharge === 0
                    ? "Free"
                    : formatPrice(order.deliveryCharge)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                <dt className="text-foreground">Total</dt>
                <dd className="text-foreground">
                  {formatPrice(order.totalAmount)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </main>
  );
}
