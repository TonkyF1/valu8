// Sitemap <lastmod> dates (W3C YYYY-MM-DD) for every page in the sitemap that isn't a /value page.
// Each date is the last day the page's main, crawlable content really changed (from git history), not the
// build date. Bump a page's date here whenever you change its visible copy; leave it alone for styling,
// app-flow or code-only changes. /value pages use VALUE_PAGES_MODIFIED_ISO (valuePages.ts) instead.
// Node-safe: imported by scripts/sitemap.ts at build time. src/test/sitemapLastmod.test.ts keeps it complete.

export const PAGE_LASTMOD: Record<string, string> = {
  "/": "2026-12-16", // sample valuation, live advert figures, trust points and make links added
  "/check": "2026-11-17", // guest limit copy
  "/pricing": "2026-12-15", // Premium Report: buyer and seller lists, refund and asking-price wording
  "/how-it-works": "2026-11-20", // new page (Tony approved the sitemap URL 20 Nov)
  "/faq": "2026-11-20", // new page
  "/car-history-check": "2026-11-27", // new carVertical history check page
  "/example-report": "2026-11-20", // new page
  "/about": "2026-11-06",
  "/contact": "2026-11-06",
  "/privacy": "2026-11-21", // anonymous usage analytics line
  "/terms": "2026-11-21",
  "/disclaimers": "2026-11-06",
  "/embed-info": "2026-11-10",
  "/trade": "2026-12-16", // new Valu8 Trade page (PR #42, copy from 16 Dec); made indexable 16 Dec 2026
  "/blog": "2026-12-18", // Valu8 Blog hub launched (UK car news, price moves & market intelligence)
  "/blog/uk-used-car-market-december-2026-prices-days-to-sell-movers": "2026-12-18",
  "/blog/what-used-cars-actually-sell-for-vs-asking-prices-uk": "2026-12-18",
  "/blog/new-vs-used-2026-ev-discounts-zev-mandate-residuals": "2026-12-18",
  "/blog/buying-selling-rare-classic-cars-uk-valuation-guide": "2026-12-18",
  "/blog/car-parts-mot-advisories-hidden-costs-valuation": "2026-12-18",
  "/blog/sell-used-car-privately-vs-part-exchange-uk": "2026-12-18",
  "/guides": "2026-11-21", // guide titles and descriptions updated (shown on the index)
  "/guides/what-is-my-car-worth": "2026-12-16", // price table refreshed to the Dec 2026 advert data (15 Dec: FAQ names the Premium Report)
  "/guides/part-exchange-vs-private-sale": "2026-11-21", // trade-in value section
  "/guides/how-to-tell-if-a-used-car-is-overpriced": "2026-11-17",
  "/guides/how-to-sell-a-car-privately-safely": "2026-11-18",
  "/guides/check-mot-and-mileage-history-before-buying": "2026-11-10",
  "/guides/part-exchange-offer-too-low": "2026-11-18",
  "/guides/mot-advisories-car-value": "2026-11-18",
  "/guides/how-to-price-a-car-for-private-sale": "2026-11-10",
  "/guides/what-lowers-a-cars-value": "2026-11-10",
  "/guides/private-sale-vs-dealer-prices": "2026-11-21", // part exchange value targeting, new FAQ
  "/guides/electric-car-value": "2026-12-16", // prices refreshed to the Dec 2026 advert data (new guide 21 Nov)
};

/** /car-values/<make>/<model> pages with no /value match (indexable, in the sitemap). None today. */
export const CAR_VALUE_PAGES_MODIFIED_ISO = "2026-11-18";
