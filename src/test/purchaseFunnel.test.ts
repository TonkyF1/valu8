import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { buildPurchaseRows, fallbackSessionId, LOG_RETRY_WINDOW_S, purchaseRef, recordPurchaseEvents, wantsRetry } from "../../supabase/functions/_shared/purchaseEvents";
import { isFreshValuation, stripSessionId, FRESH_VALUATION_MS } from "@/lib/purchaseReturn";
import { analyticsSessionId } from "@/lib/analytics";
import { funnelSessionId } from "@/lib/funnel";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const STRIPE_ID = "cs_live_a1B2c3D4e5F6g7H8i9J0k1L2m3N4";
const session = (over: Record<string, unknown> = {}) => ({
  id: STRIPE_ID, payment_status: "paid", amount_total: 299, currency: "gbp",
  payment_intent: "pi_3QabcDEFghiJKLmn0123456", customer_details: { email: "buyer@example.com", name: "Sam Buyer" },
  metadata: { kind: "full_report", valuation_id: "7c1f6a0e-2b1d-4c53-9a0f-1d2e3f4a5b6c", reg: "AB17CDE", funnel_session: "11111111-2222-4333-8444-555555555555", funnel_device: "mobile", intent: "buying", email: "buyer@example.com" },
  ...over,
});

/**
 * In-memory stand-in for the two tables, with the filters recordPurchaseEvents uses and the database's own rules:
 * the unique index per payment ref (migration 0009) and, optionally, a slow or failing insert.
 */
function fakeDb(opts: { failInsert?: Record<string, number>; noRefColumn?: boolean; slow?: boolean } = {}) {
  const tables: Record<string, any[]> = { site_events: [], funnel_events: [] };
  const fails = { ...(opts.failInsert ?? {}) };
  const tick = () => (opts.slow ? new Promise((r) => setTimeout(r, 5)) : Promise.resolve());
  const refOf = (table: string, row: any) => (table === "site_events" ? row.props?.ref : row.ref);
  const purchase = (table: string, row: any) => (table === "site_events" ? row.event === "purchase_confirmed" : row.step === "report_purchased");
  return {
    tables,
    from(table: string) {
      const filters: [string, unknown][] = [];
      const q: any = {
        select: () => q,
        eq: (col: string, val: unknown) => { filters.push([col, val]); return q; },
        limit: async () => {
          await tick();
          if (opts.noRefColumn && table === "funnel_events" && filters.some(([c]) => c === "ref")) return { data: null, error: { code: "42703", message: "column funnel_events.ref does not exist" } };
          return { data: tables[table].filter((row) => filters.every(([c, v]) => (c === "props->>ref" ? row.props?.ref === v : row[c] === v))).slice(0, 1), error: null };
        },
        insert: async (row: any) => {
          await tick();
          if ((fails[table] ?? 0) > 0) { fails[table]--; return { error: { message: "insert failed" } }; }
          if (opts.noRefColumn && table === "funnel_events" && "ref" in row) return { error: { code: "PGRST204", message: "Could not find the 'ref' column of 'funnel_events' in the schema cache" } };
          const ref = refOf(table, row);
          if (ref && purchase(table, row) && tables[table].some((r) => purchase(table, r) && refOf(table, r) === ref)) return { error: { code: "23505", message: "duplicate key value violates unique constraint" } };
          tables[table].push(row); return { error: null };
        },
      };
      return q;
    },
  };
}

describe("server-confirmed purchase events (stripe-webhook)", () => {
  it("writes one purchase_confirmed and one report_purchased, attributed to the page load and device that started checkout", async () => {
    const db = fakeDb();
    const res = await recordPurchaseEvents(db, session(), true);
    expect(res).toEqual({ funnel: "written", site: "written" });
    expect(db.tables.site_events).toHaveLength(1);
    expect(db.tables.funnel_events).toHaveLength(1);
    const site = db.tables.site_events[0];
    expect(site).toMatchObject({ event: "purchase_confirmed", session_id: "11111111-2222-4333-8444-555555555555", device: "mobile", path: "/valuation/:id" });
    expect(site.props).toMatchObject({ source: "stripe_webhook", mode: "live", intent: "buying", amount: 2.99, currency: "gbp", attributed: true });
    expect(db.tables.funnel_events[0]).toEqual({ session_id: "11111111-2222-4333-8444-555555555555", step: "report_purchased", detail: "live", device: "mobile", ref: await purchaseRef(STRIPE_ID) });
  });

  it("is idempotent: Stripe retries and the async-payment event add nothing", async () => {
    const db = fakeDb();
    await recordPurchaseEvents(db, session(), true);
    for (let i = 0; i < 3; i++) expect(await recordPurchaseEvents(db, session(), true)).toEqual({ funnel: "exists", site: "exists" });
    expect(db.tables.site_events).toHaveLength(1);
    expect(db.tables.funnel_events).toHaveLength(1);
  });

  it("a delivery whose logging failed is completed by the next one, and never throws", async () => {
    const db = fakeDb({ failInsert: { site_events: 1, funnel_events: 1 } });
    const err = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await recordPurchaseEvents(db, session(), true)).toEqual({ funnel: "failed", site: "failed" });
    expect(db.tables.site_events).toHaveLength(0);
    expect(await recordPurchaseEvents(db, session(), true)).toEqual({ funnel: "written", site: "written" });
    expect(await recordPurchaseEvents(db, session(), true)).toEqual({ funnel: "exists", site: "exists" });
    expect(db.tables.site_events).toHaveLength(1);
    expect(db.tables.funnel_events).toHaveLength(1);
    err.mockRestore();
  });

  it("two different payments are two purchases", async () => {
    const db = fakeDb();
    await recordPurchaseEvents(db, session(), true);
    await recordPurchaseEvents(db, session({ id: "cs_live_Z9y8X7w6V5u4T3s2R1q0P9o8n7M6", metadata: { kind: "full_report", funnel_session: "99999999-2222-4333-8444-555555555555", funnel_device: "desktop" } }), true);
    expect(db.tables.site_events).toHaveLength(2);
    expect(db.tables.funnel_events).toHaveLength(2);
  });

  it("stores no email, name, plate, valuation id, Stripe id or secret", async () => {
    const rows = await buildPurchaseRows(session(), true);
    const text = JSON.stringify(rows);
    for (const secret of ["buyer@example.com", "Sam Buyer", "AB17CDE", "7c1f6a0e-2b1d-4c53-9a0f-1d2e3f4a5b6c", STRIPE_ID, "pi_3QabcDEFghiJKLmn0123456", "cs_live", "pi_"]) expect(text).not.toContain(secret);
    expect(text).not.toMatch(/@|_secret_/);
    expect(await purchaseRef(STRIPE_ID)).toMatch(/^[0-9a-f]{24}$/);
    expect(await purchaseRef(STRIPE_ID)).toBe(rows.ref);
    // Fits the site_events limits (event name pattern, props size).
    expect(rows.site.event).toMatch(/^[a-z0-9_]{1,40}$/);
    expect(JSON.stringify(rows.site.props).length).toBeLessThan(1500);
  });

  it("a checkout without a page-load id gets a stable, valid id (so retries still match) and is marked unattributed", async () => {
    const a = await buildPurchaseRows(session({ metadata: { kind: "full_report" } }), false);
    const b = await buildPurchaseRows(session({ metadata: { kind: "full_report", funnel_session: "not-a-uuid" } }), false);
    expect(a.sessionId).toMatch(UUID);
    expect(a.sessionId).toBe(b.sessionId);
    expect(a.sessionId).toBe(await fallbackSessionId(STRIPE_ID));
    expect(a.site.props.attributed).toBe(false);
    expect(a.site.device).toBeNull();
    expect(a.funnel).toMatchObject({ detail: "test", device: "desktop" });
  });

  it("two payments started from the same page load are two purchases (per payment, not per visit)", async () => {
    const db = fakeDb();
    await recordPurchaseEvents(db, session(), true);
    const second = session({ id: "cs_live_Z9y8X7w6V5u4T3s2R1q0P9o8n7M6" }); // same funnel_session, a different payment
    expect(await recordPurchaseEvents(db, second, true)).toEqual({ funnel: "written", site: "written" });
    expect(await recordPurchaseEvents(db, second, true)).toEqual({ funnel: "exists", site: "exists" });
    expect(db.tables.site_events).toHaveLength(2);
    expect(db.tables.funnel_events).toHaveLength(2);
    expect(new Set(db.tables.funnel_events.map((r) => r.ref)).size).toBe(2);
  });

  it("deliveries arriving at the same moment still make one event each: the database's unique ref decides", async () => {
    const db = fakeDb({ slow: true });
    const res = await Promise.all(Array.from({ length: 6 }, () => recordPurchaseEvents(db, session(), true)));
    expect(db.tables.site_events).toHaveLength(1);
    expect(db.tables.funnel_events).toHaveLength(1);
    expect(res.filter((r) => r.site === "written")).toHaveLength(1);
    expect(res.filter((r) => r.funnel === "written")).toHaveLength(1);
    expect(res.every((r) => r.site !== "failed" && r.funnel !== "failed")).toBe(true);
  });

  it("works before the ref column exists (function deployed ahead of the migration), still once per delivery set", async () => {
    const db = fakeDb({ noRefColumn: true });
    expect(await recordPurchaseEvents(db, session(), false)).toEqual({ funnel: "written", site: "written" });
    expect(await recordPurchaseEvents(db, session(), false)).toEqual({ funnel: "exists", site: "exists" });
    expect(db.tables.funnel_events).toEqual([{ session_id: "11111111-2222-4333-8444-555555555555", step: "report_purchased", detail: "test", device: "mobile" }]);
  });

  it("a delivery with missing logging asks Stripe to retry, only while the event is under a day old", () => {
    const now = 1_800_000_000;
    expect(wantsRetry({ funnel: "failed", site: "written" }, now - 60, now)).toBe(true);
    expect(wantsRetry({ funnel: "exists", site: "failed" }, now - 60, now)).toBe(true);
    expect(wantsRetry({ funnel: "written", site: "written" }, now - 60, now)).toBe(false);
    expect(wantsRetry({ funnel: "exists", site: "exists" }, now - 60, now)).toBe(false);
    expect(wantsRetry({ funnel: "failed", site: "failed" }, now - LOG_RETRY_WINDOW_S - 1, now)).toBe(false);
    expect(wantsRetry({ funnel: "failed", site: "failed" }, undefined, now)).toBe(false);
    expect(wantsRetry(null, now, now)).toBe(false); // not a paid report event: nothing to retry
  });

  it("the webhook: signature first, paid sessions only, unlock saved before logging, retry never before the unlock", () => {
    const src = readFileSync("supabase/functions/stripe-webhook/index.ts", "utf8");
    const sig = src.indexOf('if (!(await verifyStripeSignature(payload, req.headers.get("stripe-signature"), secret))) return json({ error: "bad signature" }, 400);');
    expect(sig).toBeGreaterThan(0);
    expect(sig).toBeLessThan(src.indexOf("JSON.parse(payload)"));
    expect(src).toContain('if (!valuationId || obj.object !== "checkout.session" || obj.mode !== "payment" || obj.payment_status !== "paid") return null;');
    // Only the two paid-session events reach grantReport, and nothing else writes the purchase events.
    expect(src.match(/grantReport\(obj, !!event\.livemode\)/g)).toHaveLength(2);
    expect(src.match(/recordPurchaseEvents\(/g)).toHaveLength(1);
    const upsert = src.indexOf('from("report_purchases").upsert');
    expect(src).toContain('{ onConflict: "stripe_session_id", ignoreDuplicates: true }');
    expect(upsert).toBeLessThan(src.indexOf("if (error) throw error;"));
    expect(src.indexOf("if (error) throw error;")).toBeLessThan(src.indexOf("return await logPurchased(obj, livemode, !!inserted?.length);"));
    // Logging can't throw into the handler, and the retry answer comes only after grantReport has returned.
    expect(src).toContain('try { res = await recordPurchaseEvents(adminClient()!, obj, livemode); } catch {');
    expect(src).toContain('if (wantsRetry(logged, event?.created)) return json({ error: "purchase logging incomplete, retry" }, 503);');
    expect(src).toContain("if (firstDelivery && obj.metadata?.meta_consent === \"1\" && livemode)");
    // The raw error object (which can carry a Stripe id or an email) is never logged.
    expect(src).not.toContain('console.error("stripe-webhook", e);');
    // No other function, and no browser code, writes the confirmed-purchase events.
    const shared = readFileSync("supabase/functions/_shared/purchaseEvents.ts", "utf8");
    expect(shared).not.toMatch(/customer_details|payment_intent|\.email|\.reg\b|valuation_id/);
  });

  it("the database refuses purchase events from browsers and a second event for the same payment", () => {
    const sql = readFileSync("drizzle/migrations/0009_purchase_events_server_only_unique.sql", "utf8");
    expect(sql).toMatch(/on public\.site_events for insert to anon, authenticated\s+with check \(event <> 'purchase_confirmed'\)/);
    expect(sql).toMatch(/on public\.funnel_events for insert to anon, authenticated\s+with check \(created_at > now\(\) - interval '1 minute' and step <> 'report_purchased'\)/);
    expect(sql).toMatch(/create unique index if not exists funnel_events_purchase_ref_uidx\s+on public\.funnel_events \(ref\) where step = 'report_purchased' and ref is not null/);
    expect(sql).toMatch(/create unique index if not exists site_events_purchase_ref_uidx\s+on public\.site_events \(\(props->>'ref'\)\) where event = 'purchase_confirmed'/);
    expect(sql).not.toMatch(/\b(delete|truncate|update)\b\s+(from\s+)?public\./i);
  });
});

describe("client purchase and funnel semantics", () => {
  it("funnel steps and site events share one page-load id, so they join with the server purchase", () => {
    expect(funnelSessionId()).toBe(analyticsSessionId());
    expect(funnelSessionId()).toMatch(UUID);
  });

  it("the return URL alone is never a purchase: the event needs the server entitlement, is not sent for referrals, and the id is dropped", () => {
    const src = readFileSync("src/pages/Report.tsx", "utf8");
    expect(src).not.toContain('source: "return_url"');
    expect(src).toContain("const ent = await fetchReportEntitlement(id)");
    expect(src).toContain('if (sid && ent.via !== "referral") {');
    expect(src).toContain('evOnce("purchase", "purchase_completed", { source: "entitlement_after_return" });');
    expect(src).toContain("stripSessionId(window.location.href)");
  });

  it("stripSessionId removes only Stripe's session id", () => {
    expect(stripSessionId("https://valu8.uk/valuation/abc?session_id=cs_live_123&intent=buying#p-plan")).toBe("/valuation/abc?intent=buying#p-plan");
    expect(stripSessionId("https://valu8.uk/valuation/abc?session_id=cs_live_123")).toBe("/valuation/abc");
    expect(stripSessionId("https://valu8.uk/valuation/abc?intent=selling")).toBe("/valuation/abc?intent=selling");
  });

  it("valuation_completed is only for a valuation that has just been made", () => {
    const now = Date.parse("2026-12-15T12:00:00Z");
    expect(isFreshValuation("2026-12-15T11:58:00Z", now)).toBe(true);
    expect(isFreshValuation(new Date(now - FRESH_VALUATION_MS - 1000).toISOString(), now)).toBe(false);
    expect(isFreshValuation("2026-12-01T09:00:00Z", now)).toBe(false);
    expect(isFreshValuation(null, now)).toBe(false);
    expect(isFreshValuation("not a date", now)).toBe(false);
    expect(readFileSync("src/pages/Report.tsx", "utf8")).toContain('if (isFreshValuation(v.created_at)) track("valuation_completed");');
  });

  it("checkout steps are separate events: session created, form ready, pay pressed; none is a purchase", () => {
    const src = readFileSync("src/components/ReportCheckout.tsx", "utf8");
    expect(src).toContain('ev("checkout_session_created", { reused: d?.reused === true, intent });');
    expect(src).toContain('ev("checkout_ready");');
    expect(src).toContain('ev("checkout_submit", { method: opts?.expressCheckoutConfirmEvent ? "wallet" : "card" });');
    expect(src).not.toMatch(/ev\("purchase/);
    // The session-created event comes after the server answered with a client secret, not before the request.
    expect(src.indexOf("throw new Error(\"no client secret\")")).toBeLessThan(src.indexOf('ev("checkout_session_created"'));
  });

  it("every offer placement reports offer_view, so a click is never counted without a view", () => {
    const parts = readFileSync("src/components/tesla/CheckoutParts.tsx", "utf8");
    expect(parts.match(/useOfferView\(box\);/g)).toHaveLength(2);
  });
});
