"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Loader2,
  LogOut,
  Package,
  LayoutDashboard,
  Truck,
  Calendar,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatPrice } from "@/lib/format";
import { formatDeliveryDate, normalizeOrderStatus } from "@/lib/order-tracking";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import ProductImage from "@/components/ui/ProductImage";
import Pagination from "@/components/ui/Pagination";

const ORDERS_PER_PAGE = 6;

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const { showToast } = useToast();

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersPage, setOrdersPage] = useState(1);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login?next=/profile");
      return;
    }

    fetch("/api/orders", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setOrders(data.orders || []))
      .catch(() => setOrders([]))
      .finally(() => setOrdersLoading(false));
  }, [authLoading, user, router]);

  async function handleLogout() {
    await logout();
    showToast("Signed out", "info");
    router.push("/");
  }

  if (authLoading || !user) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center text-sm text-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading profile...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-white">
            <UserIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold text-foreground sm:text-xl">
              {user.name}
            </h1>
            <p className="break-all text-xs text-muted sm:text-sm">{user.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {user.role === "admin" && (
            <Link
              href="/admin"
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
            >
              <LayoutDashboard className="h-4 w-4" />
              Admin Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-white px-4 text-sm font-medium text-foreground hover:bg-neutral-50"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-foreground">
            My Orders / Track Order
          </h2>
          {orders.length > 0 && (
            <span className="text-xs font-medium text-muted">
              {orders.length} {orders.length === 1 ? "order" : "orders"}
            </span>
          )}
        </div>

        {ordersLoading ? (
          <div className="mt-4 flex items-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading your orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-border bg-white p-10 text-center">
            <Package className="mx-auto h-10 w-10 text-muted" />
            <h3 className="mt-3 text-base font-semibold text-foreground">
              No orders yet
            </h3>
            <p className="mt-1 text-sm text-muted">
              Your placed orders and delivery updates will appear here.
            </p>
            <Link
              href="/products"
              className="mt-5 inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-white hover:bg-primary-hover"
            >
              Start Shopping
            </Link>
          </div>
        ) : (
          <>
          <div className="mt-4 space-y-3.5">
            {orders
              .slice((ordersPage - 1) * ORDERS_PER_PAGE, ordersPage * ORDERS_PER_PAGE)
              .map((order) => {
              const status = normalizeOrderStatus(order.orderStatus);
              const firstItems = (order.items || []).slice(0, 3);
              const extraCount = Math.max(0, (order.items?.length || 0) - firstItems.length);
              const deliveredText = formatDeliveryDate(order.deliveredAt);
              const estimatedText = formatDeliveryDate(order.estimatedDeliveryDate);

              return (
                <article
                  key={order._id}
                  className="rounded-2xl border border-border bg-white p-4 transition-shadow hover:shadow-sm sm:p-5"
                >
                  {/* Top row: ID + status + total */}
                  <div className="flex flex-col gap-2 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="break-all text-sm font-semibold text-foreground">
                          {order.orderNumber}
                        </span>
                        <OrderStatusBadge status={status} />
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        Ordered on{" "}
                        {new Date(order.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}{" "}
                        &middot; {order.paymentMethod === "COD" ? "Cash on Delivery" : "Online"}
                      </p>
                    </div>
                    <p className="text-base font-semibold text-foreground sm:text-lg">
                      {formatPrice(order.totalAmount)}
                    </p>
                  </div>

                  {/* Product preview */}
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex shrink-0 -space-x-2">
                        {firstItems.map((item, idx) => (
                          <div
                            key={idx}
                            className="relative h-12 w-10 overflow-hidden rounded-lg border-2 border-white bg-neutral-100"
                          >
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
                        ))}
                        {extraCount > 0 && (
                          <div className="flex h-12 w-10 items-center justify-center rounded-lg border-2 border-white bg-neutral-100 text-[11px] font-semibold text-foreground">
                            +{extraCount}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {firstItems.map((i) => i.name).join(", ")}
                        </p>
                        <p className="text-xs text-muted">
                          {order.items?.length || 0}{" "}
                          {order.items?.length === 1 ? "item" : "items"}
                        </p>
                        {(deliveredText || estimatedText) && (
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-muted">
                            <Calendar className="h-3.5 w-3.5 shrink-0" />
                            {status === "Delivered" && deliveredText ? (
                              <span>Delivered on {deliveredText}</span>
                            ) : status !== "Cancelled" && status !== "Returned" && estimatedText ? (
                              <span>Est. Delivery: {estimatedText}</span>
                            ) : null}
                          </p>
                        )}
                      </div>
                    </div>

                    <Link
                      href={`/orders/${order.orderNumber}`}
                      className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover sm:w-auto"
                    >
                      <Truck className="h-4 w-4" />
                      Track Order
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          <Pagination
            page={ordersPage}
            totalItems={orders.length}
            pageSize={ORDERS_PER_PAGE}
            itemLabel="orders"
            onPageChange={(nextPage) => {
              setOrdersPage(nextPage);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
          </>
        )}
      </section>
    </main>
  );
}
