import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(__dirname, "../..", p), "utf8");

describe("every public valuation endpoint goes through the guard", () => {
  const fns = ["lookup-vehicle", "analyse-vehicle", "similar-cars", "fair-price", "get-shared-valuation", "report-entitlement", "recall-check", "marketcheck-count"];
  it.each(fns)("%s calls guard()", (name) => {
    expect(read(`supabase/functions/${name}/index.ts`)).toMatch(/await guard\(req,/);
  });
  it("analyse and lookup set guest per-IP caps; analyse asks for Turnstile adaptively", () => {
    const a = read("supabase/functions/analyse-vehicle/index.ts");
    expect(a).toMatch(/feature: "analyse",[^\n]*turnstile: true[^\n]*guestIpPerHour: 10, guestIpPerDay: 30/);
    expect(read("supabase/functions/lookup-vehicle/index.ts")).toMatch(/guestIpPerHour: 20, guestIpPerDay: 40/);
  });
  it("rate-limit keys in the valuation endpoints no longer hold a raw IP", () => {
    for (const n of ["analyse-vehicle", "lookup-vehicle", "fair-price"]) expect(read(`supabase/functions/${n}/index.ts`)).not.toMatch(/clientIp\(req\)/);
  });
  it("the mcp function stays authenticated (OAuth) and read-only", () => {
    const m = read("supabase/functions/mcp/index.ts");
    expect(m).toMatch(/auth\.oauth\.issuer/);
    expect((m.match(/isAuthenticated\(\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

describe("bot-traffic migration", () => {
  const sql = read("supabase/migrations/20261216090000_bot_traffic_filter.sql");
  it("is purely additive: no table is dropped and no existing analytics row is touched", () => {
    expect(sql).not.toMatch(/drop table|delete from|truncate|update public\.(funnel_events|site_events|valuations)\b/i);
  });
  it("diverts browser inserts only, on both analytics tables", () => {
    expect(sql).toMatch(/role_name not in \('anon', 'authenticated'\)/);
    expect(sql).toMatch(/before insert on public\.funnel_events/);
    expect(sql).toMatch(/before insert on public\.site_events/);
  });
  it("leaves the funnel/session views alone, so it cannot clash with the did_paid change", () => {
    expect(sql).not.toMatch(/view public\.(funnel_daily|site_sessions)\b/);
  });
  it("valuations_real keeps the existing test-traffic exclusions and adds the crawl countries", () => {
    const v = sql.slice(sql.indexOf("view public.valuations_real"));
    expect(v).toMatch(/'v8qa', 'qa_test'/);
    expect(v).toMatch(/143decbf-1de0-445c-a610-e8375b2a771b/);
    expect(v).toMatch(/crawl_countries/);
  });
  it("tables are service-role only", () => {
    for (const t of ["bot_events", "bot_filter_config"]) expect(sql).toMatch(new RegExp(`revoke all on public\\.${t} from anon, authenticated`));
  });
});
