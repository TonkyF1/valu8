// Valu8 — Stripe Checkout Session (ui_mode=elements) for the one-off £2.99 Full Report.
// Public (guests can buy; the valuation UUID is unguessable). Inactive (503) until
// REPORT_CHECKOUT_ENABLED / REPORT_CHECKOUT_DEFAULT is on AND STRIPE_SECRET_KEY is set.
// Returns { clientSecret, sessionId }. Reopening the sheet for the same valuation sends the previous
// sessionId (reuseSessionId) and gets that session back while it is still open, instead of a new one each time.
// Unlock is granted ONLY by stripe-webhook
// (checkout.session.completed / async_payment_succeeded).
import { adminClient, corsHeaders, guard, json, premiumEnforced } from "../_shared/guard.ts";
import { siteUrl, stripe, stripeConfigured } from "../_shared/stripe.ts";
import { CHECKOUT_SESSION_ID_RE, reusableSession } from "../_shared/checkoutReuse.ts";

// Live price "Full Valuation Report" £2.99 GBP one-off. Override with STRIPE_REPORT_PRICE_ID.
const DEFAULT_REPORT_PRICE = "price_1UYCy92Eh7OGTq97k6YAUz9I";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  // Checkout-only switch. The global PREMIUM_ENFORCED also gates analyse-vehicle/fair-price
  // (free valuations), so it is NOT required here. Flip REPORT_CHECKOUT_DEFAULT to true (or set
  // REPORT_CHECKOUT_ENABLED=true) once STRIPE_SECRET_KEY holds a real live secret/restricted key.
  const REPORT_CHECKOUT_DEFAULT = "true";
  const checkoutOn = premiumEnforced() || (Deno.env.get("REPORT_CHECKOUT_ENABLED") ?? REPORT_CHECKOUT_DEFAULT).toLowerCase() === "true";
  if (!checkoutOn || !stripeConfigured()) {
    return json({ error: "Payments are not enabled yet.", code: "billing_inactive" }, 503);
  }
  const g = await guard(req, { feature: "report-checkout", perMinute: 5, perDay: 30, ipPerHour: 30 });
  if (g.response) return g.response;

  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }
  const valuationId = String(body?.valuationId ?? "");
  if (!UUID.test(valuationId)) return json({ error: "Invalid valuation." }, 400);
  const emailRaw = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) ? emailRaw : undefined;
  // Anonymous funnel id for this page load, so stripe-webhook can log report_purchased against it.
  const funnelSession = typeof body?.funnelSession === "string" && UUID.test(body.funnelSession) ? body.funnelSession.toLowerCase() : undefined;
  // Only "1" when the visitor accepted advertising cookies; stripe-webhook sends a Meta Purchase only then.
  const metaConsent = body?.metaConsent === true ? "1" : undefined;
  const funnelDevice = ["mobile", "tablet", "desktop"].includes(body?.funnelDevice) ? String(body.funnelDevice) : undefined;
  // Buying / Selling view of the same report (presentation only; price and figures are identical).
  const intent = body?.intent === "buying" || body?.intent === "selling" ? String(body.intent) : undefined;

  try {
    const db = adminClient()!;
    const { data: v } = await db.from("valuations").select("id, registration").eq("id", valuationId).maybeSingle();
    if (!v) return json({ error: "Valuation not found." }, 404);
    const { data: paid } = await db.from("report_purchases").select("id").eq("valuation_id", valuationId).eq("status", "paid").limit(1);
    if (paid && paid.length) return json({ alreadyPaid: true });

    // Same valuation, sheet opened again: hand back the still-open session rather than minting another.
    const reuseId = typeof body?.reuseSessionId === "string" && CHECKOUT_SESSION_ID_RE.test(body.reuseSessionId) ? body.reuseSessionId : null;
    if (reuseId) {
      try {
        const prev = await stripe(`checkout/sessions/${reuseId}`, undefined, "GET");
        if (reusableSession(prev, valuationId, intent)) return json({ clientSecret: prev.client_secret, sessionId: prev.id, reused: true });
      } catch (e) {
        console.error("create-checkout-session reuse", e instanceof Error ? e.message : e);
      }
    }

    const reg = String(v.registration ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    const priceId = Deno.env.get("STRIPE_REPORT_PRICE_ID") || DEFAULT_REPORT_PRICE;
    const base = siteUrl(req).replace(/\/$/, "");
    // ui_mode=elements → Checkout Elements (Payment Element + Express Checkout) themed
    // client-side via Appearance API. branding_settings is NOT allowed with elements.
    const params: Record<string, string | undefined> = {
      ui_mode: "elements",
      mode: "payment",
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": "1",
      client_reference_id: valuationId,
      // Do NOT set customer_email: Checkout Elements ContactDetailsElement +
      // defaultValues.email collect/pre-fill it. Setting both triggers
      // "You cannot update the email because a customer_email … is already set".
      "metadata[kind]": "full_report",
      "metadata[valuation_id]": valuationId,
      "metadata[reg]": reg || undefined,
      "metadata[price_id]": priceId,
      "metadata[user_id]": g.userId ?? undefined,
      "metadata[email]": email,
      "metadata[funnel_session]": funnelSession,
      "metadata[meta_consent]": metaConsent,
      "metadata[funnel_device]": funnelDevice,
      "metadata[intent]": intent,
      "payment_intent_data[metadata][kind]": "full_report",
      "payment_intent_data[metadata][valuation_id]": valuationId,
      "payment_intent_data[metadata][reg]": reg || undefined,
      "payment_intent_data[metadata][user_id]": g.userId ?? undefined,
      return_url: `${base}/valuation/${valuationId}?session_id={CHECKOUT_SESSION_ID}${intent ? `&intent=${intent}` : ""}`,
    };
    // Card only (Tony, 17 Nov 2026: "keep to apple and google"). Apple Pay and Google Pay run on
    // the card rail, so they stay; Link, Klarna, Amazon Pay, Revolut Pay, Clearpay are excluded
    // whatever Dashboard → Settings → Payment methods says. Amount/price unchanged.
    // Tries the dynamic filter first, then the static list, and only if Stripe rejects both falls
    // back to the previous automatic methods so checkout never breaks.
    const attempts: Array<[string, Record<string, string>]> = [
      ["allowed_card", { "allowed_payment_method_types[0]": "card" }],
      ["types_card", { "payment_method_types[0]": "card" }],
      ["auto", {}],
    ];
    let lastErr: unknown = null;
    for (const [pm, extra] of attempts) {
      try {
        const session = await stripe("checkout/sessions", { ...params, ...extra });
        return json({ clientSecret: session.client_secret, sessionId: session.id, pm });
      } catch (e) {
        lastErr = e;
        console.error("create-checkout-session attempt", pm, e instanceof Error ? e.message : e);
      }
    }
    throw lastErr;
  } catch (e) {
    console.error("create-checkout-session", e);
    return json({ error: "Could not start checkout." }, 500);
  }
});
