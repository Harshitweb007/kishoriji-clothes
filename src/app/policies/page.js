import Link from "next/link";
import { ShieldAlert, Ban, Mail, Phone, MapPin, ArrowLeft } from "lucide-react";
import { SITE_CONFIG } from "@/lib/constants";

export const metadata = {
  title: "No Return & No Refund Policy",
  description: `Read the No Return and No Refund Policy for ${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}.`,
};

export default function PoliciesPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <Link
        href="/"
        className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Home
      </Link>

      <div className="mt-4">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d8b467]/60 bg-[#f4ebd8] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
          Store Policy
        </span>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-primary sm:text-3xl">
          No Return &amp; No Refund Policy
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
          At {SITE_CONFIG.name} — {SITE_CONFIG.tagline}, every item is prepared
          and checked carefully before dispatch. Please review our policy below
          before placing your order.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-border bg-white p-5 sm:p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <Ban className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-semibold text-foreground">
            No Return Policy
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            All orders placed on {SITE_CONFIG.name} are <strong>final</strong>.
            We do not accept returns or exchanges once an order has been
            delivered. Please verify product details, selected size, color,
            and shipping address carefully before completing checkout.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-white p-5 sm:p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-semibold text-foreground">
            No Refund Policy
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            We follow a strict <strong>no refund policy</strong>. Payments made
            via online payment (Razorpay) or Cash on Delivery are
            non-refundable once the order is confirmed and processed.
          </p>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-foreground">
          Important Notes
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
          <li>
            Please double-check your chosen size, color, quantity, and complete
            delivery address before placing your order.
          </li>
          <li>
            Since our crochet products are handcrafted with care, minor
            variations in color shade or texture are natural and not considered
            defects.
          </li>
          <li>
            If you have any questions about sizing, colors, or an order before
            purchasing, please reach out to us first — we are happy to help!
          </li>
        </ul>
      </section>

      <section className="mt-6 rounded-2xl border border-[#d9c496] bg-[#f4ebd8]/60 p-5 sm:p-6">
        <h2 className="text-base font-semibold text-primary">
          Need Help? Contact Us
        </h2>
        <ul className="mt-3 space-y-2.5 text-sm text-foreground">
          <li className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 shrink-0 text-primary" />
            <a
              href={`mailto:${SITE_CONFIG.supportEmail}`}
              className="break-all hover:underline"
            >
              {SITE_CONFIG.supportEmail}
            </a>
          </li>
          <li className="flex items-center gap-2.5">
            <Phone className="h-4 w-4 shrink-0 text-primary" />
            <a href={`tel:${SITE_CONFIG.supportPhone.replace(/\s+/g, "")}`} className="hover:underline">
              {SITE_CONFIG.supportPhone}
            </a>
          </li>
          <li className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>{SITE_CONFIG.address}</span>
          </li>
        </ul>
      </section>
    </main>
  );
}
