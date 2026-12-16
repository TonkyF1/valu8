// Valu8 — server-confirmed purchase events. Written ONLY by stripe-webhook, after the signature check and the
// report_purchases row: a return URL or a checkout session is never a purchase.
// Pure (no Deno APIs, no imports) so the site's tests can run it with a fake database.
//
// Idempotent per payment and safe under concurrent deliveries: both events carry `ref`, the database holds a unique
// index on it (migration 0009), and a duplicate insert is read as "already there". A delivery whose logging failed
// asks Stripe to deliver again (wantsRetry), and that retry writes only what is missing.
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
  funnel: { session_id: string; step: "report_purchased"; detail: "live" | "test"; device: string; ref: string };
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
    funnel: { session_id: sessionId, step: "report_purchased", detail: livemode ? "live" : "test", device: dev ?? "desktop", ref },
    site: { session_id: sessionId, event: "purchase_confirmed", path: "/valuation/:id", device: dev, props },
  };
}

/** The slice of the Supabase client this module uses (the real client satisfies it; tests pass a fake). */
export interface PurchaseDb { from(table: string): any }

export type LogState = "written" | "exists" | "failed";
export interface PurchaseLogResult { funnel: LogState; site: LogState }

/** Postgres unique violation: another delivery of the same payment wrote the row first. */
type DbError = { code?: unknown; message?: unknown } | null | undefined;
const isDuplicate = (e: DbError) => e?.code === "23505" || /duplicate key/i.test(String(e?.message ?? ""));
/** funnel_events.ref not there yet (function deployed before migration 0009). */
const isMissingRef = (e: DbError) => e?.code === "42703" || e?.code === "PGRST204" || /\bref\b.*(column|schema cache)|column.*\bref\b/i.test(String(e?.message ?? ""));
const logErr = (what: string, e: unknown) => console.error(what, String((e as DbError)?.message ?? "error").slice(0, 120));

async function writeSite(db: PurchaseDb, rows: PurchaseRows): Promise<LogState> {
  const { data, error } = await db.from("site_events").select("id").eq("event", "purchase_confirmed").eq("props->>ref", rows.ref).limit(1);
  if (error) throw error;
  if (data && data.length) return "exists";
  const { error: e } = await db.from("site_events").insert(rows.site);
  if (e) { if (isDuplicate(e)) return "exists"; throw e; }
  return "written";
}

async function writeFunnel(db: PurchaseDb, rows: PurchaseRows): Promise<LogState> {
  const { data, error } = await db.from("funnel_events").select("id").eq("step", "report_purchased").eq("ref", rows.ref).limit(1);
  // No ref column yet: one event per checkout page load, as before the migration.
  if (error) { if (isMissingRef(error)) return writeFunnelLegacy(db, rows); throw error; }
  if (data && data.length) return "exists";
  const { error: e } = await db.from("funnel_events").insert(rows.funnel);
  if (e) { if (isDuplicate(e)) return "exists"; if (isMissingRef(e)) return writeFunnelLegacy(db, rows); throw e; }
  return "written";
}

async function writeFunnelLegacy(db: PurchaseDb, rows: PurchaseRows): Promise<LogState> {
  const { data, error } = await db.from("funnel_events").select("id").eq("session_id", rows.sessionId).eq("step", "report_purchased").limit(1);
  if (error) throw error;
  if (data && data.length) return "exists";
  const { ref: _ref, ...legacy } = rows.funnel;
  const { error: e } = await db.from("funnel_events").insert(legacy);
  if (e) throw e;
  return "written";
}

/**
 * Write the confirmed-purchase events for one payment, once. Safe to call on every webhook delivery, including two
 * at the same moment. Best effort: never throws, so a logging failure can never fail the unlock.
 */
export async function recordPurchaseEvents(db: PurchaseDb, obj: any, livemode: boolean): Promise<PurchaseLogResult> {
  const out: PurchaseLogResult = { funnel: "failed", site: "failed" };
  let rows: PurchaseRows;
  try { rows = await buildPurchaseRows(obj, livemode); } catch { return out; }
  try { out.site = await writeSite(db, rows); } catch (e) { logErr("purchase_confirmed", e); }
  try { out.funnel = await writeFunnel(db, rows); } catch (e) { logErr("funnel report_purchased", e); }
  return out;
}

/** Stripe keeps redelivering for up to three days; we only ask for the first day, so a lasting fault can't get the endpoint disabled. */
export const LOG_RETRY_WINDOW_S = 24 * 60 * 60;

/**
 * Should this delivery answer "try again"? Only when a purchase event is still missing, and only while the Stripe
 * event is recent. The unlock (report_purchases) is already saved by then, so asking for a retry never delays it.
 */
export function wantsRetry(res: PurchaseLogResult | null | undefined, eventCreatedS: unknown, nowS = Date.now() / 1000): boolean {
  if (!res || (res.funnel !== "failed" && res.site !== "failed")) return false;
  const created = Number(eventCreatedS);
  return Number.isFinite(created) && created > 0 && nowS - created < LOG_RETRY_WINDOW_S;
}
