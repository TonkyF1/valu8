// Homepage hook sections (sample valuation, live market figures, trust points): shared by the React homepage
// (src/components/home/HomeHook.tsx) and the prerendered homepage HTML (staticPageContent.ts), so both always say the same.
// Node-safe: relative imports only (the build plugin loads this without the @/ alias).
import { MODEL_PRICES, PRICE_DATA_UPDATED } from "./modelPriceBands";

/** Real figures from Supabase market_listings, read on HOME_STATS.asOf with:
 *    select count(*) from market_listings;   -- 151,174 on 16 Dec 2026
 *  Shown rounded DOWN to the thousand ("151,000+"), so it stays true as the harvest keeps adding adverts.
 *  Refresh alongside each price-data refresh. Never type in a number that didn't come from the database. */
export const HOME_STATS = { asOf: "2026-12-16", advertsTotal: 151174 } as const;

export const roundDownThousands = (n: number) => `${(Math.floor(n / 1000) * 1000).toLocaleString("en-GB")}+`;

/** Models and makes with published typical prices (straight from MODEL_PRICES, so it moves with the data). */
export const PRICED_MODELS = MODEL_PRICES.length;
export const PRICED_MAKES = new Set(MODEL_PRICES.map((m) => m.make)).size;

export type HomeFigure = { value: string; label: string; href?: string };
export const HOME_FIGURES: HomeFigure[] = [
  { value: roundDownThousands(HOME_STATS.advertsTotal), label: "UK car adverts analysed" },
  { value: String(PRICED_MODELS), label: "models with typical prices", href: "/value" },
  { value: String(PRICED_MAKES), label: "makes covered", href: "/value" },
];

// Sample valuation: a clearly labelled example built from real December asking prices for 2016 Ford Focus adverts with
// 40,000-80,000 miles (MODEL_PRICES), turned into the three figures with the same ratios the engine uses
// (_shared/ownComps.ts dealerFromPrivate: private x 1.10 + £1,500; _shared/pricing.ts tradeFrom: min(dealer x 0.74, private x 0.9)).
const r50 = (n: number) => Math.round(n / 50) * 50;
const gbp = (n: number) => "£" + n.toLocaleString("en-GB");
const focus = MODEL_PRICES.find((m) => m.slug === "ford-focus");
const focusYear = focus?.years.find((y) => y.year === 2016);
const focusRow = focusYear?.byMileage.find((b) => b.label.startsWith("40,000")) ?? null;
const P = focusRow?.median ?? focusYear?.median ?? 5650;
const D = P * 1.1 + 1500;
const T = Math.min(D * 0.74, P * 0.9);
const band = (mid: number): [number, number] => [r50(mid * 0.94), r50(mid * 1.06)];

export type SampleRow = { key: "trade" | "private" | "dealer"; label: string; tier: "Free" | "Premium"; lo: number; hi: number; text: string };
const row = (key: SampleRow["key"], label: string, tier: SampleRow["tier"], mid: number): SampleRow => {
  const [lo, hi] = band(mid);
  return { key, label, tier, lo, hi, text: `${gbp(lo)} – ${gbp(hi)}` };
};
export const SAMPLE = {
  title: "Example: 2016 Ford Focus",
  facts: "Hatchback · 62,000 miles · Petrol",
  image: "/cars/m/focus-mk3.svg",
  comps: focusRow?.count ?? focusYear?.count ?? 0,
  rows: [row("trade", "Part-exchange", "Premium", T), row("private", "Private sale", "Free", P), row("dealer", "Dealer forecourt", "Premium", D)],
  note: `Example only, not your car. Built from ${PRICE_DATA_UPDATED} UK asking prices for 2016 Ford Focus adverts with 40,000 to 80,000 miles. Your valuation uses your own registration, mileage and MOT history.`,
};

/** Exactly the refund line (same as MONEY_BACK in src/components/tesla/premium.ts; a test keeps them equal). */
export const HOME_REFUND_LINE = "Not useful? Email us within 14 days for a full refund.";

export const TRUST_POINTS: { title: string; body: string }[] = [
  { title: "We don't buy cars, so no lowball", body: "We don't buy, sell or broker cars, so we've no reason to nudge your number down." },
  { title: "Real UK advert data", body: "Every estimate starts from comparable UK car adverts, adjusted for age and mileage." },
  { title: "Official DVSA MOT history", body: "Every test, advisory and recorded mileage, from the government's own records." },
  { title: "ICO registered", body: "Registered with the UK Information Commissioner's Office, reference ZC283979." },
  { title: "Money-back promise", body: HOME_REFUND_LINE },
];

/** Make hubs linked from the homepage (each is a live /value/<make> page from makePages.ts). */
export const HOME_MAKES = ["Ford", "Vauxhall", "Volkswagen", "BMW", "Audi", "Mercedes-Benz", "Toyota", "Nissan", "Kia", "Hyundai", "Peugeot", "Skoda"] as const;
export const homeMakeHref = (make: string) => `/value/${make.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`;

export const HOME_HOOK_H2 = { sample: "Sample valuation", trust: "Why trust Valu8", makes: "Car values by make" } as const;
export const HOME_SAMPLE_LEAD = "Free, no email needed. Enter a reg and get a private-sale estimate with MOT history. Premium adds part-exchange and dealer prices.";
export const HOME_TRUST_LEAD = "Real figures from the adverts behind every valuation.";
export const HOME_TRADE_LINE = { text: "Dealer or trader? Value up to 50 regs at once", href: "/trade" };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** The same three sections as plain build-time HTML (React replaces it on mount). */
export function homeHookSampleHtml(): string {
  return `<section><h2>${HOME_HOOK_H2.sample}</h2><p>${esc(HOME_SAMPLE_LEAD)}</p><h3>${esc(SAMPLE.title)}</h3><p>${esc(SAMPLE.facts)}</p><ul>`
    + SAMPLE.rows.map((r) => `<li>${esc(r.label)} (${r.tier}): ${esc(r.text)}</li>`).join("")
    + `</ul><p>${esc(SAMPLE.note)}</p><p><a href="/valuation/new">Start your free valuation</a></p></section>`;
}
export function homeHookTrustHtml(): string {
  return `<section><h2>${HOME_HOOK_H2.trust}</h2><p>${esc(HOME_TRUST_LEAD)}</p><ul>`
    + HOME_FIGURES.map((f) => `<li><strong>${esc(f.value)}</strong> ${esc(f.label)}</li>`).join("") + "</ul><ul>"
    + TRUST_POINTS.map((t) => `<li><strong>${esc(t.title)}.</strong> ${esc(t.body)}</li>`).join("") + "</ul></section>";
}
export function homeHookMakesHtml(): string {
  return `<section><h2>${HOME_HOOK_H2.makes}</h2><p>`
    + HOME_MAKES.map((m) => `<a href="${homeMakeHref(m)}">${esc(m)}</a>`).join(" · ")
    + `</p><p><a href="${HOME_TRADE_LINE.href}">${esc(HOME_TRADE_LINE.text)}</a></p></section>`;
}
