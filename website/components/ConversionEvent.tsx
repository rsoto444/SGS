"use client";
import { useEffect } from "react";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    slpGaInit?: () => boolean;
    slpGaConfigured?: boolean;
  }
}

// Fires one GA4 event when a thank-you page opens with ?form=<type>, which
// /api/lead adds ONLY when the submission was forwarded to GoHighLevel.
// Spam, honeypot and dropped submissions land on the plain thank-you URL, so
// they are not counted. Each event name is separate so listing submissions,
// contact messages and newsletter signups can be reported on their own.
const EVENT_BY_FORM: Record<string, string> = {
  "new-listing": "listing_submission",
  contact: "contact_submission",
  newsletter: "newsletter_signup",
  "lead-referral": "match_request",
  "business-inquiry": "business_inquiry",
};

export default function ConversionEvent() {
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const form = params.get("form") ?? "";
    const name = EVENT_BY_FORM[form];
    if (!name) return;
    // Same helper as the inline init script: queues js/config first if that
    // has not happened yet, and returns false off the live domain.
    if (!window.slpGaInit || !window.slpGaInit() || !window.gtag) return;
    window.gtag("event", name, { form_type: form });
    // Remove ?form from this history entry so a reload or Back/Forward to this
    // page does not count the same submission twice. The next real submission
    // arrives from /api/lead with ?form again, so it is counted.
    // Next.js copies its router state into history.state, so passing the
    // current state keeps client-side navigation working.
    params.delete("form");
    const qs = params.toString();
    history.replaceState(history.state, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
  }, []);
  return null;
}
