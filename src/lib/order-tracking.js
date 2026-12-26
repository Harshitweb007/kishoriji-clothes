import { ORDER_TRACKING_STEPS } from "@/lib/constants";

/**
 * Maps legacy pre-tracking statuses to the current canonical status names.
 */
export const LEGACY_ORDER_STATUS_MAP = {
  Pending: "Order Received",
  Confirmed: "Order Confirmed",
  Shipped: "Dispatched",
};

export function normalizeOrderStatus(status) {
  if (!status) return "Order Received";
  return LEGACY_ORDER_STATUS_MAP[status] || status;
}

export const ORDER_STATUS_MESSAGES = {
  "Order Received": "We have received your order.",
  "Order Confirmed": "Your order has been confirmed.",
  Dispatched: "Your order is on its way.",
  "Out for Delivery": "Your order is arriving soon.",
  Delivered: "Your order has been successfully delivered.",
  Cancelled: "This order has been cancelled.",
  Returned: "This order has been marked as returned.",
};

export const ORDER_STATUS_STYLES = {
  "Order Received": "bg-amber-50 text-amber-800 border-amber-200",
  "Order Confirmed": "bg-blue-50 text-blue-800 border-blue-200",
  Dispatched: "bg-indigo-50 text-indigo-800 border-indigo-200",
  "Out for Delivery": "bg-violet-50 text-violet-800 border-violet-200",
  Delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Cancelled: "bg-red-50 text-red-800 border-red-200",
  Returned: "bg-orange-50 text-orange-800 border-orange-200",
};

/**
 * Valid manual transitions from each canonical status.
 * Prevents regressions and blocks cancelled/returned orders from resuming delivery.
 */
export const ALLOWED_ORDER_TRANSITIONS = {
  "Order Received": ["Order Confirmed", "Cancelled"],
  "Order Confirmed": ["Dispatched", "Cancelled"],
  Dispatched: ["Out for Delivery", "Cancelled"],
  "Out for Delivery": ["Delivered", "Cancelled"],
  Delivered: ["Returned"],
  Cancelled: [],
  Returned: [],
};

export function getAllowedNextStatuses(currentStatus) {
  const normalized = normalizeOrderStatus(currentStatus);
  return ALLOWED_ORDER_TRANSITIONS[normalized] || [];
}

export function isValidOrderTransition(currentStatus, nextStatus) {
  const from = normalizeOrderStatus(currentStatus);
  const to = normalizeOrderStatus(nextStatus);
  if (from === to) return false;
  const allowed = ALLOWED_ORDER_TRANSITIONS[from] || [];
  return allowed.includes(to);
}

export function getDefaultStatusMessage(status) {
  const normalized = normalizeOrderStatus(status);
  return ORDER_STATUS_MESSAGES[normalized] || `Order status updated to ${normalized}.`;
}

/**
 * Returns chronological tracking history entries with normalized status names.
 * Falls back to the order creation timestamp ONLY if a pre-upgrade document
 * has no stored trackingHistory entries.
 */
export function getNormalizedTrackingHistory(order) {
  const raw = Array.isArray(order?.trackingHistory) ? order.trackingHistory : [];
  if (raw.length > 0) {
    return raw
      .map((entry) => ({
        _id: entry._id ? String(entry._id) : undefined,
        status: normalizeOrderStatus(entry.status),
        message: entry.message || getDefaultStatusMessage(entry.status),
        updatedAt: entry.updatedAt || order.createdAt,
        updatedBy: entry.updatedBy || null,
      }))
      .sort((a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime());
  }

  const normalized = normalizeOrderStatus(order?.orderStatus);
  const fallback = [
    {
      status: "Order Received",
      message: ORDER_STATUS_MESSAGES["Order Received"],
      updatedAt: order?.createdAt,
      updatedBy: null,
    },
  ];
  if (normalized !== "Order Received") {
    fallback.push({
      status: normalized,
      message: getDefaultStatusMessage(normalized),
      updatedAt: order?.deliveredAt || order?.updatedAt || order?.createdAt,
      updatedBy: null,
    });
  }
  return fallback;
}

/**
 * Computes step states (completed / current / pending) for the customer timeline.
 */
export function buildTrackingTimelineSteps(order) {
  const currentStatus = normalizeOrderStatus(order?.orderStatus);
  const history = getNormalizedTrackingHistory(order);

  const historyByStatus = new Map();
  for (const entry of history) {
    historyByStatus.set(entry.status, entry);
  }

  const isCancelled = currentStatus === "Cancelled";
  const isReturned = currentStatus === "Returned";
  const currentIdx = ORDER_TRACKING_STEPS.indexOf(currentStatus);

  return ORDER_TRACKING_STEPS.map((step, idx) => {
    const entry = historyByStatus.get(step) || null;
    let state = "pending";

    if (isCancelled) {
      state = entry ? "completed" : "cancelled";
    } else if (isReturned) {
      state = entry || idx <= ORDER_TRACKING_STEPS.length - 1 ? "completed" : "pending";
    } else if (currentStatus === "Delivered") {
      state = "completed";
    } else if (idx < currentIdx) {
      state = "completed";
    } else if (idx === currentIdx) {
      state = "current";
    }

    return {
      status: step,
      message: entry?.message || ORDER_STATUS_MESSAGES[step],
      updatedAt: entry?.updatedAt || null,
      state,
    };
  });
}

export function formatDeliveryDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatTrackingDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function toDateInputValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function serializeOrder(order) {
  if (!order) return order;
  const obj = typeof order.toObject === "function" ? order.toObject() : { ...order };
  const normalizedStatus = normalizeOrderStatus(obj.orderStatus);
  return {
    ...obj,
    orderStatus: normalizedStatus,
    trackingHistory: getNormalizedTrackingHistory({ ...obj, orderStatus: normalizedStatus }),
    estimatedDeliveryDate: obj.estimatedDeliveryDate || null,
    deliveredAt: obj.deliveredAt || null,
  };
}
