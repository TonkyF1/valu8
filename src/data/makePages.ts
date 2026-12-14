// Make-level /value pages (/value/audi, /value/ford): one indexable page per listed make that links to every
// model page of that make. Light, Node-safe module (no price tables) so routes, the sitemap and the unknown-route
// script can use it. The body copy and price table live in valuePages.ts (makePageBodyHtml) and ModelValue.tsx.
//
// To add a make: append its name (exactly as in valueModels.ts) to MAKE_PAGE_MAKES, then run `bun scripts/sitemap.ts`
// and update the sitemap URL count in src/test/makePages.test.ts. Sitemap URLs only change with Tony's approval.
import { VALUE_SLUG_REGISTRY, type ValueSlugEntry } from "./valueSlugRegistry";

export const MAKE_PAGE_MAKES = ["Audi", "Ford"] as const;
/** Date the make pages' copy last changed (sitemap lastmod). */
export const MAKE_PAGES_MODIFIED_ISO = "2026-12-14";

const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;

export const makeSlug = (make: string) => make.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
export const makePagePath = (make: string) => `/value/${makeSlug(make)}`;

export type MakePage = { make: string; slug: string; path: string; models: ValueSlugEntry[] };

/** Every published model of the make (the add-only registry, so a page that loses its price data stays linked), A–Z. */
export function makeModels(make: string): ValueSlugEntry[] {
  return VALUE_SLUG_REGISTRY.filter((v) => v.make === make)
    .sort((a, b) => a.model.localeCompare(b.model, "en-GB", { numeric: true, sensitivity: "base" }));
}

export const MAKE_PAGES: MakePage[] = MAKE_PAGE_MAKES.map((make) => ({ make, slug: makeSlug(make), path: makePagePath(make), models: makeModels(make) }));
export const findMakePage = (slug?: string): MakePage | undefined => MAKE_PAGES.find((p) => p.slug === slug);
export const findMakePageByMake = (make: string): MakePage | undefined => MAKE_PAGES.find((p) => p.make === make);

/** Models named in the meta description, in order. */
const FEATURED: Record<string, string[]> = { Audi: ["A1", "A3", "A4"], Ford: ["Fiesta", "Focus", "Kuga"] };
const joinNames = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0] ?? "");

export function makePageTitle(make: string): string {
  const options = [
    `${make} value: how much is my ${make} worth? Free | Valu8`,
    `${make} value: how much is my ${make} worth? | Valu8`,
    `${make} value: what's my ${make} worth? | Valu8`,
  ];
  return options.find((t) => t.length <= TITLE_MAX) ?? `${make} value | Valu8`;
}

export function makePageDescription(make: string): string {
  const list = joinNames(FEATURED[make] ?? makeModels(make).slice(0, 3).map((v) => v.model));
  const options = [
    `${make} value in the UK: typical asking prices by model, including the ${make} ${list}. Free ${make} valuation by reg, no email needed.`,
    `${make} value in the UK: typical asking prices for every ${make} model we track. Free valuation by reg, no email needed.`,
    `${make} value: UK asking prices by model, plus a free valuation by reg. No email needed.`,
  ];
  return options.find((d) => d.length <= DESCRIPTION_MAX) ?? options[options.length - 1];
}
