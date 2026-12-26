"use client";

import {
  Check,
  Clock,
  PackageCheck,
  Truck,
  XCircle,
  RotateCcw,
  Calendar,
  MapPinCheck,
} from "lucide-react";
import {
  ORDER_STATUS_MESSAGES,
  buildTrackingTimelineSteps,
  formatDeliveryDate,
  formatTrackingDateTime,
  normalizeOrderStatus,
} from "@/lib/order-tracking";

const STEP_ICONS = {
  "Order Received": Clock,
  "Order Confirmed": PackageCheck,
  Dispatched: Truck,
  "Out for Delivery": MapPinCheck,
  Delivered: Check,
};

export default function OrderTrackingTimeline({ order }) {
  const status = normalizeOrderStatus(order?.orderStatus);
  const steps = buildTrackingTimelineSteps(order);
  const isCancelled = status === "Cancelled";
  const isReturned = status === "Returned";
  const isDelivered = status === "Delivered";
  const estimatedDateText = formatDeliveryDate(order?.estimatedDeliveryDate);
  const deliveredDateText = formatDeliveryDate(order?.deliveredAt);
  const statusMessage = ORDER_STATUS_MESSAGES[status] || "";
  const history = Array.isArray(order?.trackingHistory) ? order.trackingHistory : [];

  const latestEntry = history.length > 0 ? history[history.length - 1] : null;
  const displayNotification = latestEntry?.message || statusMessage;

  return (
    <div className="space-y-5">
      {/* Status notification + Delivery date highlight */}
      <div
        className={`rounded-2xl border p-4 ${
          isCancelled
            ? "border-red-200 bg-red-50 text-red-900"
            : isReturned
              ? "border-orange-200 bg-orange-50 text-orange-900"
              : isDelivered
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-border bg-neutral-50 text-foreground"
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 min-w-0">
            {isCancelled ? (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            ) : isReturned ? (
              <RotateCcw className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
            ) : isDelivered ? (
              <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <Truck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold">{status}</p>
              <p className="mt-0.5 text-xs opacity-90 sm:text-sm">
                {displayNotification}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-white/90 px-3 py-2 text-xs font-medium text-foreground shadow-xs border border-black/5 shrink-0">
            <Calendar className="h-4 w-4 shrink-0 text-muted" />
            {isDelivered && deliveredDateText ? (
              <span>
                Delivered on <strong>{deliveredDateText}</strong>
              </span>
            ) : isCancelled ? (
              <span>Delivery cancelled</span>
            ) : isReturned ? (
              <span>Order returned</span>
            ) : estimatedDateText ? (
              <span>
                Estimated Delivery: <strong>{estimatedDateText}</strong>
              </span>
            ) : (
              <span className="text-muted">Estimated Delivery: To be updated</span>
            )}
          </div>
        </div>
      </div>

      {/* Sequential vertical timeline — clean and readable on 320px+ mobile */}
      <div className="rounded-2xl border border-border bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground sm:text-base">
          Tracking Timeline
        </h2>

        <ol className="mt-4">
          {steps.map((step, idx) => {
            const isLast = idx === steps.length - 1;
            const completed = step.state === "completed";
            const current = step.state === "current";
            const cancelledStep = step.state === "cancelled";
            const StepIcon = STEP_ICONS[step.status] || Clock;

            return (
              <li key={step.status} className="relative flex gap-3.5 pb-6 last:pb-0">
                {/* Vertical connector line */}
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[15px] top-8 h-[calc(100%-24px)] w-0.5 ${
                      completed ? "bg-emerald-500" : "bg-neutral-200"
                    }`}
                  />
                )}

                {/* Node */}
                <div
                  className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${
                    completed
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : current
                        ? "border-primary bg-primary text-white ring-4 ring-primary/15"
                        : cancelledStep
                          ? "border-neutral-200 bg-neutral-100 text-neutral-400"
                          : "border-neutral-200 bg-white text-neutral-400"
                  }`}
                >
                  {completed ? (
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  ) : (
                    <StepIcon className="h-4 w-4" />
                  )}
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${
                        completed || current ? "text-foreground" : "text-muted"
                      }`}
                    >
                      {step.status}
                    </p>
                    {current && (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                        Current Status
                      </span>
                    )}
                    {!completed && !current && (
                      <span className="text-[11px] font-medium text-muted">
                        {cancelledStep ? "Skipped" : "Pending"}
                      </span>
                    )}
                  </div>

                  {(completed || current) && (
                    <p className="mt-0.5 text-xs text-muted sm:text-sm">
                      {step.message}
                    </p>
                  )}

                  {step.updatedAt && (completed || current) && (
                    <p className="mt-1 text-[11px] font-medium text-muted">
                      {formatTrackingDateTime(step.updatedAt)}
                    </p>
                  )}
                </div>
              </li>
            );
          })}

          {/* Extra terminal step for Cancelled or Returned */}
          {(isCancelled || isReturned) && (() => {
            const terminalEntry = [...history]
              .reverse()
              .find((h) => h.status === status);
            return (
              <li className="relative flex gap-3.5 pt-1">
                <div
                  className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-white ${
                    isCancelled
                      ? "border-red-600 bg-red-600"
                      : "border-orange-500 bg-orange-500"
                  }`}
                >
                  {isCancelled ? (
                    <XCircle className="h-4 w-4" />
                  ) : (
                    <RotateCcw className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{status}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isCancelled
                          ? "bg-red-100 text-red-700"
                          : "bg-orange-100 text-orange-800"
                      }`}
                    >
                      Current Status
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted sm:text-sm">
                    {terminalEntry?.message || statusMessage}
                  </p>
                  {terminalEntry?.updatedAt && (
                    <p className="mt-1 text-[11px] font-medium text-muted">
                      {formatTrackingDateTime(terminalEntry.updatedAt)}
                    </p>
                  )}
                </div>
              </li>
            );
          })()}
        </ol>
      </div>

      {/* Full history log (shown when there are updates recorded) */}
      {history.length > 0 && (
        <div className="rounded-2xl border border-border bg-white p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-foreground">
            Tracking Updates ({history.length})
          </h3>
          <ul className="mt-3 divide-y divide-border">
            {[...history].reverse().map((entry, idx) => (
              <li
                key={entry._id || `${entry.status}-${idx}`}
                className="flex flex-col gap-0.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:text-sm"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-foreground">{entry.status}</span>
                  <span className="mx-1.5 text-muted">&middot;</span>
                  <span className="text-muted">{entry.message}</span>
                </div>
                <span className="shrink-0 text-[11px] text-muted">
                  {formatTrackingDateTime(entry.updatedAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
