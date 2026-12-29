import { NextResponse } from "next/server";
import { site } from "@/lib/site.config";
import { checkSpam, RecentTracker, tooFast, type LeadFields } from "@/lib/spam";
import { emailBlockedSubmission } from "@/lib/spam-alert";

// Spam never reaches GoHighLevel. A dropped submission still gets the normal
// thank-you page, so the sender learns nothing, and is written to the log
// (and to SPAM_LOG_WEBHOOK_URL when that is set) so a wrongly dropped lead can be found.
const TEN_MINUTES = 10 * 60 * 1000;
// Someone can fairly ask a few listed businesses for a quote in one sitting, so the limit is loose.
const perSender = new RecentTracker(TEN_MINUTES, 6);
const repeats = new RecentTracker(TEN_MINUTES, 1);
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

async function logDrop(reason: string, type: string, f: LeadFields, ip: string, page: string) {
  const entry = { dropped: reason, type, ...f, message: (f.message ?? "").slice(0, 600), page, ip, at: new Date().toISOString() };
  console.warn("[lead-dropped]", JSON.stringify(entry));
  await emailBlockedSubmission("shoplocalprovo.com", reason, entry);
  const hook = process.env.SPAM_LOG_WEBHOOK_URL;
  if (!hook) return;
  try {
    await fetch(hook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(entry), signal: AbortSignal.timeout(4000) });
  } catch {
    // The log is a convenience. Never let it break the form.
  }
}

// Every form on the site posts here; this forwards to the GHL inbound webhook.
// /service-page collects the webhook up front and writes it into site.config.ts
// as `leadWebhook`. Until then, submissions return a clear error instead of
// vanishing - a lead disappearing silently is the worst failure a money page has.

export async function POST(request: Request) {
  const form = await request.formData();
  const payload = Object.fromEntries(form.entries());

  // Honeypot: real people never fill this hidden field. Pretend success to bots.
  // Newsletter signups land on their own thank-you page so conversions stay separate.
  const done = payload.type === "newsletter" ? "/thank-you/newsletter" : "/thank-you";
  if (payload.company_website) return NextResponse.redirect(new URL(done, request.url), 303);
  delete payload.company_website;

  // Spam checks. Every form: the fill-time check, the send limit, and the two rules that
  // need no judgment (WhatsApp or Telegram links, three or more links).
  // Contact and quote forms also get the sales-pitch score. Add-a-business does not:
  // an owner describing their own business ("we offer...") is supposed to sound like selling.
  const type = text(payload.type);
  const elapsed = text(payload.fs_e);
  delete payload.fs_e;
  const fields: LeadFields = {
    name: text(payload.name),
    email: text(payload.email),
    phone: text(payload.phone),
    business: text(payload.business_name),
    message: [text(payload.message), text(payload.description)].filter(Boolean).join("\n"),
  };
  const scored = type === "contact" || type === "lead-referral" || type === "business-inquiry";
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  let drop = "";
  // The newsletter form is one field and a tick box: a real person with autofill can be quick.
  if (type !== "newsletter" && tooFast(elapsed)) drop = "too-fast";
  if (!drop) {
    const verdict = checkSpam(fields, scored ? 4 : Infinity);
    if (verdict.spam) drop = `content:${verdict.reason}`;
  }
  if (!drop && ip !== "unknown" && perSender.over(ip)) drop = "rate-limit";
  if (!drop && type !== "newsletter" && fields.message) {
    const key = [type, text(payload.listing), fields.email || fields.phone, fields.message.toLowerCase().replace(/\s+/g, " ").slice(0, 500)].join("|");
    if (repeats.over(key)) drop = "duplicate";
  }
  if (drop) {
    await logDrop(drop, type, fields, ip, request.headers.get("referer") ?? "");
    return NextResponse.redirect(new URL(done, request.url), 303);
  }

  const cfg = site as Record<string, unknown>;
  const isNewsletter = payload.type === "newsletter";
  // Newsletter signups use their own webhook when set; otherwise the main one, as before.
  const webhook = ((isNewsletter && (cfg.newsletterWebhook as string | null)) || cfg.leadWebhook) as string | null | undefined;
  // Never send empty values for a newsletter signup, so a blank field cannot wipe data on an existing contact.
  if (isNewsletter) for (const k of Object.keys(payload)) if (payload[k] === "") delete payload[k];
  if (!webhook || String(webhook).includes("TODO")) {
    return NextResponse.json(
      { ok: false, error: "Lead webhook not connected. Run /service-page or set leadWebhook in lib/site.config.ts." },
      { status: 503 },
    );
  }

  const res = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, source: "shoplocalprovo.com", page: request.headers.get("referer") ?? "" }),
  });

  if (!res.ok) {
    return NextResponse.json({ ok: false, error: `Webhook responded ${res.status}` }, { status: 502 });
  }
  // Tell the thank-you page which form succeeded, so GA4 can count real
  // submissions only. Spam and dropped submissions redirect to the plain URL above.
  const ok = new URL(done, request.url);
  if (["new-listing", "contact", "newsletter", "lead-referral", "business-inquiry"].includes(type)) {
    ok.searchParams.set("form", type);
  }
  return NextResponse.redirect(ok, 303);
}
