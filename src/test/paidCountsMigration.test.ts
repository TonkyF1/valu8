import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(p, "utf8");
const VIEWS = "supabase/migrations/20261216130000_paid_counts_from_server_confirmed_events.sql";

describe("paid counts come from server-confirmed events, not the browser", () => {
  it("site_sessions.did_paid reads purchase_confirmed (live only), never purchase_completed", () => {
    const sql = read(VIEWS);
    const code = sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    expect(code).toContain("bool_or(event = 'purchase_confirmed' and coalesce(props->>'mode', 'live') <> 'test') as did_paid");
    expect(code).not.toContain("purchase_completed");
  });

  it("funnel_daily.report_purchased skips test-mode payments", () => {
    expect(read(VIEWS)).toContain("filter (where step = 'report_purchased' and coalesce(e.detail, '') <> 'test') as report_purchased");
  });

  it("keeps the test-traffic exclusions and the same columns as the 29 Nov views", () => {
    const sql = read(VIEWS);
    const before = read("supabase/migrations/20261129120000_exclude_test_traffic.sql");
    expect(sql).toContain("having coalesce(bool_or(utm_source in ('v8qa', 'qa_test') or event = 'qa_session'), false) = false");
    expect(sql).toContain("(step = 'landed' and detail = 'qa') or lower(coalesce(utm_source, '')) in ('v8qa', 'qa_test')");
    // Only the two paid lines differ from the previous definitions.
    const lines = (s: string, from: string) => s.slice(s.indexOf(from)).split("\n").filter((l) => l.trim() && !l.trim().startsWith("--"));
    const prevSessions = lines(before, "create or replace view public.site_sessions").slice(0, 16);
    const nextSessions = lines(sql, "create or replace view public.site_sessions").slice(0, 16);
    const diff = prevSessions.filter((l, i) => l !== nextSessions[i]);
    expect(diff).toEqual(["  bool_or(event = 'purchase_completed') as did_paid"]);
  });

  it("the browser event is still sent for analytics, and nothing in the database views trusts it", () => {
    expect(read("src/pages/Report.tsx")).toContain('evOnce("purchase", "purchase_completed"');
    const views = ["supabase/migrations/20261216130000_paid_counts_from_server_confirmed_events.sql"].map(read).join("");
    expect(views.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n")).not.toContain("purchase_completed");
  });

  it("migration 0009 has a supabase/migrations mirror, idempotent, with the same statements", () => {
    const mirror = read("supabase/migrations/20261216125000_purchase_events_server_only_unique.sql");
    const drizzle = read("drizzle/migrations/0009_purchase_events_server_only_unique.sql");
    expect(mirror).toContain(drizzle.trim());
    expect(mirror).toContain("add column if not exists ref text");
    expect(mirror).toContain("create unique index if not exists funnel_events_purchase_ref_uidx");
    expect(mirror).toContain("create unique index if not exists site_events_purchase_ref_uidx");
    expect(mirror).toContain("drop policy if exists");
    expect(mirror).toContain("drop constraint if exists funnel_events_ref_check");
  });
});
