"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, Phone, MapPin, Clock, CheckCircle2, Loader2 } from "lucide-react";
import { SITE_CONFIG } from "@/lib/constants";
import { useToast } from "@/context/ToastContext";

export default function ContactPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send your message.");
        setSubmitting(false);
        return;
      }

      setSent(true);
      setForm({ name: "", email: "", phone: "", subject: "", message: "" });
      showToast("Message sent successfully!", "success");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "mt-1.5 h-12 w-full rounded-xl border border-border bg-white px-3.5 text-base text-foreground focus:border-foreground focus:outline-none sm:h-11 sm:text-sm";

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="max-w-xl">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Contact Us
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Have a question about sizing, orders, or our seasonal collections?
          Send us a message and our team will reply promptly.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-5">
        {/* Contact Info */}
        <section className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-border bg-white p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Customer Support
            </h2>
            <ul className="mt-4 space-y-4 text-sm text-muted">
              <li className="flex items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 shrink-0 text-foreground" />
                <div>
                  <p className="font-medium text-foreground">Email</p>
                  <p className="break-all">{SITE_CONFIG.supportEmail}</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Phone className="mt-0.5 h-5 w-5 shrink-0 text-foreground" />
                <div>
                  <p className="font-medium text-foreground">Phone</p>
                  <p>{SITE_CONFIG.supportPhone}</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-foreground" />
                <div>
                  <p className="font-medium text-foreground">Studio Address</p>
                  <p>{SITE_CONFIG.address}</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-foreground" />
                <div>
                  <p className="font-medium text-foreground">Hours</p>
                  <p>{SITE_CONFIG.supportHours}</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#d9c496] bg-[#f4ebd8]/60 p-5">
            <h2 className="text-sm font-semibold text-primary">
              No Return &amp; No Refund Policy
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">
              All orders are final. We do not accept returns or offer refunds
              after confirmation. Please double-check size, color, and address
              before ordering, or ask us here anytime.
            </p>
            <Link
              href="/policies"
              className="mt-2.5 inline-block text-xs font-semibold text-primary underline hover:text-primary-hover"
            >
              Read full policy
            </Link>
          </div>
        </section>

        {/* Contact Form */}
        <section className="rounded-2xl border border-border bg-white p-5 sm:p-6 lg:col-span-3">
          {sent ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-600" />
              <h2 className="mt-4 text-xl font-semibold text-foreground">
                Message Received
              </h2>
              <p className="mt-2 max-w-sm text-sm text-muted">
                Thank you for contacting {SITE_CONFIG.name}. We&apos;ll get back to
                you within 24 hours.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-6 min-h-11 rounded-full border border-border px-6 text-sm font-medium text-foreground hover:bg-neutral-50"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="text-base font-semibold text-foreground">
                Send a Message
              </h2>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="c-name" className="block text-sm font-medium text-foreground">
                    Your Name
                  </label>
                  <input
                    id="c-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Full name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="c-email" className="block text-sm font-medium text-foreground">
                    Email Address
                  </label>
                  <input
                    id="c-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="you@example.com"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="c-phone" className="block text-sm font-medium text-foreground">
                    Phone (optional)
                  </label>
                  <input
                    id="c-phone"
                    type="tel"
                    inputMode="numeric"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="c-subject" className="block text-sm font-medium text-foreground">
                    Subject
                  </label>
                  <input
                    id="c-subject"
                    type="text"
                    required
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="Order help, sizing..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="c-message" className="block text-sm font-medium text-foreground">
                  Message
                </label>
                <textarea
                  id="c-message"
                  rows={4}
                  required
                  minLength={10}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="How can we help you?"
                  className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-base text-foreground focus:border-foreground focus:outline-none sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60 sm:w-auto sm:px-8"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Send Message
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
