"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, X, ArrowRight, Loader2, Tag, ArrowLeft } from "lucide-react";
import { formatPrice, getEffectivePrice } from "@/lib/format";
import ProductImage from "@/components/ui/ProductImage";

const QUICK_SEARCH_TERMS = [
  "T-Shirts",
  "Shirts",
  "Linen",
  "Jeans",
  "Hoodies",
  "Jackets",
  "Black",
  "Ivory",
];

function useDebouncedSuggestions(query) {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({
    suggestions: [],
    categories: [],
    brands: [],
  });

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ suggestions: [], categories: [], brands: [] });
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/products/suggestions?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        setResults({
          suggestions: data.suggestions || [],
          categories: data.categories || [],
          brands: data.brands || [],
        });
      } catch (err) {
        if (err.name !== "AbortError") {
          setResults({ suggestions: [], categories: [], brands: [] });
        }
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return { loading, results, setResults };
}

export function MobileSearchOverlay({ onClose, initialQuery = "" }) {
  const router = useRouter();
  const inputRef = useRef(null);
  const [query, setQuery] = useState(initialQuery);
  const { loading, results } = useDebouncedSuggestions(query);

  useEffect(() => {
    // Auto-focus search input and lock background scrolling
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  function runSearch(term) {
    const trimmed = term.trim();
    onClose();
    if (trimmed) {
      router.push(`/products?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/products");
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    runSearch(query);
  }

  const trimmed = query.trim();
  const hasAny =
    results.suggestions.length > 0 ||
    results.categories.length > 0 ||
    results.brands.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
      role="dialog"
      aria-modal="true"
      aria-label="Search clothing products"
    >
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground active:bg-neutral-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <form onSubmit={handleSubmit} className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tees, shirts, jeans..."
            enterKeyHint="search"
            autoComplete="off"
            className="h-11 w-full rounded-full border border-border bg-neutral-100 pl-10 pr-10 text-base text-foreground placeholder:text-muted focus:border-foreground focus:bg-white focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted active:bg-neutral-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </form>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        {!trimmed ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Popular Searches
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_SEARCH_TERMS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => runSearch(term)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-neutral-50 px-4 text-sm font-medium text-foreground active:bg-neutral-200"
                >
                  <Search className="h-3.5 w-3.5 text-muted" />
                  {term}
                </button>
              ))}
            </div>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted">
            <Loader2 className="h-5 w-5 animate-spin" />
            Searching...
          </div>
        ) : !hasAny ? (
          <div className="py-12 text-center">
            <p className="text-base font-semibold text-foreground">
              No matches for &ldquo;{trimmed}&rdquo;
            </p>
            <p className="mt-1.5 text-sm text-muted">
              Try &ldquo;linen&rdquo;, &ldquo;t-shirt&rdquo;, &ldquo;jeans&rdquo;, or &ldquo;hoodie&rdquo;.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {(results.categories.length > 0 || results.brands.length > 0) && (
              <div className="flex flex-wrap gap-2">
                {results.categories.map((cat) => (
                  <Link
                    key={`cat-${cat}`}
                    href={`/products?category=${encodeURIComponent(cat)}`}
                    onClick={onClose}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-neutral-100 px-3.5 text-xs font-medium text-foreground"
                  >
                    <Tag className="h-3.5 w-3.5 text-muted" />
                    {cat}
                  </Link>
                ))}
                {results.brands.map((b) => (
                  <Link
                    key={`brand-${b}`}
                    href={`/products?brand=${encodeURIComponent(b)}`}
                    onClick={onClose}
                    className="inline-flex min-h-9 items-center rounded-full border border-border px-3.5 text-xs font-medium text-muted"
                  >
                    {b}
                  </Link>
                ))}
              </div>
            )}

            {results.suggestions.length > 0 && (
              <ul className="divide-y divide-border rounded-2xl border border-border bg-white">
                {results.suggestions.map((item) => (
                  <li key={item._id}>
                    <Link
                      href={`/products/${item.slug || item._id}`}
                      onClick={onClose}
                      className="flex items-center gap-3.5 p-3 active:bg-neutral-50"
                    >
                      <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                        {item.images?.[0] && (
                          <ProductImage
                            src={item.images[0]}
                            alt={item.name}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {item.brand} &middot; {item.category}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-foreground">
                        {formatPrice(getEffectivePrice(item))}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              onClick={() => runSearch(trimmed)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white"
            >
              View all results for &ldquo;{trimmed}&rdquo;
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SearchBar({ initialQuery = "", className = "", onNavigate }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const { loading, results, setResults } = useDebouncedSuggestions(query);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = query.trim();
    setOpen(false);
    inputRef.current?.blur();
    if (onNavigate) onNavigate();
    if (trimmed) {
      router.push(`/products?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/products");
    }
  }

  function handleSuggestionClick() {
    setOpen(false);
    if (onNavigate) onNavigate();
  }

  const trimmed = query.trim();
  const hasAnyResult =
    results.suggestions.length > 0 ||
    results.categories.length > 0 ||
    results.brands.length > 0;

  return (
    <div ref={wrapperRef} className={`relative w-full ${className}`}>
      <form onSubmit={handleSubmit} role="search" className="relative w-full">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (trimmed) setOpen(true);
          }}
          placeholder="Search shirts, t-shirts, jeans, brands..."
          aria-label="Search clothing products"
          autoComplete="off"
          className="h-11 w-full rounded-full border border-border bg-neutral-100/80 pl-10 pr-10 text-base text-foreground placeholder:text-muted transition-colors focus:border-foreground focus:bg-white focus:outline-none sm:text-sm"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResults({ suggestions: [], categories: [], brands: [] });
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-neutral-200 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </form>

      {open && trimmed.length > 0 && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border border-border bg-white shadow-xl">
          {loading ? (
            <div className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              Searching products...
            </div>
          ) : !hasAnyResult ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm font-medium text-foreground">
                No matches for &ldquo;{trimmed}&rdquo;
              </p>
              <p className="mt-1 text-xs text-muted">
                Try searching &ldquo;shirt&rdquo;, &ldquo;linen&rdquo;, &ldquo;jeans&rdquo;, or &ldquo;hoodie&rdquo;.
              </p>
            </div>
          ) : (
            <div className="max-h-[70vh] overflow-y-auto divide-y divide-border">
              {(results.categories.length > 0 || results.brands.length > 0) && (
                <div className="flex flex-wrap gap-2 px-3.5 py-3">
                  {results.categories.map((cat) => (
                    <Link
                      key={`cat-${cat}`}
                      href={`/products?category=${encodeURIComponent(cat)}`}
                      onClick={handleSuggestionClick}
                      className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-foreground hover:bg-neutral-200"
                    >
                      <Tag className="h-3 w-3 text-muted" />
                      {cat}
                    </Link>
                  ))}
                  {results.brands.map((b) => (
                    <Link
                      key={`brand-${b}`}
                      href={`/products?brand=${encodeURIComponent(b)}`}
                      onClick={handleSuggestionClick}
                      className="inline-flex items-center rounded-full border border-border px-3 py-1 text-xs font-medium text-muted hover:border-foreground hover:text-foreground"
                    >
                      {b}
                    </Link>
                  ))}
                </div>
              )}

              {results.suggestions.length > 0 && (
                <ul className="py-1">
                  {results.suggestions.map((item) => (
                    <li key={item._id}>
                      <Link
                        href={`/products/${item.slug || item._id}`}
                        onClick={handleSuggestionClick}
                        className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-neutral-50"
                      >
                        <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-md bg-neutral-100">
                          {item.images?.[0] && (
                            <ProductImage
                              src={item.images[0]}
                              alt={item.name}
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {item.name}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {item.brand} &middot; {item.category}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-semibold text-foreground">
                            {formatPrice(getEffectivePrice(item))}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <button
                type="button"
                onClick={handleSubmit}
                className="flex w-full items-center justify-center gap-1.5 bg-neutral-50 px-4 py-3 text-xs font-semibold text-foreground transition-colors hover:bg-neutral-100"
              >
                View all results for &ldquo;{trimmed}&rdquo;
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
