// Make pages (/value/audi, /value/ford) and the "Free, no email" titles on the top model pages and the homepage.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { ALL_ROUTES, getAnyRouteMeta } from "@/data/allRoutes";
import { MAKE_PAGES, MAKE_PAGE_MAKES, findMakePage, makeSlug } from "@/data/makePages";
import { VALUE_SLUG_REGISTRY } from "@/data/valueSlugRegistry";
import { FREE_NO_EMAIL_SLUGS, makeRows } from "@/data/valuePages";
import { getRouteMeta } from "@/data/routeMeta";
import { buildRouteHtml, routeData } from "../../scripts/routePages";
import { buildSitemap } from "../../scripts/sitemap";

const shell = readFileSync("index.html", "utf8");
const built = (path: string) => buildRouteHtml(shell, getAnyRouteMeta(path));
const tag = (html: string, re: RegExp) => html.match(re)?.[1];

describe("make pages", () => {
  it("covers Audi and Ford at /value/audi and /value/ford, plus every make with 3+ model pages (16 Dec 2026)", () => {
    expect(MAKE_PAGE_MAKES.slice(0, 2)).toEqual(["Audi", "Ford"]);
    expect(MAKE_PAGES.slice(0, 2).map((p) => p.path)).toEqual(["/value/audi", "/value/ford"]);
    expect(MAKE_PAGES).toHaveLength(32);
    expect(MAKE_PAGES.map((p) => p.path)).toEqual(expect.arrayContaining(["/value/volkswagen", "/value/mercedes-benz", "/value/land-rover", "/value/alfa-romeo"]));
  });
  it("make slugs never collide with a model slug and match the model slug prefix", () => {
    const slugs = new Set(VALUE_SLUG_REGISTRY.map((v) => v.slug));
    for (const p of MAKE_PAGES) {
      expect(slugs.has(p.slug), p.slug).toBe(false);
      expect(p.models.length).toBeGreaterThanOrEqual(3);
      for (const v of p.models) expect(v.slug.startsWith(makeSlug(v.make) + "-"), v.slug).toBe(true);
    }
  });
  it("has a unique title <= 60 and description <= 155, self-canonical, indexable, in the sitemap", () => {
    for (const p of MAKE_PAGES) {
      const meta = getAnyRouteMeta(p.path);
      expect(meta.title.length).toBeLessThanOrEqual(60);
      expect(meta.description.length).toBeLessThanOrEqual(155);
      expect(meta.title).toContain(`${p.make} value`);
      expect(meta.inSitemap).toBe(true);
      expect(meta.noindex).toBeFalsy();
      const html = built(p.path);
      expect(tag(html, /<title>([^<]*)<\/title>/)).toBe(meta.title);
      expect(html).toContain(`<link rel="canonical" href="https://valu8.uk${p.path}" />`);
      expect(html).not.toMatch(/name="robots"/);
      expect(html.match(/<h1\b/g)?.length).toBe(1);
      expect(buildSitemap()).toContain(`<loc>https://valu8.uk${p.path}</loc>`);
    }
  });
  it("links to every model page of the make, and each model page links back", () => {
    for (const p of MAKE_PAGES) {
      const html = built(p.path);
      for (const v of p.models) {
        expect(html, v.slug).toContain(`href="/value/${v.slug}"`);
        expect(built(`/value/${v.slug}`), v.slug).toContain(`href="${p.path}"`);
      }
      expect(makeRows(p)).toHaveLength(p.models.length);
    }
  });
  it("is a known route for the unknown-route script, and findMakePage ignores model slugs", () => {
    expect(routeData().v).toEqual(expect.arrayContaining(["audi", "ford"]));
    expect(findMakePage("audi")?.make).toBe("Audi");
    expect(findMakePage("ford-focus")).toBeUndefined();
  });
  it("keeps the sitemap at 321 URLs: the 261 before plus /value/audi, /value/ford, /trade, 30 more make pages and 27 new model pages (16 Dec 2026)", () => {
    expect(ALL_ROUTES.filter((r) => r.inSitemap)).toHaveLength(321);
  });
});

describe("Free, no email titles", () => {
  it("lists the five model pages and puts the wording in both title and description", () => {
    expect([...FREE_NO_EMAIL_SLUGS].sort()).toEqual(["ford-fiesta", "ford-focus", "ford-kuga", "nissan-qashqai", "vauxhall-astra"]);
    for (const s of FREE_NO_EMAIL_SLUGS) {
      const meta = getAnyRouteMeta(`/value/${s}`);
      expect(meta.title, s).toMatch(s === "ford-kuga" ? /^How much is my Ford Kuga worth\? Free valuation, no email$/ : /^How much is my .+ worth\? Free, no email \| Valu8$/);
      expect(meta.title.length, s).toBeLessThanOrEqual(60);
      expect(meta.description, s).toMatch(/no email needed/i);
      expect(meta.description.length, s).toBeLessThanOrEqual(155);
    }
  });
  it("leaves other models on the old wording", () => {
    expect(getAnyRouteMeta("/value/ford-puma").title).not.toContain("no email");
  });
  it("homepage title and description say free, no email", () => {
    const m = getRouteMeta("/");
    expect(m.title).toBe("Free Car Valuation, No Email | Value My Car UK | Valu8");
    expect(m.title.length).toBeLessThanOrEqual(60);
    expect(m.description).toContain("no email or sign-up needed");
    expect(m.description.length).toBeLessThanOrEqual(155);
    expect(shell).toContain(`<title>${m.title}</title>`);
    expect(shell).toContain(`<meta name="description" content="${m.description}">`);
  });
});
