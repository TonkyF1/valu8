// Valu8 — server-confirmed purchase events. Written ONLY by stripe-webhook, after the signature check and the
// report_purchases row: a return URL or a checkout session is never a purchase.
// Pure (no Deno APIs, no imports) so the site's tests can run it with a fake database.
//
// Idempotent and retry-safe: every delivery of the same payment checks for its own event first, so Stripe retries
// and the async-payment event add nothing, and a delivery whose logging failed is completed by the next one.
// Nothing personal is written: no email, name, plate, valuation id, Stripe id or secret. `ref` is a one-way
// SHA-256 of the Stripe session id, used only to recognise the same payment again.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEVICES = ["mobile", "tablet", "desktop"];

async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** One-way reference for a payment (24 hex chars). The Stripe id cannot be recovered from it. */
export async function purchaseRef(stripeSessionId: string): Promise<string> {
  return (await sha256Hex(`valu8-purchase:${stripeSessionId}`)).slice(0, 24);
}

/** A stable, well-formed UUID derived from the payment, for purchases whose checkout carried no page-load id. */
export async function fallbackSessionId(stripeSessionId: string): Promise<string> {
  const h = await sha256Hex(`valu8-session:${stripeSessionId}`);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export interface PurchaseRows {
  ref: string;
  sessionId: string;
  funnel: { session_id: string; step: "report_purchased"; detail: "live" | "test"; device: string };
  site: { session_id: string; event: "purchase_confirmed"; path: string; device: string | null; props: Record<string, string | number | boolean> };
}

/** The two rows for one confirmed payment, from the verified checkout session object. */
export async function buildPurchaseRows(obj: any, livemode: boolean): Promise<PurchaseRows> {
  const stripeId = String(obj?.id ?? "");
  const ref = await purchaseRef(stripeId);
  const fs = obj?.metadata?.funnel_session;
  const attributed = typeof fs === "string" && UUID.test(fs);
  const sessionId = attributed ? fs.toLowerCase() : await fallbackSessionId(stripeId);
  const dev = DEVICES.includes(obj?.metadata?.funnel_device) ? String(obj.metadata.funnel_device) : null;
  const intent = obj?.metadata?.intent === "buying" || obj?.metadata?.intent === "selling" ? String(obj.metadata.intent) : null;
  const props: Record<string, string | number | boolean> = { source: "stripe_webhook", ref, mode: livemode ? "live" : "test", attributed };
  if (intent) props.intent = intent;
  const amount = Number(obj?.amount_total);
  if (Number.isFinite(amount) && amount > 0) props.amount = Math.round(amount) / 100;
  if (typeof obj?.currency === "string" && /^[a-z]{3}$/i.test(obj.currency)) props.currency = obj.currency.toLowerCase();
  return {
    ref, sessionId,
    // funnel_events.device is required; "desktop" is the long-standing fallback when the checkout sent none.
    funnel: { session_id: sessionId, step: "report_purchased", detail: livemode ? "live" : "test", device: dev ?? "desktop" },
    site: { session_id: sessionId, event: "purchase_confirmed", path: "/valuation/:id", device: dev, props },
  };
}

/** The slice of the Supabase client this module uses (the real client satisfies it; tests pass a fake). */
export interface PurchaseDb { from(table: string): any }

/**
 * Write the confirmed-purchase events for one payment, once. Safe to call on every webhook delivery.
 * Best effort: never throws, so a logging failure can never fail the webhook or block the unlock.
 */
export async function recordPurchaseEvents(db: PurchaseDb, obj: any, livemode: boolean): Promise<{ funnel: "written" | "exists" | "failed"; site: "written" | "exists" | "failed" }> {
  const out: { funnel: "written" | "exists" | "failed"; site: "written" | "exists" | "failed" } = { funnel: "failed", site: "failed" };
  let rows: PurchaseRows;
  try { rows = await buildPurchaseRows(obj, livemode); } catch { return out; }
  try {
    const { data, error } = await db.from("site_events").select("id").eq("event", "purchase_confirmed").eq("props->>ref", rows.ref).limit(1);
    if (error) throw error;
    if (data && data.length) out.site = "exists";
    else { const { error: e } = await db.from("site_events").insert(rows.site); if (e) throw e; out.site = "written"; }
  } catch (e) { console.error("purchase_confirmed", (e as Error)?.message ?? "error"); }
  try {
    const { data, error } = await db.from("funnel_events").select("id").eq("session_id", rows.sessionId).eq("step", "report_purchased").limit(1);
    if (error) throw error;
    if (data && data.length) out.funnel = "exists";
    else { const { error: e } = await db.from("funnel_events").insert(rows.funnel); if (e) throw e; out.funnel = "written"; }
  } catch (e) { console.error("funnel report_purchased", (e as Error)?.message ?? "error"); }
  return out;
}
