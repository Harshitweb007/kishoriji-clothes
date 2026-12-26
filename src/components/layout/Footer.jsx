import Link from "next/link";
import Image from "next/image";
import { Mail, Phone, MapPin } from "lucide-react";
import { MAIN_NAV, SITE_CONFIG } from "@/lib/constants";

export default function Footer() {
  return (
    <footer className="pb-safe-bar mt-auto border-t border-[#dfd0b1] bg-[#f4ebd8]/65 md:pb-0">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-9 sm:px-6 lg:grid-cols-3 lg:gap-8 lg:px-8 lg:py-12">
        <div className="col-span-2 lg:col-span-1">
          <div className="flex items-center gap-3">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#d9c496] bg-white shadow-xs">
              <Image
                src="/images/logo.jpg"
                alt={`${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}`}
                fill
                sizes="56px"
                className="object-contain p-0.5"
              />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight text-primary">
                {SITE_CONFIG.name}
              </p>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#8c6820]">
                {SITE_CONFIG.tagline}
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {SITE_CONFIG.description}
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground sm:text-sm sm:normal-case sm:tracking-normal">
            Explore
          </h3>
          <ul className="mt-2.5 space-y-2">
            {MAIN_NAV.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="text-sm text-muted transition-colors hover:text-foreground"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/policies"
                className="text-sm text-muted transition-colors hover:text-foreground"
              >
                No Return &amp; No Refund Policy
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground sm:text-sm sm:normal-case sm:tracking-normal">
            Contact
          </h3>
          <ul className="mt-2.5 space-y-2 text-sm text-muted">
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0" />
              <span className="break-all">{SITE_CONFIG.supportEmail}</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0" />
              <span>{SITE_CONFIG.supportPhone}</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{SITE_CONFIG.address}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border px-4 py-4 text-center text-xs text-muted">
        <p>
          &copy; {new Date().getFullYear()} Zg Harshit. All rights reserved.
          {" "}&middot;{" "}
          <Link href="/policies" className="underline hover:text-foreground">
            No Return &middot; No Refund Policy
          </Link>
        </p>
      </div>
    </footer>
  );
}
