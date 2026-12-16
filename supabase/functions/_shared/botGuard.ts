// Valu8 — bot and scraper guard helpers for the valuation endpoints.
//
// Pure (no Deno or network imports; env and headers are passed in) so it is unit-tested from the frontend
// test runner (src/test/botGuard.test.ts) and used by _shared/guard.ts in the edge functions.
//
// What lives here:
//  - client IP from the headers a caller cannot forge (Cloudflare's own header first) and a salted hash of it, so
//    the rate_limits table never stores a raw IP;
//  - obvious-scraper user-agent detection (API calls only; pages are never filtered);
//  - "suspicious request" signals used to decide when a Turnstile challenge is worth asking for;
//  - who gets which allowance: guest / signed-in / trader / admin;
//  - the calm 429 and 403 bodies.

export type Env = (name: string) => string | undefined;
type HeaderGetter = { get(name: string): string | null };

/** The one known trader account (260+ valuations since 4 Dec). More can be added with the TRADER_USER_IDS secret. */
export const KNOWN_TRADER_IDS: readonly string[] = ["d7cf1b52-ddaa-484c-848d-a428358a27e3"];

// ---------- IP ----------

/**
 * Client IP. Cloudflare sets cf-connecting-ip itself, so it cannot be forged by the caller; x-forwarded-for's first
 * entry can be (a client may send its own), so it is only the fallback.
 */
export function clientIpFrom(h: HeaderGetter): string {
  const pick = (name: string) => (h.get(name) ?? "").split(",")[0].trim();
  return pick("cf-connecting-ip") || pick("x-real-ip") || pick("x-forwarded-for") || "unknown";
}

/** Salted SHA-256 of an IP, shortened. Used in rate-limit keys so no raw IP is stored. */
export async function hashIp(ip: string, env: Env): Promise<string> {
  const salt = env("RATE_LIMIT_SALT") || "valu8-rl-v1";
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + ip));
  return Array.from(new Uint8Array(buf).slice(0, 10), (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------- user agents ----------

/**
 * Tools that are not browsers. Real visitors, including Googlebot-style crawlers fetching public pages, never hit
 * the valuation APIs with these. Matching is on the User-Agent only, so nothing here can affect a page load.
 */
const SCRAPER_UA = new RegExp(
  [
    "curl", "wget", "python", "aiohttp", "httpx", "urllib", "requests", "scrapy", "go-http-client", 
    "java/", "apache-httpclient", "libwww", "node-fetch", "undici", "axios", "superagent", "guzzle", "restsharp",
    "headless", "phantomjs", "puppeteer", "playwright", "selenium", "webdriver", "chromedriver", "cypress", "nightmare",
    "httrack", "mechanize", "scraper", "crawler", "spider", "harvest", "postmanruntime", "insomnia", "bot/", "-bot", "_bot",
  ].join("|"),
  "i",
);

/** Why a User-Agent looks like a scraper, or null when it looks like a normal browser or app. */
export function botUserAgentReason(ua: string | null | undefined): string | null {
  const s = (ua ?? "").trim();
  if (!s) return "no_user_agent";
  const m = SCRAPER_UA.exec(s);
  if (m) return "ua:" + m[0].toLowerCase().replace(/[^a-z0-9/_-]/g, "").slice(0, 20);
  return s.length < 12 ? "tiny_user_agent" : null;
}

/** Origins a genuine browser or the iOS app sends when it calls our functions. */
const OWN_ORIGINS = /^(https?:\/\/(www\.)?valu8\.uk|https:\/\/[a-z0-9-]+\.lovable\.app|https:\/\/[a-z0-9-]+\.lovableproject\.com|https?:\/\/localhost(:\d+)?|capacitor:\/\/localhost|ionic:\/\/localhost)$/i;

const csv = (v: string | undefined, fallback: string) =>
  (v ?? fallback).split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);

/** Countries that are asked for a human check first (the foreign crawl). Override with TURNSTILE_CHALLENGE_COUNTRIES. */
export const challengeCountries = (env: Env) => csv(env("TURNSTILE_CHALLENGE_COUNTRIES"), "CN,SG,HK");

/**
 * Signals that make a guest request worth a human check. Never blocks on its own: with Turnstile on it asks for a
 * token; without Turnstile it changes nothing.
 */
export function suspiciousReasons(h: HeaderGetter, env: Env): string[] {
  const out: string[] = [];
  const origin = (h.get("origin") ?? "").trim();
  if (!origin) out.push("no_origin");
  else if (!OWN_ORIGINS.test(origin)) out.push("foreign_origin");
  if (!(h.get("accept-language") ?? "").trim()) out.push("no_accept_language");
  const country = (h.get("cf-ipcountry") ?? "").trim().toUpperCase();
  if (country && challengeCountries(env).includes(country)) out.push("country_" + country.toLowerCase());
  return out;
}

// ---------- who is calling ----------

export type Tier = "admin" | "trader" | "user" | "guest";

export function traderIds(env: Env): Set<string> {
  const extra = (env("TRADER_USER_IDS") ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return new Set([...KNOWN_TRADER_IDS.map((s) => s.toLowerCase()), ...extra]);
}

/** admin: exempt from limits and the bot filter; trader: generous allowance; user: signed in; guest: signed out. */
export function tierOf(userId: string | null, isAdmin: boolean, env: Env): Tier {
  if (!userId) return "guest";
  if (isAdmin) return "admin";
  return traderIds(env).has(userId.toLowerCase()) ? "trader" : "user";
}

/** Multiplier on a signed-in user's per-minute and per-day caps. TRADER_MULTIPLIER overrides the default of 5. */
export function traderMultiplier(env: Env): number {
  const n = Number(env("TRADER_MULTIPLIER"));
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 5;
}

/** Bot filter switch: BOT_UA_FILTER=off turns it off, =log only logs, anything else (default) rejects. */
export function botFilterMode(env: Env): "block" | "log" | "off" {
  const m = (env("BOT_UA_FILTER") ?? "").trim().toLowerCase();
  return m === "off" || m === "log" ? m : "block";
}

/** True when the caller proved it is our own tooling: the shared bypass token (a secret), if one is set. */
export function hasBypass(h: HeaderGetter, env: Env): boolean {
  const t = env("BOT_BYPASS_TOKEN");
  return !!t && t.length >= 16 && h.get("x-valu8-bypass") === t;
}

// ---------- the limits a caller gets ----------

export interface LimitOptions {
  feature: string;
  perMinute?: number;
  perDay?: number;
  /** Per-IP per hour, signed-in or not (not for the trader account). */
  ipPerHour?: number;
  /** Signed-out callers only. */
  guestIpPerHour?: number;
  guestIpPerDay?: number;
}
export interface PlannedLimit { key: string; windowSeconds: number; max: number; kind: LimitKind }

/**
 * Which counters a call must pass, and their ceilings. Pure, so the whole policy is unit-tested:
 *  - admin: nothing (exempt);
 *  - guest: per-IP per hour and per day (IP is a salted hash, never raw);
 *  - signed-in: per-user burst (per minute) and per-day cap, plus the per-IP hourly cap;
 *  - trader: the per-user caps times TRADER_MULTIPLIER (default 5) and no per-IP cap (often a shared connection).
 * `dayCapOverride` is the DAILY_CAP_<FEATURE> env value, when set.
 */
export function planLimits(o: LimitOptions, who: { tier: Tier; userId: string | null; ipHash: string }, env: Env, dayCapOverride?: number): PlannedLimit[] {
  if (who.tier === "admin") return [];
  const f = o.feature.toLowerCase();
  const mult = who.tier === "trader" ? traderMultiplier(env) : 1;
  const out: PlannedLimit[] = [];
  if (o.ipPerHour && who.tier !== "trader") out.push({ key: `${f}:ip:${who.ipHash}:h`, windowSeconds: 3600, max: o.ipPerHour, kind: "hour" });
  if (!who.userId && o.guestIpPerHour) out.push({ key: `${f}:gip:${who.ipHash}:h`, windowSeconds: 3600, max: o.guestIpPerHour, kind: "hour" });
  if (!who.userId && o.guestIpPerDay) out.push({ key: `${f}:gip:${who.ipHash}:d`, windowSeconds: 86400, max: o.guestIpPerDay, kind: "day" });
  const perMinute = (o.perMinute ?? 0) * mult;
  const perDay = (dayCapOverride ?? o.perDay ?? 0) * mult;
  if (who.userId && perMinute) out.push({ key: `${f}:u:${who.userId}:m`, windowSeconds: 60, max: perMinute, kind: "burst" });
  if (who.userId && perDay) out.push({ key: `${f}:u:${who.userId}:d`, windowSeconds: 86400, max: perDay, kind: "day" });
  return out;
}

// ---------- responses ----------

/** Seconds until the fixed window a counter lives in rolls over. */
export function secondsToWindowEnd(windowSeconds: number, nowMs = Date.now()): number {
  const w = windowSeconds * 1000;
  return Math.max(1, Math.ceil((w - (nowMs % w)) / 1000));
}

export type LimitKind = "burst" | "hour" | "day";

/** The calm 429 body: same voice as the rest of the app, says when to come back, and no jargon. */
export function rateLimitedBody(kind: LimitKind, retryAfterSeconds: number) {
  const wait = retryAfterSeconds >= 3600 ? "in a while" : retryAfterSeconds >= 90 ? "in " + Math.ceil(retryAfterSeconds / 60) + " minutes" : "in a minute";
  const error = kind === "day"
    ? "You've reached today's limit for now. Please try again tomorrow, or email hello@valu8.uk if you need more."
    : "You're going a little fast. Give it a moment and try again " + wait + ".";
  return { error, code: "rate_limited" as const, limit: kind, retryAfterSeconds };
}

export const BOT_BLOCKED_BODY = {
  error: "This looks like automated traffic, so we couldn't run that. If you're a person, try again in a normal browser, or email hello@valu8.uk.",
  code: "automated_traffic" as const,
};

export const TURNSTILE_REQUIRED_BODY = {
  error: "One quick check first. Please confirm you're human and try again.",
  code: "turnstile_required" as const,
};
