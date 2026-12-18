import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BLOG_ARTICLE_JSONLD_ID,
  BLOG_CATEGORIES,
  BLOG_POSTS,
  CONDENSED_GUIDE_GROUPS,
  UK_MARKET_SNAPSHOT,
  blogPostJsonLd,
} from "@/data/blogPosts";
import { ALL_ROUTES } from "@/data/allRoutes";
import { getRouteMeta } from "@/data/routeMeta";
import { buildRouteHtml } from "../../scripts/routePages";

const shell = readFileSync("index.html", "utf8");
const knownPaths = new Set(ALL_ROUTES.map((r) => r.path));

describe("Valu8 Blog SEO, prerendering and link integrity", () => {
  it("publishes 6 articles across all core UK automotive categories", () => {
    expect(BLOG_POSTS).toHaveLength(6);
    const usedCats = new Set(BLOG_POSTS.map((p) => p.category));
    for (const c of BLOG_CATEGORIES) expect(usedCats.has(c), c).toBe(true);
    expect(UK_MARKET_SNAPSHOT.updatedIso).toBe("2026-12-18");
  });

  it("gives /blog and every article unique titles <= 60 chars, descriptions <= 155 chars, single H1, and Article JSON-LD", () => {
    const hubMeta = getRouteMeta("/blog");
    expect(hubMeta.title.length).toBeLessThanOrEqual(60);
    expect(hubMeta.description.length).toBeLessThanOrEqual(155);
    expect(hubMeta.inSitemap).toBe(true);
    const hubHtml = buildRouteHtml(shell, hubMeta);
    expect(hubHtml.match(/<h1\b/g)?.length).toBe(1);
    expect(hubHtml).toContain('rel="canonical" href="https://valu8.uk/blog"');
    expect(hubHtml.toLowerCase()).toContain("free");
    expect(hubHtml.toLowerCase()).toContain("no email");

    const titles = new Set<string>([hubMeta.title]);
    for (const post of BLOG_POSTS) {
      const meta = getRouteMeta(post.path);
      expect(meta.inSitemap).toBe(true);
      expect(meta.title.length, post.slug).toBeLessThanOrEqual(60);
      expect(meta.description.length, post.slug).toBeLessThanOrEqual(155);
      expect(titles.has(meta.title), post.slug).toBe(false);
      titles.add(meta.title);

      const html = buildRouteHtml(shell, meta);
      expect(html.match(/<h1\b/g)?.length, post.slug).toBe(1);
      expect(html.match(/<h2\b/g)?.length ?? 0, post.slug).toBeGreaterThanOrEqual(3);
      expect(html).toContain(`rel="canonical" href="https://valu8.uk${post.path}"`);
      expect(html).toContain(`id="${BLOG_ARTICLE_JSONLD_ID}"`);

      const ld = JSON.parse(blogPostJsonLd(post));
      expect(ld["@type"]).toBe("BlogPosting");
      expect(ld.publisher.name).toBe("Valu8");
    }
  });

  it("ensures every internal link in blog posts and condensed guides resolves to a real route", () => {
    for (const post of BLOG_POSTS) {
      for (const l of [...post.relatedValueLinks, ...post.relatedGuideLinks]) {
        expect(knownPaths.has(l.to), `${post.slug} -> ${l.to}`).toBe(true);
      }
      for (const s of post.sections) {
        for (const text of [...s.paragraphs, ...(s.bullets ?? [])]) {
          for (const m of text.matchAll(/\[[^\]]+\]\((\/[^)]+)\)/g)) {
            expect(knownPaths.has(m[1]), `${post.slug} inline -> ${m[1]}`).toBe(true);
          }
        }
      }
    }
    const allCondensed = CONDENSED_GUIDE_GROUPS.flatMap((g) => g.items);
    expect(allCondensed).toHaveLength(11);
    for (const item of allCondensed) {
      expect(knownPaths.has(item.to), item.to).toBe(true);
    }
  });

  it("verifies every blog cover image exists in public/blog/ and stays lightweight", () => {
    for (const post of BLOG_POSTS) {
      expect(post.image).toMatch(/^\/blog\/[a-z0-9-]+\.webp$/);
      const buf = readFileSync(`public${post.image}`);
      expect(buf.byteLength, post.image).toBeGreaterThan(5_000);
      expect(buf.byteLength, post.image).toBeLessThan(150_000);
    }
  });
});
