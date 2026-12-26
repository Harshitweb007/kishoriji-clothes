"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

function buildPageNumbers(current, total) {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("…-left");
  for (let i = start; i <= end; i += 1) pages.push(i);
  if (end < total - 1) pages.push("…-right");
  pages.push(total);
  return pages;
}

export default function Pagination({
  page = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  itemLabel = "items",
  compact = false,
  className = "",
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= 0 || totalPages <= 1) {
    return null;
  }

  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);
  const pageNumbers = buildPageNumbers(safePage, totalPages);

  return (
    <div
      className={`flex flex-col items-center justify-between gap-2.5 sm:flex-row ${
        compact ? "pt-3" : "mt-5"
      } ${className}`}
    >
      <p className="text-xs text-muted">
        Showing <span className="font-semibold text-foreground">{startIdx}–{endIdx}</span> of{" "}
        <span className="font-semibold text-foreground">{totalItems}</span> {itemLabel}
      </p>

      <nav aria-label="Pagination" className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
          className="inline-flex h-9 items-center gap-1 rounded-full border border-border bg-white px-3 text-xs font-medium text-foreground transition-colors hover:bg-cream disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className={compact ? "sr-only" : "hidden sm:inline"}>Prev</span>
        </button>

        {/* Compact page indicator on very small screens or compact cards */}
        <span
          className={`px-2 text-xs font-medium text-muted ${
            compact ? "inline" : "inline sm:hidden"
          }`}
        >
          {safePage} / {totalPages}
        </span>

        {/* Numbered buttons on sm+ (when not compact) */}
        {!compact && (
          <div className="hidden items-center gap-1 sm:flex">
            {pageNumbers.map((num) =>
              typeof num === "string" ? (
                <span key={num} className="px-1.5 text-xs text-muted">
                  …
                </span>
              ) : (
                <button
                  key={num}
                  type="button"
                  onClick={() => onPageChange(num)}
                  aria-current={num === safePage ? "page" : undefined}
                  className={`flex h-9 min-w-9 items-center justify-center rounded-full px-2.5 text-xs font-semibold transition-colors ${
                    num === safePage
                      ? "bg-primary text-white shadow-xs"
                      : "border border-border bg-white text-foreground hover:bg-cream"
                  }`}
                >
                  {num}
                </button>
              )
            )}
          </div>
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
          className="inline-flex h-9 items-center gap-1 rounded-full border border-border bg-white px-3 text-xs font-medium text-foreground transition-colors hover:bg-cream disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span className={compact ? "sr-only" : "hidden sm:inline"}>Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </nav>
    </div>
  );
}
