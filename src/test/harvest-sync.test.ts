import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
// @ts-ignore plain .mjs modules (ts-expect-error fails the typecheck when the import resolves)
import { parseRobots, robotsAllows } from "../../scripts/harvest/robots.mjs";
// @ts-ignore plain .mjs modules (ts-expect-error fails the typecheck when the import resolves)
import { buildFeeds } from "../../scripts/harvest/fresh_feeds.mjs";
// @ts-ignore plain .mjs modules (ts-expect-error fails the typecheck when the import resolves)
import { toMarketRow, syncable, syncMarketListings, checkFreshness, creds } from "../../scripts/harvest/market_sync.mjs";

const robots = parseRobots(fs.readFileSync(path.join(__dirname, "fixtures/gumtree-robots.txt"), "utf8"));
const csv = (o: Record<string, unknown> = {}) => ({
  source: "gumtree", listing_id: "1805585538", url: "https://www.gumtree.com/p/ford/x/1805585538", make: "Ford", model: "Focus", trim: "1.6 Zetec", year: "2014",
  mileage: "81234.4", fuel: "Petrol", gearbox: "Manual", body: "Hatchback", engine_cc: "1596", price: "3000", seller_type: "private", location: "Leeds",
  first_seen: "2026-12-02", last_seen: "2026-12-16", status: "active", sold_price_inferred: "", desc: "call 07700 900123", ...o,
});
type Call = { url: string; init: { method: string; headers: Record<string, string>; body: string } };
const fakeFetch = (status = 201, bodyOut = "") => { const calls: Call[] = []; const fn = async (url: string, init: Call["init"]) => { calls.push({ url, init }); return { ok: status < 300, status, text: async () => bodyOut, json: async () => JSON.parse(bodyOut || "[]") }; }; return { calls, fn: fn as unknown as typeof fetch }; };
const env = { SUPABASE_URL: "https://x.supabase.co/", SUPABASE_SERVICE_ROLE_KEY: "svc" };

describe("fresh harvest respects gumtree robots.txt", () => {
  it("reads the live-format robots.txt and allows every feed url the collector builds", () => {
    expect(robots.length).toBeGreaterThan(50);
    const feeds = buildFeeds();
    expect(feeds.length).toBeGreaterThan(1000);
    const blocked = feeds.filter((f: { url: string }) => !robotsAllows(robots, f.url));
    expect(blocked.map((f: { url: string }) => f.url).slice(0, 5)).toEqual([]);
    expect(new Set(feeds.map((f: { key: string }) => f.key)).size).toBe(feeds.length);
  });

  it("would have refused the old deep crawl (/search?..., pagination, two query params)", () => {
    const old = "https://www.gumtree.com/search?search_category=cars&vehicle_make=ford&vehicle_model=focus&seller_type=private";
    expect(robotsAllows(robots, old)).toBe(false);
    expect(robotsAllows(robots, "https://www.gumtree.com/cars-vans-motorbikes/cars/ford/focus?seller_type=private&page=2")).toBe(false);
    expect(robotsAllows(robots, "https://www.gumtree.com/cars-vans-motorbikes/cars/ford/focus/page2")).toBe(false);
    expect(robotsAllows(robots, "https://www.gumtree.com/cars-vans-motorbikes/cars/ford/focus?seller_type=private")).toBe(true);
  });

  it("only ever builds page-1, single-param feed urls", () => {
    for (const f of buildFeeds()) {
      const u = new URL(f.url);
      expect(u.pathname.startsWith("/cars-vans-motorbikes/")).toBe(true);
      expect([...u.searchParams.keys()]).toEqual(["seller_type"]);
      expect(u.pathname).not.toMatch(/page\d/);
    }
  });
});

describe("market_listings sync", () => {
  it("maps a harvested row without location or free text", () => {
    const m = toMarketRow(csv());
    expect(m).toMatchObject({ id: "gt1805585538", source: "gumtree", make: "Ford", model: "Focus", variant: "1.6 Zetec", year: 2014, mileage: 81234, price: 3000, seller: "private", location: null, listed_on: "2026-12-02", last_seen: "2026-12-16" });
    expect(m.flags).toEqual({ status: "active", sold_price_inferred: null, body: "Hatchback", engine_cc: 1596 });
    expect(JSON.stringify(m)).not.toContain("07700");
    expect(JSON.stringify(m)).not.toContain("Leeds");
  });

  it("only syncs rows the table's constraints accept", () => {
    expect(syncable(csv())).toBe(true);
    expect(syncable(csv({ status: "duplicate" }))).toBe(false);
    expect(syncable(csv({ price: "" }))).toBe(false);
    expect(syncable(csv({ seller_type: "" }))).toBe(false);
    expect(syncable(csv({ model: "" }))).toBe(false);
  });

  it("inserts new ids first (ignore-duplicates) then refreshes without touching listed_on", async () => {
    const f = fakeFetch();
    const n = await syncMarketListings([csv(), csv({ listing_id: "2", price: "0" })], { env, fetchFn: f.fn });
    expect(n).toBe(1);
    expect(f.calls).toHaveLength(2);
    expect(f.calls[0].url).toBe("https://x.supabase.co/rest/v1/market_listings?on_conflict=id");
    expect(f.calls[0].init.headers.Prefer).toBe("resolution=ignore-duplicates,return=minimal");
    expect(JSON.parse(f.calls[0].init.body)[0].listed_on).toBe("2026-12-02");
    expect(f.calls[1].url).toContain("columns=");
    expect(f.calls[1].url).not.toContain("listed_on");
    expect(f.calls[1].init.headers.Prefer).toBe("resolution=merge-duplicates,return=minimal");
    expect(JSON.parse(f.calls[1].init.body)[0]).not.toHaveProperty("listed_on");
    expect(f.calls[0].init.headers.Authorization).toBe("Bearer svc");
  });

  it("batches 500 rows at a time", async () => {
    const f = fakeFetch();
    const rows = Array.from({ length: 1201 }, (_, i) => csv({ listing_id: String(1000 + i) }));
    expect(await syncMarketListings(rows, { env, fetchFn: f.fn })).toBe(1201);
    expect(f.calls).toHaveLength(6);
  });

  it("fails loudly when the secrets are missing or the write is rejected (the old code printed 'skipped')", async () => {
    expect(() => creds({})).toThrow(/not set/);
    await expect(syncMarketListings([csv()], { env: {}, fetchFn: fakeFetch().fn })).rejects.toThrow(/not set/);
    await expect(syncMarketListings([csv()], { env, fetchFn: fakeFetch(401, "bad key").fn })).rejects.toThrow(/HTTP 401/);
  });
});

describe("market_listings sync through the harvest-ingest function (no service key)", () => {
  const ienv = { SUPABASE_URL: "https://x.supabase.co/", HARVEST_INGEST_TOKEN: "tok" };
  const ok = (extra = {}) => fakeFetch(200, JSON.stringify({ received: 1, accepted: 1, rejected: 0, ...extra }));
  it("posts batches to /functions/v1/harvest-ingest with the token header and no service key", async () => {
    const f = ok();
    expect(await syncMarketListings([csv(), csv({ listing_id: "2", price: "0" })], { env: ienv, fetchFn: f.fn })).toBe(1);
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0].url).toBe("https://x.supabase.co/functions/v1/harvest-ingest");
    expect(f.calls[0].init.method).toBe("POST");
    expect(f.calls[0].init.headers["x-harvest-token"]).toBe("tok");
    expect(f.calls[0].init.headers.Authorization).toBeUndefined();
    const body = JSON.parse(f.calls[0].init.body);
    expect(body.action).toBe("upsert");
    expect(body.rows[0]).toMatchObject({ id: "gt1805585538", listed_on: "2026-12-02", location: null });
  });
  it("batches 500 rows per request", async () => {
    const f = ok();
    await syncMarketListings(Array.from({ length: 1201 }, (_, i) => csv({ listing_id: String(1000 + i) })), { env: ienv, fetchFn: f.fn });
    expect(f.calls.map((c) => JSON.parse(c.init.body).rows.length)).toEqual([500, 500, 201]);
  });
  it("prefers the ingest function when both are set, and fails loudly on a rejected token", async () => {
    const f = ok();
    await syncMarketListings([csv()], { env: { ...ienv, SUPABASE_SERVICE_ROLE_KEY: "svc" }, fetchFn: f.fn });
    expect(f.calls[0].url).toContain("/functions/v1/harvest-ingest");
    await expect(syncMarketListings([csv()], { env: ienv, fetchFn: fakeFetch(401, "unauthorized").fn })).rejects.toThrow(/HTTP 401/);
  });
  it("retries a 5xx from the function (database timeout under load) but not a 401", async () => {
    const e = { ...ienv, INGEST_RETRY_MS: "0" };
    let n = 0; const flaky = (async () => (++n < 3 ? { ok: false, status: 500, text: async () => "boom", json: async () => ({}) } : { ok: true, status: 200, text: async () => "", json: async () => ({ newest_last_seen: "2026-12-15" }) })) as unknown as typeof fetch;
    expect(await checkFreshness({ env: e, fetchFn: flaky, today: "2026-12-16" })).toEqual({ last: "2026-12-15", age: 1 });
    expect(n).toBe(3);
    const down = fakeFetch(500, "boom");
    await expect(syncMarketListings([csv()], { env: e, fetchFn: down.fn })).rejects.toThrow(/HTTP 500/);
    expect(down.calls).toHaveLength(3);
    const denied = fakeFetch(401, "unauthorized");
    await expect(syncMarketListings([csv()], { env: e, fetchFn: denied.fn })).rejects.toThrow(/HTTP 401/);
    expect(denied.calls).toHaveLength(1);
  });
  it("reads freshness through the function", async () => {
    const f = fakeFetch(200, JSON.stringify({ newest_last_seen: "2026-12-15", total: 9 }));
    expect(await checkFreshness({ env: ienv, fetchFn: f.fn, today: "2026-12-16" })).toEqual({ last: "2026-12-15", age: 1 });
    expect(f.calls[0].url).toBe("https://x.supabase.co/functions/v1/harvest-ingest");
    expect(JSON.parse(f.calls[0].init.body)).toEqual({ action: "freshness" });
    await expect(checkFreshness({ env: ienv, fetchFn: fakeFetch(200, JSON.stringify({ newest_last_seen: null })).fn })).rejects.toThrow(/empty/);
  });
});

describe("freshness check", () => {
  const rowsResp = (d: string | null) => fakeFetch(200, JSON.stringify(d ? [{ last_seen: d }] : []));
  it("passes when the newest row is recent", async () => {
    expect(await checkFreshness({ env, fetchFn: rowsResp("2026-12-15").fn, today: "2026-12-16" })).toEqual({ last: "2026-12-15", age: 1 });
  });
  it("fails when the table has gone stale (the 2 Dec -> 16 Dec situation)", async () => {
    await expect(checkFreshness({ env, fetchFn: rowsResp("2026-12-02").fn, today: "2026-12-16" })).rejects.toThrow(/stale.*2026-12-02.*14 days/);
  });
  it("honours MAX_STALE_DAYS, and fails on an empty table or missing secrets", async () => {
    await expect(checkFreshness({ env: { ...env, MAX_STALE_DAYS: "20" }, fetchFn: rowsResp("2026-12-02").fn, today: "2026-12-16" })).resolves.toBeTruthy();
    await expect(checkFreshness({ env, fetchFn: rowsResp(null).fn, today: "2026-12-16" })).rejects.toThrow(/empty/);
    await expect(checkFreshness({ env: {}, fetchFn: rowsResp("2026-12-15").fn })).rejects.toThrow(/not set/);
  });
});
