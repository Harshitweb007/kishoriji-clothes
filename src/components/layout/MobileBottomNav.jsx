"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LayoutGrid, Snowflake, Sun, Mail } from "lucide-react";

function MobileBottomNavInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Hide on pages with their own sticky purchase/checkout bottom bar and inside Admin
  const isProductDetail = /^\/products\/[^/]+$/.test(pathname || "");
  if (
    isProductDetail ||
    pathname === "/cart" ||
    pathname === "/checkout" ||
    pathname?.startsWith("/admin")
  ) {
    return null;
  }

  const season = (searchParams.get("season") || "").toLowerCase();

  const items = [
    {
      label: "Shop All",
      href: "/products",
      icon: LayoutGrid,
      active: pathname === "/products" && !season,
    },
    {
      label: "Winter",
      href: "/products?season=winter",
      icon: Snowflake,
      active: pathname === "/products" && season === "winter",
    },
    {
      label: "Summer",
      href: "/products?season=summer",
      icon: Sun,
      active: pathname === "/products" && season === "summer",
    },
    {
      label: "Contact",
      href: "/contact",
      icon: Mail,
      active: pathname === "/contact",
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-[#fffdf9]/95 backdrop-blur-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="grid h-16 grid-cols-4 items-center">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] transition-colors active:scale-95 ${
                item.active
                  ? "font-semibold text-primary"
                  : "font-medium text-muted"
              }`}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={item.active ? 2.25 : 1.75}
                aria-hidden="true"
              />
              <span className="leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export default function MobileBottomNav() {
  return (
    <Suspense fallback={null}>
      <MobileBottomNavInner />
    </Suspense>
  );
}
