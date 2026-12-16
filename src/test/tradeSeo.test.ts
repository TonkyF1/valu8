// /trade is the public Valu8 Trade landing page: indexable, in the sitemap, self-canonical. Its signed-in
// routes (/trade/app, /trade/admin) must stay noindex and out of the sitemap.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { buildSitemap } from "../../scripts/sitemap";
import { buildRouteHtml } from "../../scripts/routePages";
import { ALL_ROUTES } from "@/data/allRoutes";
import { getRouteMeta } from "@/data/routeMeta";
import { PAGE_LASTMOD } from "@/data/pageLastmod";

const shell = readFileSync("index.html", "utf8");
const robots = (html: string) => html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? null;

describe("/trade SEO", () => {
  const meta = getRouteMeta("/trade");

  it("has a unique title (<= 60 chars) and description (<= 155 chars) that only quote the real plans", () => {
    expect(meta.title.length).toBeLessThanOrEqual(60);
    expect(meta.description.length).toBeLessThanOrEqual(155);
    expect(meta.description).toContain("£29 a month");
    expect(meta.description).toContain("£6.99 day pass");
    expect(ALL_ROUTES.filter((r) => r.title === meta.title)).toHaveLength(1);
    expect(ALL_ROUTES.filter((r) => r.description === meta.description)).toHaveLength(1);
    expect(meta.noindex ?? false).toBe(false);
    expect(meta.canonicalPath ?? meta.path).toBe("/trade");
  });

  it("is in the sitemap with a lastmod", () => {
    expect(buildSitemap()).toContain(`<url><loc>https://valu8.uk/trade</loc><lastmod>${PAGE_LASTMOD["/trade"]}</lastmod>`);
  });

  it("prerenders with its title, description, canonical, OG/Twitter tags and no robots noindex", () => {
    const html = buildRouteHtml(shell, meta);
    expect(html).toContain(`<title>${meta.title}</title>`);
    expect(html).toContain('<link rel="canonical" href="https://valu8.uk/trade" />');
    expect(html).toContain('<meta property="og:url" content="https://valu8.uk/trade" />');
    for (const key of ["description", "twitter:description"]) expect(html).toContain(`<meta name="${key}" content="${meta.description}" />`);
    expect(html).toContain(`<meta property="og:title" content="${meta.title}" />`);
    expect(html).toContain(`<meta name="twitter:title" content="${meta.title}" />`);
    expect(robots(html)).toBeNull();
  });

  it("the page reads its SEO from routeMeta and no longer forces noindex", () => {
    const src = readFileSync("src/pages/Trade.tsx", "utf8");
    expect(src).toContain('useSeo(getRouteMeta("/trade"))');
    expect(src).not.toMatch(/noindex:\s*true/);
  });

  for (const path of ["/trade/app", "/trade/admin"]) {
    it(`${path} stays noindex and out of the sitemap`, () => {
      const m = getRouteMeta(path);
      expect(m.noindex).toBe(true);
      expect(m.inSitemap).toBe(false);
      expect(buildSitemap()).not.toContain(`<loc>https://valu8.uk${path}</loc>`);
      expect(robots(buildRouteHtml(shell, m))).toBe("noindex, follow");
    });
  }

  it("the signed-in Trade pages also set noindex in the app", () => {
    expect(readFileSync("src/pages/TradeApp.tsx", "utf8")).toMatch(/path: "\/trade\/app", noindex: true/);
    expect(readFileSync("src/pages/TradeAdmin.tsx", "utf8")).toMatch(/path: "\/trade\/admin", noindex: true/);
  });

  it("no other /trade/* route is indexable", () => {
    for (const r of ALL_ROUTES.filter((x) => x.path.startsWith("/trade/"))) expect(r.noindex, r.path).toBe(true);
  });
});
