// 16 Dec 2026 car value pages: price refresh, 30 more make pages, 27 new model pages (Tony approved the plan).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { MODEL_PRICES, PRICE_DATA_UPDATED } from "@/data/modelPriceBands";
import { VALUE_SLUG_REGISTRY } from "@/data/valueSlugRegistry";
import { MAKE_PAGES, findMakePageByMake } from "@/data/makePages";
import { getAnyRouteMeta } from "@/data/allRoutes";
import { FREE_NO_EMAIL_DESCRIPTION_SLUGS, makeStats, makeSummary, valueDataLine, valueIntro } from "@/data/valuePages";
import { NEW_MODELS, parseBands } from "../../scripts/pricebands/build";
import { buildRouteHtml } from "../../scripts/routePages";

const shell = readFileSync("index.html", "utf8");
const bands = parseBands(readFileSync("data/pricebands/2026-12-16/bands.txt", "utf8"));

describe("Dec 2026 price refresh", () => {
  it("dates the data December 2026 and keeps every published slug priced", () => {
    expect(PRICE_DATA_UPDATED).toBe("December 2026");
    for (const r of VALUE_SLUG_REGISTRY) expect(MODEL_PRICES.some((m) => m.slug === r.slug), r.slug).toBe(true);
  });
  it("every model's listings and bands match the committed aggregate", () => {
    for (const m of MODEL_PRICES) {
      const b = bands.get(m.slug)!;
      expect(m.listings, m.slug).toBe(b.n);
      expect(m.bands, m.slug).toEqual(b.bands);
    }
  });
});

describe("new model pages", () => {
  const added = Object.keys(NEW_MODELS);
  it("27 new models, each with 50+ adverts, 15+ seen in the last 30 days and 2+ year groups of 15+", () => {
    expect(added).toHaveLength(27);
    expect([...FREE_NO_EMAIL_DESCRIPTION_SLUGS].sort()).toEqual([...added].sort());
    for (const s of added) {
      const b = bands.get(s)!;
      expect(b.n, s).toBeGreaterThanOrEqual(50);
      expect(b.n30, s).toBeGreaterThanOrEqual(15);
      expect(b.bands.length, s).toBeGreaterThanOrEqual(2);
      expect(VALUE_SLUG_REGISTRY.some((r) => r.slug === s), s).toBe(true);
    }
  });
  it("indexable, in the sitemap, title starts with the question, description says free with no email, linked from the make page", () => {
    for (const s of added) {
      const meta = getAnyRouteMeta(`/value/${s}`);
      const m = MODEL_PRICES.find((x) => x.slug === s)!;
      expect(meta.title, s).toMatch(/^How much is my .+ worth\?/);
      expect(meta.title.length, s).toBeLessThanOrEqual(60);
      expect(meta.description, s).toContain("Free, no email needed");
      expect(meta.description.length, s).toBeLessThanOrEqual(155);
      expect(meta.inSitemap, s).toBe(true);
      const mp = findMakePageByMake(m.make);
      expect(mp, s).toBeDefined();
      expect(buildRouteHtml(shell, getAnyRouteMeta(mp!.path)), s).toContain(`href="/value/${s}"`);
    }
  });
  it("intro carries the model's own figures", () => {
    const m = MODEL_PRICES.find((x) => x.slug === "suzuki-s-cross")!;
    const top = [...m.years].sort((a, b) => b.count - a.count || b.year - a.year)[0];
    expect(valueIntro(m)).toContain(valueDataLine(m));
    expect(valueDataLine(m)).toContain(`${top.year}: ${top.count} adverts`);
  });
});

describe("make pages summary", () => {
  it("figures add up from MODEL_PRICES", () => {
    for (const p of MAKE_PAGES) {
      const s = makeStats(p);
      const sum = p.models.reduce((a, v) => a + (MODEL_PRICES.find((m) => m.slug === v.slug)?.listings ?? 0), 0);
      expect(s.adverts, p.make).toBe(sum);
      expect(makeSummary(p), p.make).toContain(`${sum.toLocaleString("en-GB")} UK adverts`);
      expect(makeSummary(p)).not.toMatch(/undefined|NaN/);
    }
  });
});
