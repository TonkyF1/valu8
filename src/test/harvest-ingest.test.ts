import { describe, it, expect } from "vitest";
import { cleanRow, cleanBatch, tokenOk, MAX_ROWS } from "../../supabase/functions/harvest-ingest/validate";
// @ts-ignore plain .mjs modules (ts-expect-error fails the typecheck when the import resolves)
import { toMarketRow } from "../../scripts/harvest/market_sync.mjs";

const csv = (o: Record<string, unknown> = {}) => ({
  source: "gumtree", listing_id: "1805585538", url: "https://www.gumtree.com/p/ford/x/1805585538", make: "Ford", model: "Focus", trim: "1.6 Zetec", year: "2014",
  mileage: "81234.4", fuel: "Petrol", gearbox: "Manual", body: "Hatchback", engine_cc: "1596", price: "3000", seller_type: "private", location: "Leeds",
  first_seen: "2026-12-02", last_seen: "2026-12-16", status: "active", sold_price_inferred: "", desc: "call 07700 900123", ...o,
});
const row = (o: Record<string, unknown> = {}) => ({ ...toMarketRow(csv()), ...o });

describe("harvest-ingest row validation", () => {
  it("accepts exactly what market_sync produces", () => {
    const c = cleanRow(row());
    expect(c).toMatchObject({ id: "gt1805585538", make: "Ford", model: "Focus", price: 3000, seller: "private", location: null, listed_on: "2026-12-02", last_seen: "2026-12-16" });
    expect(c!.flags).toEqual({ status: "active", sold_price_inferred: null, body: "Hatchback", engine_cc: 1596 });
  });
  it("never stores a location, free text or unknown fields", () => {
    const c = cleanRow(row({ location: "Leeds", desc: "call 07700 900123", extra: 1, flags: { status: "active", phone: "07700 900123" } }))!;
    expect(c.location).toBeNull();
    expect(JSON.stringify(c)).not.toMatch(/Leeds|07700|extra|phone/);
  });
  it("refuses rows the table or the policy would reject", () => {
    for (const bad of [
      { id: "x1" }, { id: "gt1; drop table" }, { source: "autotrader" }, { price: 0 }, { price: 1.5 }, { price: "3000" }, { seller: "trade" }, { make: "" },
      { year: 1900 }, { mileage: -1 }, { listed_on: "yesterday" }, { source_url: "javascript:alert(1)" }, { model: "x".repeat(200) },
    ]) expect(cleanRow(row(bad)), JSON.stringify(bad)).toBeNull();
    expect(cleanRow(null)).toBeNull();
    expect(cleanRow("a")).toBeNull();
  });
  it("caps the batch, drops bad and repeated rows and counts them", () => {
    expect(() => cleanBatch("nope")).toThrow(RangeError);
    expect(() => cleanBatch(Array.from({ length: MAX_ROWS + 1 }, () => row()))).toThrow(/at most 500/);
    expect(cleanBatch(Array.from({ length: MAX_ROWS }, (_, i) => row({ id: "gt" + i }))).rows).toHaveLength(MAX_ROWS);
    const b = cleanBatch([row(), row(), row({ id: "gt2", price: 0 }), row({ id: "gt3" })]);
    expect(b.rows.map((r) => r.id)).toEqual(["gt1805585538", "gt3"]);
    expect(b.rejected).toBe(2);
    expect(cleanBatch([])).toEqual({ rows: [], rejected: 0 });
  });
});

describe("harvest-ingest token check", () => {
  it("accepts only the exact token", async () => {
    expect(await tokenOk("secret-token", "secret-token")).toBe(true);
    expect(await tokenOk("secret-token ", "secret-token")).toBe(false);
    expect(await tokenOk("secret", "secret-token")).toBe(false);
    expect(await tokenOk("", "secret-token")).toBe(false);
    expect(await tokenOk(null, "secret-token")).toBe(false);
  });
  it("also accepts a token whose SHA-256 matches the stored hash (no function secret needed)", async () => {
    const hash = "bfd2e69c1cac4abee5e1a8bbcb1d8fb4b0b7e91f6e0a5c6fb2b2b2f6e3d5f2c1";
    const real = (await import("node:crypto")).createHash("sha256").update("my-random-token").digest("hex");
    expect(await tokenOk("my-random-token", undefined, real)).toBe(true);
    expect(await tokenOk("my-random-token2", undefined, real)).toBe(false);
    expect(await tokenOk("my-random-token", undefined, hash)).toBe(false);
    expect(await tokenOk("my-random-token", undefined, "not-a-hash")).toBe(false);
    expect(await tokenOk("other", "other", real)).toBe(true);
  });
  it("refuses everything when the server has no token configured", async () => {
    expect(await tokenOk("anything", undefined)).toBe(false);
    expect(await tokenOk("", "")).toBe(false);
  });
});
