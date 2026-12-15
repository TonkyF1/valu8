import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { buildPurchaseRows, fallbackSessionId, purchaseRef, recordPurchaseEvents } from "../../supabase/functions/_shared/purchaseEvents";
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

/** In-memory stand-in for the two tables, with the filters recordPurchaseEvents uses. */
function fakeDb(opts: { failInsert?: Record<string, number> } = {}) {
  const tables: Record<string, any[]> = { site_events: [], funnel_events: [] };
  const fails = { ...(opts.failInsert ?? {}) };
  return {
    tables,
    from(table: string) {
      const filters: [string, unknown][] = [];
      const q: any = {
        select: () => q,
        eq: (col: string, val: unknown) => { filters.push([col, val]); return q; },
        limit: async () => ({
          data: tables[table].filter((row) => filters.every(([c, v]) => (c === "props->>ref" ? row.props?.ref === v : row[c] === v))).slice(0, 1),
          error: null,
        }),
        insert: async (row: any) => {
          if ((fails[table] ?? 0) > 0) { fails[table]--; return { error: { message: "insert failed" } }; }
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
    expect(db.tables.funnel_events[0]).toEqual({ session_id: "11111111-2222-4333-8444-555555555555", step: "report_purchased", detail: "live", device: "mobile" });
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

  it("the webhook logs on every delivery, after the purchase row, and sends the Meta Purchase only on the first", () => {
    const src = readFileSync("supabase/functions/stripe-webhook/index.ts", "utf8");
    expect(src).toContain("verifyStripeSignature(payload, req.headers.get(\"stripe-signature\"), secret)");
    expect(src).toContain("if (!valuationId || obj.payment_status !== \"paid\") return;");
    expect(src.indexOf('from("report_purchases").upsert')).toBeLessThan(src.indexOf("await logPurchased(obj, livemode, !!inserted?.length);"));
    expect(src).toContain("if (firstDelivery && obj.metadata?.meta_consent === \"1\" && livemode)");
    expect(src).toContain("await recordPurchaseEvents(adminClient()!, obj, livemode);");
    // The raw error object (which can carry a Stripe id or an email) is never logged.
    expect(src).not.toContain('console.error("stripe-webhook", e);');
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
