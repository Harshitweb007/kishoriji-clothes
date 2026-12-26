"use client";

import { ORDER_STATUS_STYLES, normalizeOrderStatus } from "@/lib/order-tracking";

export default function OrderStatusBadge({ status, className = "" }) {
  const normalized = normalizeOrderStatus(status);
  const style =
    ORDER_STATUS_STYLES[normalized] || "bg-neutral-100 text-neutral-800 border-neutral-200";

  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style} ${className}`}
    >
      {normalized}
    </span>
  );
}
