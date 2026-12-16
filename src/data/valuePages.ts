// Node-safe content for the /value pages (React + build-time HTML in vite.config.ts).
// Figures are typical asking prices from UK adverts (generated into modelPriceBands.ts), not valuations.
import { MODEL_PRICES, PRICE_DATA_UPDATED, type ModelPrices, type YearPrices } from "./modelPriceBands";
import { enrichedYearHtml, findEnrichedYear } from "./enrichedYears";
import { enrichedModelHtml, findEnrichedModel } from "./enrichedModels";
import { VALUE_MODELS, valueModelPath, valueModelsByMake, type ValueModel } from "./valueModels";
import { modelDisplayName } from "./modelDisplayName";
import { CAR_MODELS, SEGMENT_LABEL, SEGMENT_TIPS, type CarModelPage } from "./carModels";
import { carRelated, carValueMatch, modelFaqs, modelSteps } from "./carValueContent";
import { SITE_URL } from "./routeMeta";
import { VALUE_SLUG_REGISTRY, type ValueSlugEntry } from "./valueSlugRegistry";
import { MAKE_PAGES, MAKE_PAGES_MODIFIED_ISO, findMakePageByMake, makePageDescription, makePagePath, makePageTitle, type MakePage } from "./makePages";

/** The parts of a model every /value/:slug page needs; priced models (ModelPrices) and registry-only slugs both fit. */
export type ValueRef = Pick<ModelPrices, "slug" | "make" | "model">;

export const VALUE_INDEX_PATH = "/value";
export const VALUE_INDEX_TITLE = "How much is my car worth? Free valuation & UK prices | Valu8";
export const VALUE_INDEX_DESCRIPTION = `Free car valuation by reg, plus typical UK asking prices by year for the ${MODEL_PRICES.length} most-advertised used car models. See what your car is worth to sell.`;
export const VALUE_INDEX_H1 = "How much is my car worth? Typical UK asking prices by model";
export const VALUE_INDEX_INTRO = "Typical asking prices from UK adverts for the most-advertised used cars, grouped by year. Pick your model for a quick guide, then value your own car for free.";

/** Display name (modelDisplayName); kept as the short name used across these pages. */
export const valueName = (m: ValueRef) => modelDisplayName(m);
export const valuePath = (m: ValueRef) => `/value/${m.slug}`;
export const yearPath = (m: ModelPrices, y: YearPrices | number) => `/value/${m.slug}/${typeof y === "number" ? y : y.year}`;
export const gbp = (n: number) => "£" + n.toLocaleString("en-GB");
export const miles = (n: number) => n.toLocaleString("en-GB") + " miles";

const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;

/** Model pages whose title and description lead with "Free, no email needed" (people search "car valuation free no
 *  email"). The app really is free with no email or account: guests get a full valuation (see src/lib/guest.ts). Add a
 *  slug here to extend it to another model; titles fall back to the old wording when the new one is over 60 chars. */
export const FREE_NO_EMAIL_SLUGS = new Set(["ford-focus", "ford-fiesta", "nissan-qashqai", "ford-kuga", "vauxhall-astra"]);

/** Model pages added 16 Dec 2026: their description leads with "Free, no email needed" too (title unchanged).
 *  Matches NEW_MODELS in scripts/pricebands/build.ts (a test checks). */
export const FREE_NO_EMAIL_DESCRIPTION_SLUGS = new Set([
  "suzuki-s-cross", "ds-ds-7", "toyota-verso", "jeep-grand-cherokee", "mazda-cx-30", "suzuki-splash", "jaguar-xj", "hyundai-i40", "alfa-romeo-giulia", "mercedes-benz-m-class", "mercedes-benz-s-class", "smart-fortwo-cabrio", "mazda-cx-3", "ford-b-max", "volkswagen-cc", "peugeot-508", "suzuki-jimny", "bmw-m3", "mitsubishi-mirage", "subaru-xv", "porsche-911", "suzuki-celerio", "lexus-ux", "skoda-rapid", "citroen-c5-aircross", "renault-grand-scenic", "ford-grand-c-max",
]);

/** First "How much is my X worth?" title that fits 60 chars: with "UK prices", full name before the name without a
 *  leading "Land Rover ", then the bare question, so every model page title matches the searched question. */
export function valueTitle(m: ValueRef): string {
  if (FREE_NO_EMAIL_SLUGS.has(m.slug)) {
    const t = `How much is my ${valueName(m)} worth? Free, no email | Valu8`;
    if (t.length <= TITLE_MAX) return t;
  }
  const tiers = (n: string) => [
    `How much is my ${n} worth? UK prices by year | Valu8`,
    `How much is my ${n} worth? UK prices | Valu8`,
    `How much is my ${n} worth? | Valu8`,
  ];
  const name = valueName(m);
  const short = name.replace(/^Land Rover /, "");
  const order = [tiers(name)[0], tiers(name)[1], tiers(short)[0], tiers(short)[1], tiers(name)[2], tiers(short)[2]];
  return order.find((t) => t.length <= TITLE_MAX) ?? `${short} value: UK prices by year | Valu8`;
}

export function valueMeta(m: ModelPrices) {
  const name = valueName(m);
  const all = m.bands.map((b) => b.median);
  const lo = gbp(Math.min(...all)), hi = gbp(Math.max(...all));
  const range = lo === hi ? lo : `${lo}–${hi}`;
  const e = findEnrichedModel(m.slug);
  // Click-through: answer the searched question, show the price range and data month, offer the free instant valuation.
  const freeNoEmail = FREE_NO_EMAIL_SLUGS.has(m.slug) || FREE_NO_EMAIL_DESCRIPTION_SLUGS.has(m.slug) ? [
    `How much is your ${name} worth? Free, no email needed: value it by reg in seconds. UK asking prices ${range} by year (${PRICE_DATA_UPDATED}).`,
    `How much is your ${name} worth? Free, no email needed: value it by reg in seconds. UK asking prices ${range} by year.`,
    `How much is your ${name} worth? Free, no email needed: value it by reg. UK asking prices ${range}.`,
  ] : [];
  const options = [
    ...freeNoEmail,
    `How much is your ${name} worth? UK asking prices ${range} by year (${PRICE_DATA_UPDATED}). Get a free instant valuation by reg.`,
    `How much is your ${name} worth? UK asking prices ${range} by year. Get a free instant valuation by reg.`,
    `How much is your ${name} worth? UK prices ${range}. Free instant valuation by reg.`,
  ];
  return {
    path: valuePath(m),
    title: e?.title ?? valueTitle(m),
    description: e?.description?.(m) ?? options.find((d) => d.length <= DESCRIPTION_MAX) ?? options[options.length - 1],
  };
}

export const valueH1 = (m: ValueRef) => `How much is my ${valueName(m)} worth?`;

const bandStart = (label: string) => parseInt(label, 10);
/** "2018–2020" stays as is; "2021 and newer" -> "2021-or-newer"; "2008 and older" -> "2008-or-older". */
export const bandPhrase = (label: string) => label.replace(/^(\d{4}) and newer$/, "$1-or-newer").replace(/^(\d{4}) and older$/, "$1-or-older");

/** Featured-snippet answer under the H1, from the newest year band. */
export function valueAnswer(m: ModelPrices): string | null {
  if (!m.bands.length) return null;
  const b = [...m.bands].sort((x, y) => bandStart(y.band) - bandStart(x.band))[0];
  return `In ${PRICE_DATA_UPDATED}, a ${bandPhrase(b.band)} ${valueName(m)} is typically advertised for ${gbp(b.median)} (most between ${gbp(b.low)} and ${gbp(b.high)}), based on ${m.listings.toLocaleString("en-GB")} UK adverts.`;
}

export function valueIntro(m: ModelPrices): string {
  const name = valueName(m);
  return `How much is my ${name} worth? Age and mileage matter most, so here's what a used ${name} is typically advertised for in the UK, grouped by year. ${valueDataLine(m)}It's a guide to ${name} values from UK adverts, not a valuation: condition, trim and history move the price of an individual car too. For your own ${name}'s value, get a free instant valuation by reg.`;
}

/** The model's own figures for the intro: the most-advertised year (15+ adverts), with its median and typical mileage.
 *  Empty when no single year has 15 adverts. Every number comes from MODEL_PRICES. */
export function valueDataLine(m: ModelPrices): string {
  const top = [...m.years].sort((a, b) => b.count - a.count || b.year - a.year)[0];
  if (!top) return "";
  const span = m.years.length > 1 ? ` Our year-by-year figures run from ${m.years[0].year} to ${m.years[m.years.length - 1].year}.` : "";
  return `The most-advertised year is ${top.year}: ${top.count} adverts with a median asking price of ${gbp(top.median)}${top.mileage ? ` at about ${miles(top.mileage)}` : ""}.${span} `;
}

export const VALUE_TABLE_NOTE = (m: ModelPrices) =>
  `Typical asking prices from UK adverts (${m.listings.toLocaleString("en-GB")} ${valueName(m)} adverts, updated ${PRICE_DATA_UPDATED}). Typical range is the middle half of asking prices. Year groups with fewer than 15 adverts are not shown.`;

export const VALUE_YEARS_INTRO = (m: ModelPrices) =>
  `Typical ${valueName(m)} asking prices for every year we have enough adverts for. Pick a year for its mileage breakdown. Years with fewer than 15 adverts are not listed.`;

// ---------- Year-by-year data on the model page (P1-2) ----------

/** ISO date the /value page content last changed (WebPage dateModified). Bump it with every price-data refresh. */
export const VALUE_PAGES_MODIFIED_ISO = "2026-12-16";
/** Last change to the copy shared by every /value/:slug page (intro, headings, meta). Feeds lastmod/dateModified,
 *  not the "prices last updated" date. */
export const VALUE_COPY_MODIFIED_ISO = "2026-12-16";
/** dateModified / sitemap lastmod for one /value/:slug page: a hand-enriched model's own date when it's later. */
export function valuePageModifiedIso(slug: string): string {
  const e = findEnrichedModel(slug);
  return [VALUE_PAGES_MODIFIED_ISO, VALUE_COPY_MODIFIED_ISO, e?.modifiedIso ?? ""].sort().pop()!;
}
export const VALUE_UPDATED_TEXT = `Prices last updated: ${PRICE_DATA_UPDATED}.`;

const MIN_YEAR_ADVERTS = 15;

/** Median year-on-year fall in median asking price, over consecutive years with at least 15 adverts each.
 *  Null when there are fewer than 4 such steps or the result is outside 5–35%. */
export function valueDepreciation(m: ModelPrices): { pct: number; steps: number; from: number; to: number } | null {
  const ys = m.years.filter((y) => y.count >= MIN_YEAR_ADVERTS && y.median > 0).sort((a, b) => a.year - b.year);
  const drops: number[] = [];
  for (let i = 0; i + 1 < ys.length; i++) if (ys[i + 1].year === ys[i].year + 1) drops.push(1 - ys[i].median / ys[i + 1].median);
  if (drops.length < 4) return null;
  const d = [...drops].sort((a, b) => a - b);
  const mid = d.length % 2 ? d[(d.length - 1) / 2] : (d[d.length / 2 - 1] + d[d.length / 2]) / 2;
  const pct = Math.round(mid * 100);
  // Outside 5–35% the sample is too patchy to say anything useful (e.g. vans, or gaps between years).
  if (pct < 5 || pct > 35) return null;
  return { pct, steps: drops.length, from: ys[0].year, to: ys[ys.length - 1].year };
}

export const VALUE_DEPRECIATION_H2 = (m: ValueRef) => `How much a ${valueName(m)} loses per year`;
export function valueDepreciationText(m: ModelPrices): string | null {
  const d = valueDepreciation(m);
  if (!d) return null;
  const name = valueName(m);
  return `Comparing ${d.from} to ${d.to} ${name} adverts year by year, each extra year of age typically takes about ${d.pct}% off the median asking price (the middle of ${d.steps} year-on-year changes). Mileage and condition move the price as much as age, so treat this as a rough guide.`;
}

/** The year with the most adverts that has a mileage breakdown (at least 2 rows). */
export function valueMileageYear(m: ModelPrices): YearPrices | null {
  const ys = m.years.filter((y) => y.byMileage.length >= 2);
  if (!ys.length) return null;
  return ys.reduce((a, b) => (b.count > a.count ? b : a));
}
export const VALUE_MILEAGE_H2 = (m: ValueRef) => `How mileage changes the price of a ${valueName(m)}`;
export const VALUE_MILEAGE_INTRO = (m: ModelPrices, y: YearPrices) =>
  `Median asking prices by mileage for the ${y.year} ${valueName(m)}, the year with the most adverts (${y.count}).`;

/** Model-specific so the heading matches "sell my X" searches. */
export const PRICE_TYPES_H2 = (m: ValueRef) => `Selling your ${valueName(m)}: private sale, part-exchange or dealer price?`;
export const PRICE_TYPES_COPY = (m: ValueRef): string[] => [
  `The figures on this page are asking prices from UK used-car adverts. They show what sellers are hoping to get for a ${valueName(m)}, so the price a car actually sells for is often a little lower after negotiation.`,
  `Selling privately usually gets you closest to these figures, once you leave some room to haggle. A part-exchange offer from a dealer is usually lower, because the dealer has to prepare and resell the car at a profit.`,
  `Buying from a dealer usually costs more than buying privately, but can include preparation and a warranty. A free Valu8 valuation gives you a private-sale estimate for your own car, and the optional £2.99 Premium Report adds part-exchange and dealer figures.`,
];
export const PRICE_TYPES_LINKS: [string, string][] = [
  ["/guides/part-exchange-vs-private-sale", "Part-exchange vs private sale"],
  ["/guides/private-sale-vs-dealer-prices", "Private sale vs dealer prices"],
  ["/guides/what-is-my-car-worth", "What is my car worth?"],
];
/** Models sold only or mainly as electric (or with a big EV share), whose pages link to the EV value guide. */
export const EV_VALUE_SLUGS = new Set(["tesla-model-3", "tesla-model-y", "nissan-leaf", "cupra-born", "skoda-enyaq", "hyundai-ioniq", "kia-niro", "hyundai-kona"]);
export const priceTypesLinks = (m: ValueRef & { slug: string }): [string, string][] =>
  EV_VALUE_SLUGS.has(m.slug) ? [...PRICE_TYPES_LINKS, ["/guides/electric-car-value", "Electric car values"]] : PRICE_TYPES_LINKS;

/** Other /value pages for the same make (internal links), A–Z. */
export function sameMakeModels(slug: string, make: string): ValueModel[] {
  return VALUE_MODELS.filter((v) => v.make === make && v.slug !== slug)
    .sort((a, b) => a.model.localeCompare(b.model, "en-GB", { numeric: true, sensitivity: "base" }));
}

// ---------- Model page guidance (moved here from /car-values/*, which now redirect to /value) ----------

/** The /car-values model this /value page replaces, when there is one (gives the segment and related models). */
export const valueCarModel = (m: ValueRef): CarModelPage | undefined => CAR_MODELS.find((c) => `${c.makeSlug}-${c.slug}` === m.slug);

export type ValueGuidance = {
  name: string;
  steps: string[];
  segment: { label: string; tips: string[] } | null;
  faqs: { q: string; a: string }[];
  related: ValueModel[];
};

/** Visible guidance blocks for /value/:slug. React (ModelValue.tsx) and build HTML (valueBodyHtml) both render
 *  exactly this, and the FAQPage JSON-LD uses the same faqs. Related links only go to /value pages. */
export function valueGuidance(m: ValueRef): ValueGuidance {
  const name = valueName(m);
  const car = valueCarModel(m);
  const pool = car ? carRelated(car) : CAR_MODELS.filter((c) => c.make === m.make);
  const fromPool = (list: CarModelPage[]) => list.map(carValueMatch).filter((v): v is ValueModel => !!v && v.slug !== m.slug);
  let related = fromPool(pool);
  if (!related.length) related = fromPool(CAR_MODELS).slice(0, 6);
  related = related.filter((v, i) => related.findIndex((x) => x.slug === v.slug) === i);
  return {
    name,
    steps: modelSteps(name),
    segment: car ? { label: SEGMENT_LABEL[car.segment], tips: SEGMENT_TIPS[car.segment] } : null,
    faqs: [...modelFaqs(name, car ? SEGMENT_LABEL[car.segment] : undefined), ...enrichedFaqs(m)],
    related,
  };
}

/** Model-specific FAQs from enrichedModels.ts (priced models only, as the answers use the price data). */
function enrichedFaqs(m: ValueRef): { q: string; a: string }[] {
  const e = findEnrichedModel(m.slug);
  const priced = e && MODEL_PRICES.find((x) => x.slug === m.slug);
  return e && priced ? e.faqs(priced) : [];
}

/** FAQPage JSON-LD for /value/:slug, same text as the visible FAQ (escaped for inline <script>). */
export function valueFaqJsonLd(m: ValueRef): string {
  return JSON.stringify({
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: valueGuidance(m).faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  }).replace(/</g, "\\u003c");
}

/** BreadcrumbList JSON-LD (Home / Car values / model) with absolute URLs. */
export function valueBreadcrumbJsonLd(m: ValueRef): string {
  return JSON.stringify({
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Car values", item: `${SITE_URL}${VALUE_INDEX_PATH}` },
      { "@type": "ListItem", position: 3, name: valueName(m), item: SITE_URL + valuePath(m) },
    ],
  }).replace(/</g, "\\u003c");
}

/** WebPage JSON-LD for /value/:slug with dateModified (same title and description as the page head). */
export function valueWebPageJsonLd(m: ValueRef): string {
  const priced = MODEL_PRICES.find((x) => x.slug === m.slug);
  const meta = priced ? valueMeta(priced) : valueFallbackMeta(m);
  return JSON.stringify({
    "@context": "https://schema.org", "@type": "WebPage",
    "@id": SITE_URL + valuePath(m), url: SITE_URL + valuePath(m),
    name: meta.title, description: meta.description, inLanguage: "en-GB",
    dateModified: valuePageModifiedIso(m.slug),
    isPartOf: { "@type": "WebSite", name: "Valu8", url: `${SITE_URL}/` },
  }).replace(/</g, "\\u003c");
}

/** BreadcrumbList JSON-LD for a hub page (Home / hub). */
export function hubBreadcrumbJsonLd(name: string, path: string): string {
  return JSON.stringify({
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name, item: SITE_URL + path },
    ],
  }).replace(/</g, "\\u003c");
}
export const HUB_BREADCRUMB_JSONLD_ID = "hub-breadcrumb-jsonld";
export const hubHeadHtml = (name: string, path: string) =>
  `<script type="application/ld+json" id="${HUB_BREADCRUMB_JSONLD_ID}">${hubBreadcrumbJsonLd(name, path)}</script>`;

export const VALUE_WEBPAGE_JSONLD_ID = "value-webpage-jsonld";
export const VALUE_BREADCRUMB_JSONLD_ID = "value-breadcrumb-jsonld";
export const VALUE_FAQ_JSONLD_ID = "value-faq-jsonld";

export function valueHeadHtml(m: ValueRef): string {
  return `<script type="application/ld+json" id="${VALUE_BREADCRUMB_JSONLD_ID}">${valueBreadcrumbJsonLd(m)}</script>\n`
    + `<script type="application/ld+json" id="${VALUE_FAQ_JSONLD_ID}">${valueFaqJsonLd(m)}</script>\n`
    + `<script type="application/ld+json" id="${VALUE_WEBPAGE_JSONLD_ID}">${valueWebPageJsonLd(m)}</script>`;
}

// ---------- Registry-only model pages (published slug, no current price data) ----------

/** Published slugs with no price data right now. They keep an indexable (200, not noindex) /value page but stay
 *  out of the sitemap. Parameters exist for tests. */
export function registryOnlyModels(registry: ValueSlugEntry[] = VALUE_SLUG_REGISTRY, prices: ValueRef[] = MODEL_PRICES): ValueSlugEntry[] {
  const priced = new Set(prices.map((m) => m.slug));
  return registry.filter((r) => !priced.has(r.slug));
}
export const findRegistryOnly = (slug?: string): ValueSlugEntry | undefined => registryOnlyModels().find((r) => r.slug === slug);

export const VALUE_NO_DATA_COPY = (m: ValueRef) =>
  `We don't have enough recent UK adverts for the ${valueName(m)} to show typical asking prices right now. You can still get a free valuation for your own ${valueName(m)}.`;

export function valueFallbackMeta(m: ValueRef) {
  return {
    path: valuePath(m),
    title: valueTitle(m),
    description: `See what a used ${valueName(m)} is worth in the UK and get a free valuation by registration from Valu8.`,
  };
}

// ---------- Per-year pages (/value/:slug/:year) ----------

/** Templated year pages stay live (shared in social replies) but are noindex,follow and out of the
 *  sitemap; only hand-enriched years (enrichedYears.ts) are indexable. */
export const yearTitle = (name: string, year: number) => {
  const t = `How much is my ${year} ${name} worth? | Valu8`;
  return t.length <= TITLE_MAX ? t : `${year} ${name} value | Valu8`;
};

export function yearMeta(m: ModelPrices, y: YearPrices) {
  const name = valueName(m);
  const e = findEnrichedYear(m.slug, y.year);
  return {
    path: yearPath(m, y),
    title: e?.title ?? yearTitle(name, y.year),
    description: e?.description ?? `A ${y.year} ${name} is typically advertised for ${gbp(y.median)} in the UK (most between ${gbp(y.low)} and ${gbp(y.high)}), from ${y.count} adverts. Get a free valuation for your own ${y.year} ${valueName(m)}.`,
    noindex: !e,
  };
}

export function yearIntro(m: ModelPrices, y: YearPrices): string {
  const name = valueName(m);
  const mil = y.mileage ? `, with a typical advertised mileage of about ${miles(y.mileage)}` : "";
  return `A ${y.year} ${name} is typically advertised for around ${gbp(y.median)} in the UK, with the middle half of asking prices between ${gbp(y.low)} and ${gbp(y.high)}. That's from ${y.count} UK adverts for the ${y.year} ${valueName(m)}${mil}. It's a guide to asking prices, not a valuation: mileage, condition, trim and history all move the price of an individual car.`;
}

export const YEAR_NOTE = (m: ModelPrices, y: YearPrices) =>
  `Typical asking prices from UK adverts (${y.count} adverts for the ${y.year} ${valueName(m)}, updated ${PRICE_DATA_UPDATED}). Typical range is the middle half of asking prices. Mileage rows with fewer than 8 adverts are not shown.`;

export function neighbourYears(m: ModelPrices, y: YearPrices): YearPrices[] {
  const i = m.years.findIndex((x) => x.year === y.year);
  return [m.years[i - 1], m.years[i + 1]].filter(Boolean) as YearPrices[];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---- Presentation classes shared with the React page (src/components/value/ValueVisuals.tsx), so the prerendered
// HTML already has the final card layout and nothing re-flows when React takes over. Text is unchanged.
const CARD = "rounded-2xl border border-border bg-card/60 p-5 md:p-7";
const TABLE_WRAP = "overflow-x-auto rounded-xl border border-border text-sm [&_table]:w-full [&_th]:px-4 [&_th]:py-3 [&_th]:text-left [&_th]:font-medium [&_th]:text-muted-foreground [&_td]:px-4 [&_td]:py-3 [&_tr]:border-b [&_tr]:border-border [&_tbody_tr:last-child]:border-0 [&_a]:text-primary [&_caption]:sr-only";
const CHEVRON = `<svg class="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;
const SUMMARY = "flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden";
const card = (inner: string, cls = "mt-6") => `<section class="${CARD} ${cls}">${inner}</section>`;
const disclosure = (summaryHtml: string, inner: string, cls = "", chrome = false) =>
  `<details class="group ${cls}"><summary class="${SUMMARY}"${chrome ? " data-decor" : ""}><span class="min-w-0">${summaryHtml}</span>${CHEVRON}</summary><div class="pt-3">${inner}</div></details>`;
const VIEW_TABLE = `<span class="text-sm font-medium text-primary">View table</span>`;
const tableDisclosure = (table: string) => disclosure(VIEW_TABLE, `<div class="${TABLE_WRAP}">${table}</div>`, "mt-5 border-t border-border pt-2", true);
const chips = (items: string) => `<ul class="flex flex-wrap gap-2 text-sm">${items}</ul>`;
const CHIP = "inline-flex min-h-[44px] items-center rounded-full border border-border bg-card/60 px-4";

/** Full year table: one row per year, each year linking to its (noindex) year page. */
function yearTableHtml(m: ModelPrices): string {
  if (!m.years.length) return "";
  const name = esc(valueName(m));
  return card(`<section><h2>${name} value by year</h2><p class="text-sm text-muted-foreground mb-5">${esc(VALUE_YEARS_INTRO(m))}</p>`
    + tableDisclosure(`<table><caption>${name} asking prices for every year</caption><thead><tr><th>Year</th><th>Median asking price</th><th>Typical range</th><th>Typical mileage</th><th>Adverts</th></tr></thead><tbody>`
    + m.years.map((y) => `<tr><td><a href="${yearPath(m, y)}">${y.year}</a></td><td>${gbp(y.median)}</td><td>${gbp(y.low)} – ${gbp(y.high)}</td><td>${y.mileage ? miles(y.mileage) : "–"}</td><td>${y.count}</td></tr>`).join("")
    + `</tbody></table>`) + `</section>`);
}

function depreciationHtml(m: ModelPrices): string {
  const t = valueDepreciationText(m);
  return t ? `<section class="${CARD}"><h2>${esc(VALUE_DEPRECIATION_H2(m))}</h2><p class="text-sm text-muted-foreground leading-relaxed">${esc(t)}</p></section>` : "";
}

function mileageHtml(m: ModelPrices): string {
  const y = valueMileageYear(m);
  if (!y) return "";
  return `<section class="${CARD}"><h2>${esc(VALUE_MILEAGE_H2(m))}</h2><p class="text-sm text-muted-foreground mb-4">${esc(VALUE_MILEAGE_INTRO(m, y))}</p>`
    + tableDisclosure(`<table><caption>${y.year} ${esc(valueName(m))} asking prices by mileage</caption><thead><tr><th>Mileage</th><th>Median asking price</th><th>Adverts</th></tr></thead><tbody>`
    + y.byMileage.map((r) => `<tr><td>${esc(r.label)}</td><td>${gbp(r.median)}</td><td>${r.count}</td></tr>`).join("") + `</tbody></table>`) + `</section>`;
}

function priceTypesHtml(m: ValueRef): string {
  return card(disclosure(`<h2>${esc(PRICE_TYPES_H2(m))}</h2>`,
    PRICE_TYPES_COPY(m).map((p) => `<p class="text-sm text-muted-foreground leading-relaxed mt-3">${esc(p)}</p>`).join("")
    + `<ul class="mt-4 flex flex-wrap gap-2 text-sm">${priceTypesLinks(m).map(([href, label]) => `<li><a class="${CHIP} text-primary" href="${href}">${esc(label)}</a></li>`).join("")}</ul>`));
}

function moreFromMakeHtml(m: ValueRef): string {
  const others = sameMakeModels(m.slug, m.make);
  if (!others.length) return "";
  const mp = findMakePageByMake(m.make);
  return `<section class="mt-10"><h2>More ${esc(m.make)} asking prices</h2>` + chips(others.map((v) => `<li><a class="${CHIP}" href="${valueModelPath(v)}">${esc(modelDisplayName(v))}</a></li>`).join(""))
    + (mp ? `<p class="mt-3 text-sm"><a class="text-primary" href="${mp.path}">${esc(makeAllLabel(mp.make))}</a></p>` : "") + `</section>`;
}

function guidanceHtml(m: ValueRef): string {
  const g = valueGuidance(m);
  const name = esc(g.name);
  return card(disclosure(`<h2>How we value a ${name}</h2>`, `<ol class="space-y-3 text-sm text-muted-foreground [counter-reset:step]">${g.steps.map((s) => `<li class="flex gap-3 [counter-increment:step] before:content-[counter(step)] before:mt-0.5 before:flex before:h-6 before:w-6 before:shrink-0 before:items-center before:justify-center before:rounded-full before:border before:border-primary/40 before:text-xs before:font-semibold before:text-primary">${esc(s)}</li>`).join("")}</ol>`))
    + (g.segment ? card(`<section><h2>What moves the value of a ${esc(g.segment.label)}</h2><ul class="grid gap-3 text-sm sm:grid-cols-2">${g.segment.tips.map((t) => `<li class="rounded-xl border border-border bg-background/60 p-3">${esc(t)}</li>`).join("")}</ul></section>`) : "")
    + card(`<section><h2>${name} valuation FAQ</h2><div class="divide-y divide-border">${g.faqs.map((f) => disclosure(`<h3>${esc(f.q)}</h3>`, `<p class="text-sm text-muted-foreground leading-relaxed pb-3">${esc(f.a)}</p>`)).join("")}</div></section>`)
    + (g.related.length ? `<section class="mt-8"><h2>Related valuations</h2>${chips(g.related.map((v) => `<li><a class="${CHIP}" href="${valueModelPath(v)}">${esc(modelDisplayName(v))}</a></li>`).join(""))}</section>` : "");
}

/** Laptop (1024px+) layout for model pages: content column plus a sticky 340px summary rail. Shared with ModelValue.tsx. */
export const VALUE_GRID_CLASS = "lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-10";
export const VALUE_RAIL_CLASS = "hidden lg:block lg:sticky lg:top-24";

/** The newest year group: the figures in the hero tiles and the laptop summary rail. */
export function valueHeadlineBand(m: ModelPrices): ModelPrices["bands"][number] | null {
  return m.bands.length ? [...m.bands].sort((x, y) => parseInt(y.band, 10) - parseInt(x.band, 10))[0] : null;
}

const STAT = (label: string, value: string, wide = false, accent = false) => `<div class="${wide ? "col-span-2 " : ""}rounded-xl border border-border bg-background/60 px-4 py-3"><div class="text-xs text-muted-foreground">${label}</div><div class="mt-1 text-xl md:text-2xl font-semibold tabular-nums ${accent ? "text-primary" : "text-foreground"}">${value}</div></div>`;
/** Decorative repeat of on-page figures (data-decor): hero tiles on phones/tablets, sticky rail on laptops. */
function railHtml(m: ModelPrices, name: string): string {
  const h = valueHeadlineBand(m);
  if (!h) return "";
  return `<aside class="${VALUE_RAIL_CLASS}" data-decor><div class="rounded-3xl border border-border bg-card/70 p-6"><p class="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">${name} · ${esc(h.band)}</p>`
    + `<p class="mt-3 text-4xl font-semibold tabular-nums tracking-tight text-primary">${gbp(h.median)}</p><p class="mt-1 text-sm text-muted-foreground">Median asking price</p>`
    + `<div class="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-5 text-sm"><div><div class="text-muted-foreground">Typical range</div><div class="mt-1 font-semibold tabular-nums">${gbp(h.low)} – ${gbp(h.high)}</div></div><div><div class="text-muted-foreground">Adverts</div><div class="mt-1 font-semibold tabular-nums">${m.listings.toLocaleString("en-GB")}</div></div></div>`
    + `<a class="mt-6 inline-flex w-full min-h-12 items-center justify-center rounded-md bg-primary px-6 py-3 font-semibold text-primary-foreground" href="/valuation/new">Value my ${name} free</a></div></aside>`;
}

const MAIN_CLASS = "container max-w-3xl py-8 md:py-14 pb-28 md:pb-14 [&_h1]:text-4xl md:[&_h1]:text-5xl [&_h1]:font-semibold [&_h1]:tracking-tight [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:font-medium [&_h3]:py-1 [&_nav]:text-xs [&_nav]:text-muted-foreground [&_nav]:mb-4 [&_section>h2]:mb-3 [&_.cta_h2]:text-lg";
const MAIN_OPEN = `<main id="main" class="${MAIN_CLASS}">`;
const CRUMBS = (name: string) => `<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="${VALUE_INDEX_PATH}">Car values</a> / <span aria-current="page">${name}</span></nav>`;
const HERO = "rounded-3xl border border-border bg-gradient-to-b from-card to-background p-5 md:p-9";
const CTA_BOX = (name: string, railed = false) => `<div class="cta mt-6 rounded-2xl border border-primary/30 bg-background/70 p-5${railed ? " lg:hidden" : ""}"><h2>Get a figure for your ${name}</h2><p class="text-sm text-muted-foreground mt-1">Enter your reg for a free valuation based on your car's year, mileage and MOT history.</p><p class="mt-4"><a class="inline-flex w-full min-h-14 items-center justify-center rounded-md bg-primary px-6 py-3 font-semibold text-primary-foreground" href="/valuation/new">Value my ${name} free</a></p></div>`;

export function valueBodyHtml(m: ModelPrices): string {
  const name = esc(valueName(m));
  const hasDep = !!valueDepreciationText(m), hasMil = !!valueMileageYear(m);
  const dm = depreciationHtml(m) + mileageHtml(m);
  const h = valueHeadlineBand(m);
  const tiles = h ? `<div class="mt-6 grid grid-cols-2 gap-3 lg:hidden" data-decor>${STAT("Median asking price", gbp(h.median), false, true)}${STAT("Adverts", m.listings.toLocaleString("en-GB"))}${STAT("Typical range", `${gbp(h.low)} – ${gbp(h.high)}`, true)}</div>` : "";
  return `${MAIN_OPEN.replace("max-w-3xl", "max-w-3xl lg:max-w-6xl")}${CRUMBS(name)}<div class="${VALUE_GRID_CLASS}"><div class="min-w-0"><div class="${HERO} [&_h1+p]:mt-5 [&_h1+p]:text-lg md:[&_h1+p]:text-xl [&_h1+p]:leading-relaxed">`
    + `<h1>${esc(valueH1(m))}</h1><p>${esc(valueAnswer(m) ?? "")}</p>`
    + tiles + CTA_BOX(name, !!h) + `<p class="text-muted-foreground mt-6 text-sm leading-relaxed">${esc(valueIntro(m))}</p></div>`
    + card(`<section><h2>Typical ${name} asking prices by year group</h2>`
      + tableDisclosure(`<table><caption>Typical ${name} asking prices by year group</caption><thead><tr><th>Years</th><th>Median asking price</th><th>Typical range</th></tr></thead><tbody>`
      + m.bands.map((b) => `<tr><td>${esc(b.band)}</td><td>${gbp(b.median)}</td><td>${gbp(b.low)} – ${gbp(b.high)}</td></tr>`).join("")
      + `</tbody></table>`)
      + `<p class="text-xs text-muted-foreground mt-4 leading-relaxed">${esc(VALUE_TABLE_NOTE(m))}</p><p class="text-xs text-muted-foreground mt-1"><time datetime="${VALUE_PAGES_MODIFIED_ISO}">${esc(VALUE_UPDATED_TEXT)}</time></p></section>`)
    + yearTableHtml(m)
    + (hasDep || hasMil ? `<div class="mt-6 grid gap-6 ${hasDep && hasMil ? "md:grid-cols-2" : ""}">${dm}</div>` : "")
    + (findEnrichedModel(m.slug) ? card(disclosure(`<span class="text-lg font-semibold">Read the full ${name} guide</span>`, `<article class="text-foreground/85 leading-relaxed [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mt-10 [&_h2]:mb-3 [&_p]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_a]:text-primary [&_a]:underline">${enrichedModelHtml(findEnrichedModel(m.slug)!, m)}</article>`, "", true)) : "")
    + priceTypesHtml(m)
    + guidanceHtml(m)
    + moreFromMakeHtml(m)
    + `<p class="mt-10 text-sm"><a class="text-primary" href="/value">All models</a></p></div>${railHtml(m, name)}</div></main>`;
}

export function yearBodyHtml(m: ModelPrices, y: YearPrices): string {
  const name = esc(valueName(m));
  const rows = y.byMileage.length
    ? `<table><caption>${y.year} ${name} asking prices by mileage</caption><thead><tr><th>Mileage</th><th>Median asking price</th><th>Adverts</th></tr></thead><tbody>`
      + y.byMileage.map((r) => `<tr><td>${esc(r.label)}</td><td>${gbp(r.median)}</td><td>${r.count}</td></tr>`).join("") + `</tbody></table>`
    : "";
  return `<main id="main"><h1>How much is my ${y.year} ${name} worth?</h1><p>${esc(yearIntro(m, y))}</p>`
    + `<ul><li>Median asking price: ${gbp(y.median)}</li><li>Typical range: ${gbp(y.low)} – ${gbp(y.high)}</li><li>UK adverts: ${y.count}</li>`
    + (y.mileage ? `<li>Typical mileage: ${miles(y.mileage)}</li>` : "") + `</ul>${rows}<p>${esc(YEAR_NOTE(m, y))}</p>`
    + `<p><a href="/valuation/new">Value my ${y.year} ${esc(valueName(m))} free</a></p>`
    + neighbourYears(m, y).map((n) => `<p><a href="${yearPath(m, n)}">${n.year} ${name} prices</a></p>`).join("")
    + (findEnrichedYear(m.slug, y.year) ? `<section>${enrichedYearHtml(findEnrichedYear(m.slug, y.year)!, m, y)}</section>` : "")
    + `<p><a href="${valuePath(m)}">All ${name} years</a></p><p><a href="/value">All models</a></p></main>`;
}

/** Build-time body for a registry-only slug: same breadcrumb, H1 and guidance as a priced page, no table. */
export function valueFallbackBodyHtml(m: ValueRef): string {
  const name = esc(valueName(m));
  return `${MAIN_OPEN}${CRUMBS(name)}`
    + `<h1>${esc(valueH1(m))}</h1><p>${esc(VALUE_NO_DATA_COPY(m))}</p>`
    + `<p><a href="/valuation/new">Value my ${name} free</a></p>`
    + guidanceHtml(m)
    + moreFromMakeHtml(m)
    + `<p><a href="/value">All models</a></p></main>`;
}

export function valueIndexBodyHtml(): string {
  return `<main id="main"><h1>${esc(VALUE_INDEX_H1)}</h1><p>${esc(VALUE_INDEX_INTRO)}</p>`
    + valueModelsByMake().map((g) => { const mp = findMakePageByMake(g.make); return `<section><h2>${esc(g.make)}</h2>${mp ? `<p><a href="${mp.path}">${esc(makeAllLabel(mp.make))}</a></p>` : ""}<ul>` + g.models.map((v) => `<li><a href="${valueModelPath(v)}">How much is my ${esc(modelDisplayName(v))} worth?</a></li>`).join("") + `</ul></section>`; }).join("")
    + `<p><a href="/valuation/new">Value a car free</a></p></main>`;
}


// ---------- Make pages (/value/audi, /value/ford): see makePages.ts ----------

const withArticle = (make: string) => (/^[aeiou]/i.test(make) ? "an " : "a ") + make;
export const makeAllLabel = (make: string) => `All ${make} values`;
export const makeH1 = (make: string) => `${make} value: how much is my ${make} worth?`;
export const makeIntro = (make: string) =>
  `${make} values depend mostly on the model, its age and its mileage. Below is every ${make} model we track, with the typical UK asking price range from the oldest to the newest year group. Pick yours for prices by year, or enter your reg for a free valuation of your own ${make}: no email or account needed.`;
export const makeTableH2 = (make: string) => `${make} models and typical UK asking prices`;
export const makeTableNote = (make: string) =>
  `Typical asking prices from UK adverts (updated ${PRICE_DATA_UPDATED}): the lowest and highest median price across each model's year groups. They are a guide, not a valuation of your own ${make}.`;
export const makeFactorsH2 = (make: string) => `What changes the value of ${withArticle(make)}`;
export const makeFactors = (make: string): string[] => [
  `Model and engine: the same ${make} badge can mean very different money depending on the model, engine and fuel type.`,
  `Age and mileage: these matter most. Compare cars of the same year and a similar mileage, not just the same model.`,
  `Trim and condition: higher trims and a clean, well-kept car sit towards the top of the asking prices.`,
  `Service and MOT history: a full service record and a clean MOT history help a ${make} hold its price.`,
];

export type MakeRow = { slug: string; name: string; range: string | null; adverts: number | null; listings: number };
/** One row per model of the make, most-advertised first (models without price data last, A–Z). */
export function makeRows(p: MakePage): MakeRow[] {
  return p.models.map((v): MakeRow => {
    const m = MODEL_PRICES.find((x) => x.slug === v.slug);
    const meds = m ? m.bands.map((b) => b.median) : [];
    const lo = meds.length ? Math.min(...meds) : 0, hi = meds.length ? Math.max(...meds) : 0;
    return { slug: v.slug, name: modelDisplayName(v), range: meds.length ? (lo === hi ? gbp(lo) : `${gbp(lo)} to ${gbp(hi)}`) : null, adverts: m ? m.listings : null, listings: m ? m.listings : 0 };
  }).sort((a, b) => b.listings - a.listings || a.name.localeCompare(b.name, "en-GB", { numeric: true }));
}
/** Real figures for a make page's hero: published models, total adverts, the most-advertised model, and the lowest and
 *  highest median across every model's year groups. All from MODEL_PRICES. */
export function makeStats(p: MakePage) {
  const priced = p.models.map((v) => MODEL_PRICES.find((x) => x.slug === v.slug)).filter((m): m is ModelPrices => !!m);
  const adverts = priced.reduce((a, m) => a + m.listings, 0);
  const top = [...priced].sort((a, b) => b.listings - a.listings)[0];
  const bands = priced.flatMap((m) => m.bands.map((b) => ({ m, b })));
  const lo = bands.length ? bands.reduce((x, y) => (y.b.median < x.b.median ? y : x)) : null;
  const hi = bands.length ? bands.reduce((x, y) => (y.b.median > x.b.median ? y : x)) : null;
  return { models: p.models.length, adverts, top, lo, hi };
}
/** Model name without the make ("C-Class", "Range Rover Evoque"), unless the model carries the make itself ("DS 3"). */
const shortName = (m: ValueRef) => {
  const full = modelDisplayName(m);
  return !m.model.startsWith(m.make) && full.startsWith(m.make + " ") ? full.slice(m.make.length + 1) : full;
};
export function makeSummary(p: MakePage): string {
  const s = makeStats(p);
  if (!s.top || !s.lo || !s.hi) return "";
  return `We track ${s.models} ${p.make} models from ${s.adverts.toLocaleString("en-GB")} UK adverts. The most advertised is the ${shortName(s.top)} (${s.top.listings.toLocaleString("en-GB")} adverts). Median asking prices run from ${gbp(s.lo.b.median)} for a ${bandPhrase(s.lo.b.band)} ${shortName(s.lo.m)} to ${gbp(s.hi.b.median)} for a ${bandPhrase(s.hi.b.band)} ${shortName(s.hi.m)}.`;
}
export const makeStatTiles = (p: MakePage): { label: string; value: string }[] => {
  const s = makeStats(p);
  return s.top ? [{ label: "Models", value: String(s.models) }, { label: "Adverts", value: s.adverts.toLocaleString("en-GB") }, { label: "Most advertised", value: shortName(s.top) }] : [];
};
export const otherMakePages = (p: MakePage) => MAKE_PAGES.filter((x) => x.slug !== p.slug);

export const makeMeta = (p: MakePage) => ({ path: p.path, title: makePageTitle(p.make), description: makePageDescription(p.make) });

export function makeBreadcrumbJsonLd(p: MakePage): string {
  return JSON.stringify({
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Car values", item: `${SITE_URL}${VALUE_INDEX_PATH}` },
      { "@type": "ListItem", position: 3, name: p.make, item: SITE_URL + p.path },
    ],
  }).replace(/</g, "\\u003c");
}
export function makeWebPageJsonLd(p: MakePage): string {
  const meta = makeMeta(p);
  return JSON.stringify({
    "@context": "https://schema.org", "@type": "WebPage",
    "@id": SITE_URL + p.path, url: SITE_URL + p.path,
    name: meta.title, description: meta.description, inLanguage: "en-GB",
    dateModified: MAKE_PAGES_MODIFIED_ISO,
    isPartOf: { "@type": "WebSite", name: "Valu8", url: `${SITE_URL}/` },
  }).replace(/</g, "\\u003c");
}
export const makeHeadHtml = (p: MakePage) =>
  `<script type="application/ld+json" id="${VALUE_BREADCRUMB_JSONLD_ID}">${makeBreadcrumbJsonLd(p)}</script>\n`
  + `<script type="application/ld+json" id="${VALUE_WEBPAGE_JSONLD_ID}">${makeWebPageJsonLd(p)}</script>`;

const MAKE_STAT = (label: string, value: string, wide: boolean) => `<div class="${wide ? "col-span-2 md:col-span-1 " : ""}min-w-0 rounded-xl border border-border bg-background/60 px-4 py-3"><div class="text-xs text-muted-foreground">${label}</div><div class="mt-1 text-xl md:text-2xl font-semibold tabular-nums text-foreground">${value}</div></div>`;
/** Build-time body for a make page (React twin: MakeValue in ModelValue.tsx). */
export function makePageBodyHtml(p: MakePage): string {
  const make = esc(p.make);
  const rows = makeRows(p);
  const table = `<div class="${TABLE_WRAP}"><table><caption>${make} models and typical UK asking prices</caption><thead><tr><th>Model</th><th>Typical asking prices</th><th>Adverts</th></tr></thead><tbody>`
    + rows.map((r) => `<tr><td><a href="/value/${r.slug}">${esc(r.name)}</a></td><td>${r.range ?? "Not enough recent adverts"}</td><td>${r.adverts?.toLocaleString("en-GB") ?? "–"}</td></tr>`).join("") + `</tbody></table></div>`;
  return `${MAIN_OPEN}${CRUMBS(make)}<div class="${HERO}"><h1>${esc(makeH1(p.make))}</h1>${makeStatTiles(p).length ? `<div class="mt-6 grid grid-cols-2 md:grid-cols-3 gap-3">${makeStatTiles(p).map((t, i) => MAKE_STAT(t.label, esc(t.value), i === 2)).join("")}</div>` : ""}${makeSummary(p) ? `<p class="mt-5 text-lg leading-relaxed text-foreground">${esc(makeSummary(p))}</p>` : ""}<p class="text-muted-foreground mt-4 leading-relaxed">${esc(makeIntro(p.make))}</p>${CTA_BOX(make)}</div>`
    + card(`<section><h2>${esc(makeTableH2(p.make))}</h2>${table}<p class="text-xs text-muted-foreground mt-4 leading-relaxed">${esc(makeTableNote(p.make))}</p></section>`)
    + card(`<section><h2>${esc(makeFactorsH2(p.make))}</h2><ul class="grid gap-3 text-sm sm:grid-cols-2">${makeFactors(p.make).map((t) => `<li class="rounded-xl border border-border bg-background/60 p-3">${esc(t)}</li>`).join("")}</ul></section>`)
    + `<section class="mt-10"><h2>More car values</h2>${chips(otherMakePages(p).map((o) => `<li><a class="${CHIP}" href="${o.path}">${esc(makeAllLabel(o.make))}</a></li>`).join("") + `<li><a class="${CHIP}" href="/value">All models</a></li>`)}</section></main>`;
}
