import { describe, it, expect } from "vitest";
import {
  BOT_BLOCKED_BODY, KNOWN_TRADER_IDS, TURNSTILE_REQUIRED_BODY, botFilterMode, botUserAgentReason, challengeCountries, clientIpFrom,
  hasBypass, hashIp, planLimits, rateLimitedBody, secondsToWindowEnd, suspiciousReasons, tierOf, traderMultiplier, type PlannedLimit,
} from "../../supabase/functions/_shared/botGuard";
import { turnstileFreePerHour, turnstileMode, turnstileNeeded } from "../../supabase/functions/_shared/guestCap";
import { isAutomatedNavigator } from "../lib/botSignals";

const envOf = (o: Record<string, string> = {}) => (k: string) => o[k];
const hdr = (o: Record<string, string>) => ({ get: (k: string) => o[k.toLowerCase()] ?? null });

/** In-memory twin of public.check_rate_limit: fixed windows, count then compare (same maths as the SQL function). */
function limiter() {
  const counts = new Map<string, number>();
  let now = 1_800_000_000_000;
  const check = (l: PlannedLimit) => {
    const w = Math.floor(now / 1000 / l.windowSeconds);
    const k = l.key + "@" + w;
    const n = (counts.get(k) ?? 0) + 1;
    counts.set(k, n);
    return n <= l.max;
  };
  /** Runs every planned counter (as guard() does) and returns the first one that tripped. */
  const call = (plan: PlannedLimit[]) => {
    const ok = plan.map(check);
    return plan.find((_, i) => !ok[i]) ?? null;
  };
  return { call, advance: (sec: number) => { now += sec * 1000; } };
}

const GUEST = { tier: "guest" as const, userId: null, ipHash: "abc123" };
const USER = { tier: "user" as const, userId: "11111111-1111-1111-1111-111111111111", ipHash: "abc123" };
const ANALYSE = { feature: "analyse", perMinute: 4, perDay: 25, ipPerHour: 40, guestIpPerHour: 10, guestIpPerDay: 30 };

describe("user-agent filter (API calls only)", () => {
  const blocked = [
    "curl/8.5.0", "python-requests/2.31.0", "Python-urllib/3.11", "Go-http-client/2.0", "Scrapy/2.11 (+https://scrapy.org)",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 Playwright", "node-fetch/1.0", "axios/1.6.0", "Wget/1.21", "Java/17.0.1", "aiohttp/3.9", "PostmanRuntime/7.36",
    "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "", "x",
  ];
  const allowed = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
    "Mozilla/5.0 (Linux; Android 13; CUBOT P80) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36 EdgA/119.0",
  ];
  it.each(blocked)("rejects %s", (ua) => expect(botUserAgentReason(ua)).not.toBeNull());
  it.each(allowed)("lets a normal browser through: %s", (ua) => expect(botUserAgentReason(ua)).toBeNull());
  it("reports a reason that can be logged", () => {
    expect(botUserAgentReason("")).toBe("no_user_agent");
    expect(botUserAgentReason("curl/8.5.0")).toBe("ua:curl");
  });
  it("can be switched to log-only or off", () => {
    expect(botFilterMode(envOf())).toBe("block");
    expect(botFilterMode(envOf({ BOT_UA_FILTER: "LOG" }))).toBe("log");
    expect(botFilterMode(envOf({ BOT_UA_FILTER: "off" }))).toBe("off");
  });
  it("the bypass header only works with a long shared secret", () => {
    expect(hasBypass(hdr({ "x-valu8-bypass": "short" }), envOf({ BOT_BYPASS_TOKEN: "short" }))).toBe(false);
    const t = "0123456789abcdef0123";
    expect(hasBypass(hdr({ "x-valu8-bypass": t }), envOf({ BOT_BYPASS_TOKEN: t }))).toBe(true);
    expect(hasBypass(hdr({ "x-valu8-bypass": t }), envOf())).toBe(false);
  });
  it("the 403 body is calm and machine-readable", () => {
    expect(BOT_BLOCKED_BODY.code).toBe("automated_traffic");
    expect(BOT_BLOCKED_BODY.error).toMatch(/hello@valu8\.uk/);
  });
});

describe("client ip and hashing", () => {
  it("prefers Cloudflare's own header over a forgeable x-forwarded-for", () => {
    expect(clientIpFrom(hdr({ "cf-connecting-ip": "1.2.3.4", "x-forwarded-for": "9.9.9.9, 1.2.3.4" }))).toBe("1.2.3.4");
    expect(clientIpFrom(hdr({ "x-forwarded-for": "9.9.9.9, 1.2.3.4" }))).toBe("9.9.9.9");
    expect(clientIpFrom(hdr({}))).toBe("unknown");
  });
  it("hashes: stable, salted, and never contains the raw IP", async () => {
    const a = await hashIp("203.0.113.9", envOf());
    expect(a).toBe(await hashIp("203.0.113.9", envOf()));
    expect(a).not.toContain("203");
    expect(a).toHaveLength(20);
    expect(a).not.toBe(await hashIp("203.0.113.9", envOf({ RATE_LIMIT_SALT: "other" })));
    expect(a).not.toBe(await hashIp("203.0.113.10", envOf()));
  });
});

describe("rate-limit plan and limiter", () => {
  it("a guest gets per-IP hourly (10) and daily (30) caps, plus the shared hourly cap, and no per-user counters", () => {
    const plan = planLimits(ANALYSE, GUEST, envOf());
    expect(plan.map((p) => [p.windowSeconds, p.max, p.kind])).toEqual([[3600, 40, "hour"], [3600, 10, "hour"], [86400, 30, "day"]]);
    expect(plan.every((p) => p.key.includes("abc123") && !p.key.includes("u:"))).toBe(true);
  });
  it("a normal guest is never bothered: 10 valuations in an hour pass, the 11th is the first to be told to wait", () => {
    const l = limiter();
    for (let i = 1; i <= 10; i++) expect(l.call(planLimits(ANALYSE, GUEST, envOf()))).toBeNull();
    const t = l.call(planLimits(ANALYSE, GUEST, envOf()));
    expect(t?.kind).toBe("hour");
    l.advance(3600);
    expect(l.call(planLimits(ANALYSE, GUEST, envOf()))).toBeNull(); // the hour rolled over
  });
  it("the daily guest cap holds across hours", () => {
    const l = limiter();
    let sawDay = false;
    for (let h = 0; h < 5 && !sawDay; h++) {
      for (let i = 0; i < 10; i++) { const t = l.call(planLimits(ANALYSE, GUEST, envOf())); if (t?.kind === "day") sawDay = true; }
      l.advance(3600);
    }
    expect(sawDay).toBe(true);
  });
  it("a signed-in user: burst of 4 a minute, 25 a day", () => {
    const l = limiter();
    for (let i = 0; i < 4; i++) expect(l.call(planLimits(ANALYSE, USER, envOf()))).toBeNull();
    expect(l.call(planLimits(ANALYSE, USER, envOf()))?.kind).toBe("burst");
    const d = limiter();
    let trippedAt = 0;
    for (let i = 1; i <= 30; i++) { if (d.call(planLimits(ANALYSE, USER, envOf()))?.kind === "day") { trippedAt = i; break; } d.advance(61); }
    expect(trippedAt).toBeGreaterThan(0);
    expect(trippedAt).toBeLessThanOrEqual(26);
  });
  it("the known trader account gets 5x the per-user caps and no per-IP cap", () => {
    const trader = { tier: "trader" as const, userId: KNOWN_TRADER_IDS[0], ipHash: "abc123" };
    const plan = planLimits(ANALYSE, trader, envOf());
    expect(plan.map((p) => [p.kind, p.max])).toEqual([["burst", 20], ["day", 125]]);
    expect(traderMultiplier(envOf({ TRADER_MULTIPLIER: "10" }))).toBe(10);
    expect(traderMultiplier(envOf({ TRADER_MULTIPLIER: "nope" }))).toBe(5);
    const l = limiter();
    for (let i = 0; i < 20; i++) expect(l.call(plan)).toBeNull();
    expect(l.call(plan)?.kind).toBe("burst");
  });
  it("admins are exempt from every limit", () => {
    expect(planLimits(ANALYSE, { ...USER, tier: "admin" }, envOf())).toEqual([]);
  });
  it("DAILY_CAP_<FEATURE> overrides the per-user daily cap", () => {
    expect(planLimits(ANALYSE, USER, envOf(), 100).find((p) => p.kind === "day")?.max).toBe(100);
  });
  it("who is who", () => {
    expect(tierOf(null, false, envOf())).toBe("guest");
    expect(tierOf("abc", true, envOf())).toBe("admin");
    expect(tierOf(KNOWN_TRADER_IDS[0].toUpperCase(), false, envOf())).toBe("trader");
    expect(tierOf("zzz", false, envOf({ TRADER_USER_IDS: "AAA, zzz" }))).toBe("trader");
    expect(tierOf("someone", false, envOf())).toBe("user");
  });
  it("429 body: calm wording, a code, and how long to wait", () => {
    const hour = rateLimitedBody("hour", 1200);
    expect(hour).toMatchObject({ code: "rate_limited", limit: "hour", retryAfterSeconds: 1200 });
    expect(hour.error).toMatch(/going a little fast/);
    expect(hour.error).toMatch(/20 minutes/);
    expect(rateLimitedBody("burst", 30).error).toMatch(/in a minute/);
    expect(rateLimitedBody("day", 40000).error).toMatch(/tomorrow/);
    expect(JSON.stringify(rateLimitedBody("hour", 60))).not.toMatch(/error code|exception|429/i);
  });
  it("Retry-After is the time left in the window", () => {
    expect(secondsToWindowEnd(3600, 1_800_000_000_000 - (1_800_000_000_000 % 3_600_000) + 600_000)).toBe(3000);
    expect(secondsToWindowEnd(60, 0)).toBe(60);
  });
});

describe("Turnstile on / off / adaptive", () => {
  const sus = { signedIn: false, overFreeAllowance: false, suspicious: true };
  const calm = { signedIn: false, overFreeAllowance: false, suspicious: false };
  it("is off until TURNSTILE_SECRET_KEY exists, whatever else is set", () => {
    const e = envOf({ TURNSTILE_MODE: "all" });
    expect(turnstileMode(e)).toBe("off");
    expect(turnstileNeeded(e, sus)).toBe(false);
    expect(turnstileNeeded(envOf(), { ...sus, overFreeAllowance: true })).toBe(false);
  });
  it("switches on by itself once the secret is set: adaptive, so a normal guest is never asked", () => {
    const e = envOf({ TURNSTILE_SECRET_KEY: "s" });
    expect(turnstileMode(e)).toBe("adaptive");
    expect(turnstileNeeded(e, calm)).toBe(false);
    expect(turnstileNeeded(e, { ...calm, overFreeAllowance: true })).toBe(true);
    expect(turnstileNeeded(e, sus)).toBe(true);
    expect(turnstileNeeded(e, { ...sus, signedIn: true })).toBe(false);
  });
  it("guests mode asks every guest, all mode asks everyone, off is the kill switch", () => {
    expect(turnstileNeeded(envOf({ TURNSTILE_SECRET_KEY: "s", TURNSTILE_MODE: "guests" }), calm)).toBe(true);
    expect(turnstileNeeded(envOf({ TURNSTILE_SECRET_KEY: "s", TURNSTILE_MODE: "guests" }), { ...calm, signedIn: true })).toBe(false);
    expect(turnstileNeeded(envOf({ TURNSTILE_SECRET_KEY: "s", TURNSTILE_MODE: "all" }), { ...calm, signedIn: true })).toBe(true);
    expect(turnstileNeeded(envOf({ TURNSTILE_SECRET_KEY: "s", TURNSTILE_MODE: "off" }), sus)).toBe(false);
  });
  it("free allowance is 3 an hour unless overridden", () => {
    expect(turnstileFreePerHour(envOf())).toBe(3);
    expect(turnstileFreePerHour(envOf({ TURNSTILE_FREE_PER_HOUR: "6" }))).toBe(6);
  });
  it("what counts as suspicious", () => {
    const browser = { origin: "https://valu8.uk", "accept-language": "en-GB,en;q=0.9", "cf-ipcountry": "GB" };
    expect(suspiciousReasons(hdr(browser), envOf())).toEqual([]);
    expect(suspiciousReasons(hdr({ ...browser, origin: "capacitor://localhost" }), envOf())).toEqual([]);
    expect(suspiciousReasons(hdr({ ...browser, origin: "https://valu8.lovable.app" }), envOf())).toEqual([]);
    expect(suspiciousReasons(hdr({ "accept-language": "en" }), envOf())).toContain("no_origin");
    expect(suspiciousReasons(hdr({ ...browser, origin: "https://evil.example" }), envOf())).toContain("foreign_origin");
    expect(suspiciousReasons(hdr({ origin: "https://valu8.uk" }), envOf())).toContain("no_accept_language");
    expect(suspiciousReasons(hdr({ ...browser, "cf-ipcountry": "sg" }), envOf())).toEqual(["country_sg"]);
    expect(suspiciousReasons(hdr({ ...browser, "cf-ipcountry": "SG" }), envOf({ TURNSTILE_CHALLENGE_COUNTRIES: "CN" }))).toEqual([]);
    expect(challengeCountries(envOf())).toEqual(["CN", "SG", "HK"]);
  });
  it("the 403 asking for a check is machine-readable so the app can show the widget and retry", () => {
    expect(TURNSTILE_REQUIRED_BODY.code).toBe("turnstile_required");
  });
});

describe("funnel bot detection in the browser", () => {
  it("skips webdriver, headless, crawler and empty-language browsers", () => {
    expect(isAutomatedNavigator({ userAgent: "Mozilla/5.0 Chrome/120", webdriver: true, languages: ["en-GB"] })).toBe(true);
    expect(isAutomatedNavigator({ userAgent: "Mozilla/5.0 HeadlessChrome/120", languages: ["en-US"] })).toBe(true);
    expect(isAutomatedNavigator({ userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1)", languages: ["en"] })).toBe(true);
    expect(isAutomatedNavigator({ userAgent: "Mozilla/5.0 Chrome/120", languages: [] })).toBe(true);
  });
  it("counts ordinary visitors", () => {
    expect(isAutomatedNavigator({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2) Safari/604.1", webdriver: false, languages: ["en-GB"] })).toBe(false);
    expect(isAutomatedNavigator({ userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36" })).toBe(false);
    expect(isAutomatedNavigator(undefined)).toBe(false);
  });
});
