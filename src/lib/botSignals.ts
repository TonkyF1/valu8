/**
 * Is this page load a robot? Used to keep crawlers and scripted browsers out of the anonymous funnel
 * (funnel_events "landed" and the steps after it). site_events already skips these through analytics.ts.
 * Nothing here is stored or sent anywhere: it only decides whether to record a visit.
 */
const BOT_UA = /bot|crawl|spider|headless|lighthouse|prerender|slurp|facebookexternalhit|preview|phantomjs|puppeteer|playwright|selenium|python|curl\/|wget|node-fetch|axios|scrapy|httpclient|jsdom/i;

export type NavLike = { userAgent?: string; webdriver?: boolean; languages?: readonly string[] };

export function isAutomatedNavigator(nav: NavLike | undefined | null): boolean {
  if (!nav) return false;
  if (nav.webdriver === true) return true;
  if (BOT_UA.test(nav.userAgent || "")) return true;
  // Headless browsers often report no languages at all; real browsers always report at least one.
  if (Array.isArray(nav.languages) && nav.languages.length === 0) return true;
  return false;
}

let cached: boolean | null = null;
export function isAutomatedClient(): boolean {
  if (cached !== null) return cached;
  cached = typeof navigator === "undefined" ? false : isAutomatedNavigator(navigator as unknown as NavLike);
  return cached;
}
