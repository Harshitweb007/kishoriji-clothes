"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Search,
  Eye,
  Trash2,
  X,
  Mail,
  Phone,
  Clock,
  Loader2,
  Inbox,
} from "lucide-react";
import { CONTACT_STATUSES } from "@/lib/constants";
import { useToast } from "@/context/ToastContext";
import Pagination from "@/components/ui/Pagination";

const QUERIES_PER_PAGE = 10;

const STATUS_BADGE = {
  New: "bg-red-50 text-red-700 border-red-200",
  "In Progress": "bg-amber-50 text-amber-800 border-amber-200",
  Resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export default function ContactQueriesTab({ onCountsChange }) {
  const { showToast } = useToast();
  const onCountsChangeRef = useRef(onCountsChange);
  onCountsChangeRef.current = onCountsChange;

  const [queries, setQueries] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [newCount, setNewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const [activeQuery, setActiveQuery] = useState(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, sortOrder]);

  const fetchQueries = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("q", debouncedSearch);
      if (statusFilter !== "all") params.set("status", statusFilter);
      params.set("sort", sortOrder);

      const res = await fetch(`/api/contact?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load contact queries.");
        setQueries([]);
        return;
      }

      setQueries(data.queries || []);
      setTotalCount(data.totalCount ?? 0);
      setNewCount(data.newCount ?? 0);
      if (onCountsChangeRef.current) {
        onCountsChangeRef.current({
          totalQueries: data.totalCount ?? 0,
          newQueriesCount: data.newCount ?? 0,
        });
      }
    } catch {
      setError("Network error while loading contact queries.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, sortOrder]);

  useEffect(() => {
    fetchQueries();
  }, [fetchQueries]);

  async function handleStatusUpdate(id, nextStatus) {
    try {
      const res = await fetch(`/api/contact/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not update query status.", "error");
        return;
      }
      showToast(`Query marked "${nextStatus}"`, "success");
      if (activeQuery?._id === id) {
        setActiveQuery((prev) => (prev ? { ...prev, status: nextStatus } : null));
      }
      fetchQueries();
    } catch {
      showToast("Network error while updating status.", "error");
    }
  }

  async function handleDelete(id, name) {
    if (!window.confirm(`Delete contact query from "${name}"?`)) return;
    try {
      const res = await fetch(`/api/contact/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not delete query.", "error");
        return;
      }
      showToast("Query deleted", "info");
      if (activeQuery?._id === id) setActiveQuery(null);
      fetchQueries();
    } catch {
      showToast("Network error while deleting query.", "error");
    }
  }

  return (
    <div className="space-y-4">
      {/* Summary & Search/Filter/Sort Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-foreground">
            Total: {totalCount}
          </span>
          {newCount > 0 && (
            <span className="inline-flex items-center rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">
              {newCount} New / Unread
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              className="h-10 w-full rounded-xl border border-border bg-neutral-50 pl-9 pr-3 text-base focus:border-foreground focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-border bg-white px-3 text-xs font-medium text-foreground focus:border-foreground focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {CONTACT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort queries"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="h-10 rounded-xl border border-border bg-white px-3 text-xs font-medium text-foreground focus:border-foreground focus:outline-none"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[25vh] items-center justify-center rounded-2xl border border-border bg-white text-sm text-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading contact queries...
        </div>
      ) : queries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-white px-6 py-14 text-center">
          <Inbox className="h-10 w-10 text-muted" />
          <h3 className="mt-3 text-base font-semibold text-foreground">
            No contact queries found
          </h3>
          <p className="mt-1 text-sm text-muted">
            {debouncedSearch || statusFilter !== "all"
              ? "Try clearing your search or status filter."
              : "Customer inquiries submitted on the Contact page will appear here."}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {queries
              .slice((page - 1) * QUERIES_PER_PAGE, page * QUERIES_PER_PAGE)
              .map((q) => {
              const st = q.status || "New";
              return (
                <div
                  key={q._id}
                  className="space-y-3 rounded-2xl border border-border bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {q.name}
                      </p>
                      <p className="truncate text-xs text-muted">{q.email}</p>
                      {q.phone && (
                        <p className="text-xs text-muted">{q.phone}</p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                        STATUS_BADGE[st] || STATUS_BADGE.New
                      }`}
                    >
                      {st}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {q.subject}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted">
                      {q.message}
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      {new Date(q.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 border-t border-border pt-2.5">
                    <select
                      aria-label={`Change status for ${q.name}`}
                      value={st}
                      onChange={(e) => handleStatusUpdate(q._id, e.target.value)}
                      className="h-9 flex-1 rounded-lg border border-border bg-neutral-50 px-2.5 text-xs font-medium text-foreground"
                    >
                      {CONTACT_STATUSES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setActiveQuery(q)}
                      aria-label={`View message from ${q.name}`}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white px-3 text-xs font-medium text-foreground"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(q._id, q.name)}
                      aria-label={`Delete query from ${q.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-border bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-3">Customer Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {queries
                    .slice((page - 1) * QUERIES_PER_PAGE, page * QUERIES_PER_PAGE)
                    .map((q) => {
                    const st = q.status || "New";
                    return (
                      <tr key={q._id} className="hover:bg-neutral-50/70">
                        <td className="px-4 py-3 font-medium text-foreground">
                          {q.name}
                        </td>
                        <td className="px-4 py-3 text-muted">{q.email}</td>
                        <td className="px-4 py-3 text-muted">
                          {q.phone || "—"}
                        </td>
                        <td className="max-w-[200px] truncate px-4 py-3 text-foreground">
                          {q.subject}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                          {new Date(q.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Change status for ${q.name}`}
                            value={st}
                            onChange={(e) =>
                              handleStatusUpdate(q._id, e.target.value)
                            }
                            className={`h-8 rounded-full border px-2.5 text-xs font-semibold focus:outline-none ${
                              STATUS_BADGE[st] || STATUS_BADGE.New
                            }`}
                          >
                            {CONTACT_STATUSES.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setActiveQuery(q)}
                              aria-label={`View query from ${q.name}`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-neutral-100 hover:text-foreground"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(q._id, q.name)}
                              aria-label={`Delete query from ${q.name}`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            page={page}
            totalItems={queries.length}
            pageSize={QUERIES_PER_PAGE}
            itemLabel="queries"
            onPageChange={setPage}
          />
        </>
      )}

      {/* Full Message Modal */}
      {activeQuery && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-6">
          <div
            className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h3 className="text-base font-semibold text-foreground">
                Query Details
              </h3>
              <button
                type="button"
                onClick={() => setActiveQuery(null)}
                aria-label="Close query details"
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-neutral-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="space-y-2 rounded-xl border border-border bg-neutral-50 p-4 text-sm">
                <p className="font-semibold text-foreground">
                  {activeQuery.name}
                </p>
                <p className="flex items-center gap-2 text-muted">
                  <Mail className="h-4 w-4 shrink-0" />
                  <a
                    href={`mailto:${activeQuery.email}`}
                    className="break-all hover:underline"
                  >
                    {activeQuery.email}
                  </a>
                </p>
                {activeQuery.phone && (
                  <p className="flex items-center gap-2 text-muted">
                    <Phone className="h-4 w-4 shrink-0" />
                    <a
                      href={`tel:${activeQuery.phone}`}
                      className="hover:underline"
                    >
                      {activeQuery.phone}
                    </a>
                  </p>
                )}
                <p className="flex items-center gap-2 text-xs text-muted">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  {new Date(activeQuery.createdAt).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Subject
                </p>
                <p className="mt-1 text-base font-semibold text-foreground">
                  {activeQuery.subject}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Message
                </p>
                <p className="mt-1.5 whitespace-pre-wrap rounded-xl border border-border bg-white p-4 text-sm leading-relaxed text-neutral-800">
                  {activeQuery.message}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-muted">
                  Status
                </label>
                <select
                  value={activeQuery.status || "New"}
                  onChange={(e) =>
                    handleStatusUpdate(activeQuery._id, e.target.value)
                  }
                  className="mt-1.5 h-11 w-full rounded-xl border border-border bg-white px-3.5 text-sm font-medium text-foreground focus:border-foreground focus:outline-none"
                >
                  {CONTACT_STATUSES.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border px-5 py-3.5">
              <button
                type="button"
                onClick={() => handleDelete(activeQuery._id, activeQuery.name)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-red-200 px-4 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Query
              </button>
              <button
                type="button"
                onClick={() => setActiveQuery(null)}
                className="min-h-10 rounded-full bg-primary px-5 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
