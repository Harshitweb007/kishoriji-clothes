"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ShoppingBag,
  User,
  Search,
  Menu,
  X,
  LayoutDashboard,
  LogOut,
  Package,
} from "lucide-react";
import { MAIN_NAV, SITE_CONFIG } from "@/lib/constants";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import SearchBar, { MobileSearchOverlay } from "@/components/layout/SearchBar";

function NavbarInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { cart } = useCart();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const seasonParam = (searchParams.get("season") || "").toLowerCase();

  useEffect(() => {
    if (!userMenuOpen) return;
    function handleClickOutside(e) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === "Escape") setUserMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [userMenuOpen]);

  function isActive(key) {
    if (key === "contact") return pathname === "/contact";
    if (key === "winter") return pathname === "/products" && seasonParam === "winter";
    if (key === "summer") return pathname === "/products" && seasonParam === "summer";
    if (key === "shop-all") return pathname === "/products" && !seasonParam;
    return false;
  }

  async function handleLogout() {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    await logout();
    showToast("Signed out successfully", "info");
    router.push("/");
  }

  return (
    <>
      <div className="border-b border-[#c49a3c]/45 bg-primary px-3 py-1.5 text-center text-[11px] font-medium tracking-wide text-[#fdf6e7] sm:text-xs">
        Season Sale Live &middot; Free delivery above ₹1,499
      </div>

      <header
        className="sticky top-0 z-40 w-full border-b border-border bg-[#fffdf9]/95 backdrop-blur-md"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-1 px-2 sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
          {/* Left: Mobile menu button + Brand Logo */}
          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground active:bg-cream md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              href="/"
              className="flex min-w-0 items-center gap-1.5 text-foreground sm:gap-2.5"
            >
              <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[#d9c496] bg-white sm:h-11 sm:w-11">
                <Image
                  src="/images/logo.jpg"
                  alt={`${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}`}
                  fill
                  sizes="(min-width: 640px) 44px, 36px"
                  className="object-contain p-0.5"
                  priority
                />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-bold leading-tight tracking-tight text-primary sm:text-lg">
                  {SITE_CONFIG.name}
                </span>
                <span className="hidden truncate text-[10px] font-medium uppercase tracking-[0.12em] text-[#8c6820] sm:block">
                  {SITE_CONFIG.tagline}
                </span>
              </span>
            </Link>
          </div>

          {/* Center: EXACTLY 4 Main Navigation Sections */}
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {MAIN_NAV.map((item) => {
              const active = isActive(item.key);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`whitespace-nowrap text-sm transition-colors ${
                    active
                      ? "font-semibold text-primary underline decoration-[#b8892b] decoration-2 underline-offset-8"
                      : "font-medium text-muted hover:text-primary"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Search, Cart & User Account icons */}
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
              className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors active:bg-neutral-100 hover:bg-neutral-100"
            >
              <Search className="h-5 w-5" />
            </button>

            <Link
              href="/cart"
              aria-label={`Shopping cart with ${cart.itemCount} items`}
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors active:bg-neutral-100 hover:bg-neutral-100"
            >
              <ShoppingBag className="h-5 w-5" />
              {cart.itemCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-white">
                  {cart.itemCount > 99 ? "99+" : cart.itemCount}
                </span>
              )}
            </Link>

            {user ? (
              <div ref={userMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  aria-label="Account menu"
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors active:bg-neutral-100 hover:bg-neutral-100"
                >
                  <User className="h-5 w-5" />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-12 z-50 w-60 max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl border border-border bg-white shadow-xl"
                  >
                    <div className="border-b border-border bg-neutral-50 px-4 py-3">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                      {user.role === "admin" && (
                        <span className="mt-1.5 inline-block rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                          Admin
                        </span>
                      )}
                    </div>

                    <div className="p-1.5">
                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-neutral-100"
                      >
                        <Package className="h-4 w-4 shrink-0 text-muted" />
                        <span>My Orders / Track Order</span>
                      </Link>

                      {user.role === "admin" && (
                        <Link
                          href="/admin"
                          role="menuitem"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-neutral-100"
                        >
                          <LayoutDashboard className="h-4 w-4 shrink-0 text-muted" />
                          <span>Admin Dashboard</span>
                        </Link>
                      )}

                      <div className="my-1 border-t border-border" />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50 active:bg-red-100"
                      >
                        <LogOut className="h-4 w-4 shrink-0" />
                        <span>Log Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                aria-label="Sign in"
                className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors active:bg-neutral-100 hover:bg-neutral-100"
              >
                <User className="h-5 w-5" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Full-screen search drawer (works seamlessly on both mobile & desktop) */}
      {searchOpen && (
        <div className="md:hidden">
          <MobileSearchOverlay onClose={() => setSearchOpen(false)} />
        </div>
      )}

      {searchOpen && (
        <div className="fixed inset-0 z-50 hidden md:block">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setSearchOpen(false)}
          />
          <div className="relative z-10 border-b border-border bg-white px-6 py-5 shadow-xl">
            <div className="mx-auto flex max-w-2xl items-center gap-3">
              <div className="flex-1">
                <SearchBar onNavigate={() => setSearchOpen(false)} />
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-neutral-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile slide-over menu — strictly 4 main sections + account quick links */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className="fixed inset-y-0 left-0 flex w-72 max-w-[82vw] flex-col bg-white shadow-2xl"
            style={{
              paddingTop: "env(safe-area-inset-top)",
              paddingBottom: "env(safe-area-inset-bottom)",
            }}
          >
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border/80 bg-white">
                  <Image
                    src="/images/logo.jpg"
                    alt={`${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}`}
                    fill
                    sizes="40px"
                    className="object-contain p-0.5"
                  />
                </span>
                <div className="min-w-0">
                  <span className="block truncate text-sm font-bold leading-tight text-[#0d2a5c]">
                    {SITE_CONFIG.name}
                  </span>
                  <span className="block truncate text-[10px] font-medium uppercase tracking-[0.12em] text-[#0d2a5c]/70">
                    {SITE_CONFIG.tagline}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-full active:bg-neutral-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav aria-label="Mobile menu" className="flex-1 overflow-y-auto px-3 py-4">
              <div className="flex flex-col gap-1">
                {MAIN_NAV.map((item) => {
                  const active = isActive(item.key);
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex min-h-12 items-center rounded-xl px-4 text-[15px] ${
                        active
                          ? "bg-primary font-semibold text-white"
                          : "font-medium text-foreground active:bg-neutral-100"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>

              <div className="my-5 border-t border-border" />
              <div className="flex flex-col gap-1">
                {user ? (
                  <>
                    <Link
                      href="/profile"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex min-h-12 items-center gap-3 rounded-xl px-4 text-[15px] font-medium text-foreground active:bg-neutral-100"
                    >
                      <Package className="h-4 w-4 text-muted" />
                      My Orders / Track Order
                    </Link>
                    {user.role === "admin" && (
                      <Link
                        href="/admin"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex min-h-12 items-center gap-3 rounded-xl px-4 text-[15px] font-medium text-foreground active:bg-neutral-100"
                      >
                        <LayoutDashboard className="h-4 w-4 text-muted" />
                        Admin Dashboard
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex min-h-12 w-full items-center gap-3 rounded-xl px-4 text-left text-[15px] font-medium text-red-600 active:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-12 items-center rounded-xl px-4 text-[15px] font-medium text-foreground active:bg-neutral-100"
                  >
                    Sign In / Register
                  </Link>
                )}
              </div>
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}

export default function Navbar() {
  return (
    <Suspense
      fallback={
        <header className="h-14 w-full border-b border-border bg-white sm:h-16" />
      }
    >
      <NavbarInner />
    </Suspense>
  );
}
