"use client";

import { useEffect, useState } from "react";
import {
  X,
  Loader2,
  Calendar,
  MapPin,
  Phone,
  Mail,
  User as UserIcon,
  AlertTriangle,
  History,
  CheckCircle2,
} from "lucide-react";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import {
  formatDeliveryDate,
  formatTrackingDateTime,
  getAllowedNextStatuses,
  getDefaultStatusMessage,
  normalizeOrderStatus,
  toDateInputValue,
} from "@/lib/order-tracking";
import ProductImage from "@/components/ui/ProductImage";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import { useToast } from "@/context/ToastContext";

export default function OrderDetailModal({ order, onClose, onUpdated }) {
  const { showToast } = useToast();
  const [currentOrder, setCurrentOrder] = useState(order);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const normalizedStatus = normalizeOrderStatus(currentOrder?.orderStatus);
  const allowedNext = getAllowedNextStatuses(normalizedStatus);

  const [selectedStatus, setSelectedStatus] = useState(allowedNext[0] || normalizedStatus);
  const [statusNote, setStatusNote] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);

  const [deliveryDate, setDeliveryDate] = useState(
    toDateInputValue(order?.estimatedDeliveryDate)
  );
  const [savingDate, setSavingDate] = useState(false);

  const [paymentStatus, setPaymentStatus] = useState(order?.paymentStatus || "Pending");
  const [savingPayment, setSavingPayment] = useState(false);

  // Fetch freshest populated order details on open
  useEffect(() => {
    let active = true;
    if (!order?._id) return;
    setLoadingDetail(true);
    fetch(`/api/orders/${order._id}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load order.");
        if (!active) return;
        setCurrentOrder(data.order);
        const norm = normalizeOrderStatus(data.order.orderStatus);
        const nextList = getAllowedNextStatuses(norm);
        setSelectedStatus(nextList[0] || norm);
        setDeliveryDate(toDateInputValue(data.order.estimatedDeliveryDate));
        setPaymentStatus(data.order.paymentStatus || "Pending");
      })
      .catch((err) => {
        if (active) showToast(err.message || "Could not refresh order details", "error");
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [order?._id, showToast]);

  // Close on Escape
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") {
        if (confirmOpen) setConfirmOpen(false);
        else onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmOpen, onClose]);

  if (!currentOrder) return null;

  const isTerminal = allowedNext.length === 0;
  const statusChangedValid =
    selectedStatus && selectedStatus !== normalizedStatus && allowedNext.includes(selectedStatus);
  const history = Array.isArray(currentOrder.trackingHistory)
    ? [...currentOrder.trackingHistory].reverse()
    : [];

  async function applyStatusUpdate() {
    if (!statusChangedValid) return;
    setSavingStatus(true);
    try {
      const res = await fetch(`/api/orders/${currentOrder._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderStatus: selectedStatus,
          message: statusNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update order status.");

      setCurrentOrder(data.order);
      const nextNorm = normalizeOrderStatus(data.order.orderStatus);
      const nextList = getAllowedNextStatuses(nextNorm);
      setSelectedStatus(nextList[0] || nextNorm);
      setPaymentStatus(data.order.paymentStatus || "Pending");
      setStatusNote("");
      setConfirmOpen(false);
      showToast(`Order status updated to "${nextNorm}"`, "success");
      onUpdated?.(data.order);
    } catch (err) {
      showToast(err.message || "Status update failed", "error");
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleSaveDeliveryDate(nextValue) {
    setSavingDate(true);
    try {
      const payload = {
        estimatedDeliveryDate: nextValue ? `${nextValue}T00:00:00.000Z` : null,
      };
      const res = await fetch(`/api/orders/${currentOrder._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update delivery date.");

      setCurrentOrder(data.order);
      setDeliveryDate(toDateInputValue(data.order.estimatedDeliveryDate));
      showToast(
        nextValue ? "Estimated delivery date updated" : "Estimated delivery date cleared",
        "success"
      );
      onUpdated?.(data.order);
    } catch (err) {
      showToast(err.message || "Date update failed", "error");
    } finally {
      setSavingDate(false);
    }
  }

  async function handleSavePaymentStatus(nextPayment) {
    setSavingPayment(true);
    try {
      const res = await fetch(`/api/orders/${currentOrder._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: nextPayment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update payment status.");

      setCurrentOrder(data.order);
      setPaymentStatus(data.order.paymentStatus);
      showToast(`Payment status marked "${nextPayment}"`, "success");
      onUpdated?.(data.order);
    } catch (err) {
      showToast(err.message || "Payment update failed", "error");
    } finally {
      setSavingPayment(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Order ${currentOrder.orderNumber} details`}
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="break-all text-base font-semibold text-foreground sm:text-lg">
                Order {currentOrder.orderNumber}
              </h2>
              <OrderStatusBadge status={normalizedStatus} />
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Placed on {formatTrackingDateTime(currentOrder.createdAt)}
              {loadingDetail ? " · Refreshing..." : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-neutral-100 hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Status Update & Delivery Date Controls */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Manual Status Update */}
            <section className="rounded-2xl border border-border bg-neutral-50 p-4">
              <h3 className="text-sm font-semibold text-foreground">
                Update Tracking Status
              </h3>

              {isTerminal ? (
                <p className="mt-2 rounded-xl border border-border bg-white px-3 py-2.5 text-xs text-muted">
                  This order is <strong className="text-foreground">{normalizedStatus}</strong>.
                  No further status transitions are allowed.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  <div>
                    <label
                      htmlFor="admin-order-status"
                      className="block text-xs font-medium text-muted"
                    >
                      Next Status
                    </label>
                    <select
                      id="admin-order-status"
                      value={selectedStatus}
                      onChange={(e) => setSelectedStatus(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm font-medium text-foreground focus:border-foreground focus:outline-none"
                    >
                      {ORDER_STATUSES.map((st) => {
                        const allowed = allowedNext.includes(st);
                        const isCurr = st === normalizedStatus;
                        return (
                          <option key={st} value={st} disabled={!allowed}>
                            {st}
                            {isCurr ? " (Current)" : !allowed ? " (Unavailable)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-status-note"
                      className="block text-xs font-medium text-muted"
                    >
                      Customer Note (optional)
                    </label>
                    <input
                      id="admin-status-note"
                      type="text"
                      maxLength={300}
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder={
                        statusChangedValid
                          ? getDefaultStatusMessage(selectedStatus)
                          : "Add courier details or update note..."
                      }
                      className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={!statusChangedValid || savingStatus}
                    onClick={() => setConfirmOpen(true)}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Update Status to {selectedStatus}
                  </button>
                </div>
              )}
            </section>

            {/* Estimated Delivery Date & Payment Status */}
            <section className="space-y-4 rounded-2xl border border-border bg-neutral-50 p-4">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Calendar className="h-4 w-4 text-muted" />
                  Estimated Delivery Date
                </h3>
                {currentOrder.deliveredAt ? (
                  <p className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    Delivered on <strong>{formatDeliveryDate(currentOrder.deliveredAt)}</strong>
                  </p>
                ) : (
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="date"
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                      className="h-11 flex-1 rounded-xl border border-border bg-white px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={savingDate}
                      onClick={() => handleSaveDeliveryDate(deliveryDate)}
                      className="flex h-11 shrink-0 items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                    >
                      {savingDate ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Date"}
                    </button>
                    {currentOrder.estimatedDeliveryDate && (
                      <button
                        type="button"
                        disabled={savingDate}
                        onClick={() => handleSaveDeliveryDate("")}
                        className="flex h-11 shrink-0 items-center justify-center rounded-xl border border-border bg-white px-3 text-xs font-medium text-muted hover:text-foreground disabled:opacity-60"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
                {!currentOrder.deliveredAt && currentOrder.estimatedDeliveryDate && (
                  <p className="mt-1.5 text-xs text-muted">
                    Shown to customer as:{" "}
                    <strong className="text-foreground">
                      Estimated Delivery: {formatDeliveryDate(currentOrder.estimatedDeliveryDate)}
                    </strong>
                  </p>
                )}
              </div>

              <div className="border-t border-border pt-3">
                <label
                  htmlFor="admin-payment-status"
                  className="block text-xs font-semibold text-foreground"
                >
                  Payment Status ({currentOrder.paymentMethod === "COD" ? "Cash on Delivery" : "Online"})
                </label>
                <div className="mt-1.5 flex gap-2">
                  <select
                    id="admin-payment-status"
                    value={paymentStatus}
                    onChange={(e) => handleSavePaymentStatus(e.target.value)}
                    disabled={savingPayment}
                    className="h-10 flex-1 rounded-xl border border-border bg-white px-3 text-sm font-medium text-foreground focus:border-foreground focus:outline-none disabled:opacity-60"
                  >
                    {PAYMENT_STATUSES.map((ps) => (
                      <option key={ps} value={ps}>
                        {ps}
                      </option>
                    ))}
                  </select>
                  {savingPayment && (
                    <div className="flex items-center px-1">
                      <Loader2 className="h-4 w-4 animate-spin text-muted" />
                    </div>
                  )}
                </div>
                {currentOrder.razorpayPaymentId && (
                  <p className="mt-1.5 break-all text-[11px] text-muted">
                    Razorpay Payment ID:{" "}
                    <code className="text-foreground">{currentOrder.razorpayPaymentId}</code>
                  </p>
                )}
              </div>
            </section>
          </div>

          {/* Customer & Shipping Info */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <section className="rounded-2xl border border-border bg-white p-4">
              <h3 className="text-sm font-semibold text-foreground">Customer Details</h3>
              <dl className="mt-2.5 space-y-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-foreground">
                  <UserIcon className="h-4 w-4 shrink-0 text-muted" />
                  <span className="font-medium">
                    {currentOrder.shippingAddress?.fullName || currentOrder.user?.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-muted">
                  <Mail className="h-4 w-4 shrink-0" />
                  <span className="break-all">
                    {currentOrder.shippingAddress?.email || currentOrder.user?.email}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-muted">
                  <Phone className="h-4 w-4 shrink-0" />
                  <span>{currentOrder.shippingAddress?.phone || "—"}</span>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-border bg-white p-4">
              <h3 className="text-sm font-semibold text-foreground">Shipping Address</h3>
              <div className="mt-2.5 flex items-start gap-2 text-xs leading-relaxed text-muted sm:text-sm">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium text-foreground">
                    {currentOrder.shippingAddress?.fullName}
                  </p>
                  <p>{currentOrder.shippingAddress?.address}</p>
                  <p>
                    {currentOrder.shippingAddress?.city}, {currentOrder.shippingAddress?.state} –{" "}
                    {currentOrder.shippingAddress?.pinCode}
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Ordered Products */}
          <section className="rounded-2xl border border-border bg-white p-4">
            <h3 className="text-sm font-semibold text-foreground">
              Ordered Products ({currentOrder.items?.length || 0})
            </h3>
            <ul className="mt-3 divide-y divide-border">
              {(currentOrder.items || []).map((item, idx) => (
                <li key={idx} className="flex items-center gap-3 py-3">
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
                    <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                    <p className="text-xs text-muted">
                      Size: <strong className="text-foreground">{item.selectedSize}</strong> &middot;
                      Color: <strong className="text-foreground">{item.selectedColor}</strong> &middot;
                      Qty: <strong className="text-foreground">{item.quantity}</strong>
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-foreground">
                      {formatPrice(item.price * item.quantity)}
                    </p>
                    <p className="text-[11px] text-muted">
                      {formatPrice(item.price)} each
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-medium text-foreground">
                  {formatPrice(currentOrder.subtotal)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Delivery</dt>
                <dd className="font-medium text-foreground">
                  {currentOrder.deliveryCharge === 0
                    ? "Free"
                    : formatPrice(currentOrder.deliveryCharge)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                <dt className="text-foreground">Total Amount</dt>
                <dd className="text-foreground">{formatPrice(currentOrder.totalAmount)}</dd>
              </div>
            </dl>
          </section>

          {/* Tracking History */}
          <section className="rounded-2xl border border-border bg-white p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <History className="h-4 w-4 text-muted" />
              Tracking History ({history.length})
            </h3>
            {history.length === 0 ? (
              <p className="mt-2 text-xs text-muted">No tracking updates recorded yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {history.map((entry, idx) => {
                  const updatedByName =
                    typeof entry.updatedBy === "object" && entry.updatedBy?.name
                      ? entry.updatedBy.name
                      : null;
                  return (
                    <li
                      key={entry._id || `${entry.status}-${idx}`}
                      className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <OrderStatusBadge status={entry.status} />
                          {updatedByName && (
                            <span className="text-[11px] text-muted">
                              by {updatedByName}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-muted">{entry.message}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-muted">
                        {formatTrackingDateTime(entry.updatedAt)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Inline confirmation dialog before saving status update */}
        {confirmOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
            <div
              role="alertdialog"
              aria-modal="true"
              className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                    selectedStatus === "Cancelled"
                      ? "bg-red-100 text-red-600"
                      : "bg-primary/10 text-primary"
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-base font-semibold text-foreground">
                    Confirm Status Update
                  </h4>
                  <p className="mt-1 text-sm text-muted">
                    Change order <strong>{currentOrder.orderNumber}</strong> from{" "}
                    <strong>{normalizedStatus}</strong> to{" "}
                    <strong>{selectedStatus}</strong>?
                  </p>
                  {selectedStatus === "Cancelled" && (
                    <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      Cancelling restores product stock and prevents further delivery updates.
                    </p>
                  )}
                  {selectedStatus === "Delivered" && (
                    <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                      The current date & time will be saved as the delivery date
                      {currentOrder.paymentMethod === "COD"
                        ? " and COD payment will be marked Paid."
                        : "."}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={savingStatus}
                  onClick={() => setConfirmOpen(false)}
                  className="h-11 rounded-xl border border-border bg-white px-4 text-sm font-medium text-foreground hover:bg-neutral-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingStatus}
                  onClick={applyStatusUpdate}
                  className={`flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60 ${
                    selectedStatus === "Cancelled"
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-primary hover:bg-primary-hover"
                  }`}
                >
                  {savingStatus && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirm Update
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
