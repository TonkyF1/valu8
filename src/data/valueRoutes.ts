// Route metadata for the /value/* asking-price pages. Kept apart from routeMeta.ts because it needs the
// full price tables (modelPriceBands.ts), which should only load with the /value pages themselves.
import type { RouteMeta } from "./routeMeta";
import { MODEL_PRICES } from "./modelPriceBands";
import { MAKE_PAGES, MAKE_PAGES_MODIFIED_ISO } from "./makePages";
import { makeMeta, VALUE_INDEX_DESCRIPTION, VALUE_INDEX_PATH, VALUE_INDEX_TITLE, VALUE_PAGES_MODIFIED_ISO, registryOnlyModels, valueFallbackMeta, valueMeta, valuePageModifiedIso, yearMeta } from "./valuePages";

export const VALUE_ROUTES: RouteMeta[] = [
  { path: VALUE_INDEX_PATH, title: VALUE_INDEX_TITLE, description: VALUE_INDEX_DESCRIPTION, priority: "0.8", inSitemap: true, lastmod: VALUE_PAGES_MODIFIED_ISO },
  // Make pages (/value/audi, /value/ford): indexable hubs linking to every model of the make (makePages.ts).
  ...MAKE_PAGES.map((p): RouteMeta => ({ ...makeMeta(p), priority: "0.8", inSitemap: true, lastmod: MAKE_PAGES_MODIFIED_ISO })),
  ...MODEL_PRICES.map((m): RouteMeta => ({ ...valueMeta(m), priority: "0.7", inSitemap: true, lastmod: valuePageModifiedIso(m.slug) })),
  // Templated year pages: noindex,follow and not in the sitemap (yearMeta). Enriched years are indexable.
  ...MODEL_PRICES.flatMap((m) => m.years.map((y): RouteMeta => { const ym = yearMeta(m, y); return { ...ym, priority: "0.6", inSitemap: !ym.noindex, lastmod: VALUE_PAGES_MODIFIED_ISO }; })),
  // Published slugs (valueSlugRegistry.ts) with no price data right now: still served and indexable, but never in the
  // sitemap: they only carry a short "not enough adverts" note (thin), so we don't ask Google to prioritise them.
  ...registryOnlyModels().map((v): RouteMeta => ({ ...valueFallbackMeta(v), priority: "0.7", inSitemap: false })),
];

const BY_PATH = new Map(VALUE_ROUTES.map((r) => [r.path, r]));

export function getValueRouteMeta(path: string): RouteMeta {
  const pathname = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const meta = BY_PATH.get(pathname);
  if (!meta) throw new Error(`Missing route metadata: ${pathname}`);
  return meta;
}
