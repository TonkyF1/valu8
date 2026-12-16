import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { botUserAgentReason, planLimits, rateLimitedBody, tierOf, KNOWN_TRADER_IDS } from "./botGuard.ts";
import { turnstileNeeded } from "./guestCap.ts";

const env = (o: Record<string, string> = {}) => (k: string) => o[k];

Deno.test("botGuard: scrapers refused, browsers allowed", () => {
  assert(botUserAgentReason("python-requests/2.31.0"));
  assert(botUserAgentReason("Mozilla/5.0 HeadlessChrome/120.0"));
  assertEquals(botUserAgentReason("Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"), null);
});

Deno.test("botGuard: guest, trader and admin allowances", () => {
  const o = { feature: "analyse", perMinute: 4, perDay: 25, ipPerHour: 40, guestIpPerHour: 10, guestIpPerDay: 30 };
  assertEquals(planLimits(o, { tier: "guest", userId: null, ipHash: "x" }, env()).length, 3);
  assertEquals(planLimits(o, { tier: "admin", userId: "a", ipHash: "x" }, env()).length, 0);
  assertEquals(planLimits(o, { tier: "trader", userId: KNOWN_TRADER_IDS[0], ipHash: "x" }, env()).map((p) => p.max), [20, 125]);
  assertEquals(tierOf(KNOWN_TRADER_IDS[0], false, env()), "trader");
  assertEquals(rateLimitedBody("hour", 30).code, "rate_limited");
});

Deno.test("botGuard: Turnstile is off without a secret and adaptive with one", () => {
  const calm = { signedIn: false, overFreeAllowance: false, suspicious: false };
  assertEquals(turnstileNeeded(env(), { ...calm, suspicious: true }), false);
  assertEquals(turnstileNeeded(env({ TURNSTILE_SECRET_KEY: "s" }), calm), false);
  assertEquals(turnstileNeeded(env({ TURNSTILE_SECRET_KEY: "s" }), { ...calm, overFreeAllowance: true }), true);
});
