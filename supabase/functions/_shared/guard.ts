// Valu8 — shared request guard for edge functions.
//
// Provides, behind env flags so nothing changes until you opt in:
//  - Caller resolution from the Supabase JWT (never trust body.userId).
//  - Rate limiting + daily caps (Postgres-backed, see migration
//    20261023000000_launch_readiness.sql). Always on; limits are generous.
//  - Premium enforcement: only when PREMIUM_ENFORCED === "true".
//  - Cloudflare Turnstile verification: only when TURNSTILE_SECRET_KEY is set (see guestCap.ts for the modes;
//    the default asks a guest for a check only after a small free allowance or when the request looks off).
//  - Bot protection (botGuard.ts): obvious scraper user-agents are refused on these API calls, rate-limit keys use a
//    hashed IP, guests get per-IP hourly and daily caps, the known trader account a bigger allowance, admins none.
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { turnstileFreePerHour, turnstileMode, turnstileNeeded } from "./guestCap.ts";
import {
  BOT_BLOCKED_BODY, TURNSTILE_REQUIRED_BODY, botFilterMode, botUserAgentReason, clientIpFrom, hasBypass, hashIp,
  planLimits, rateLimitedBody, secondsToWindowEnd, suspiciousReasons, tierOf, type LimitKind,
} from "./botGuard.ts";
import { corsHeaders as baseCors } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

/** Supabase default CORS headers plus the optional Turnstile token header. */
export const corsHeaders: Record<string, string> = {
  ...baseCors,
  "Access-Control-Allow-Headers": `${baseCors["Access-Control-Allow-Headers"]}, x-turnstile-token`,
};

export const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

export function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...jsonHeaders, ...extra } });
}

let _admin: SupabaseClient | null = null;
export function adminClient(): SupabaseClient | null {
  if (_admin) return _admin;
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  _admin = createClient(url, key, { auth: { persistSession: false } });
  return _admin;
}

/** Raw client IP (Cloudflare's header first, then x-real-ip, then x-forwarded-for). Don't store it: use ipKey(). */
export function clientIp(req: Request): string {
  return clientIpFrom(req.headers);
}

const envGet = (k: string) => Deno.env.get(k);

/** Salted hash of the client IP, for rate-limit keys (no raw IPs in the rate_limits table). */
export function ipKey(req: Request): Promise<string> {
  return hashIp(clientIp(req), envGet);
}

export async function resolveUser(req: Request): Promise<string | null> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const admin = adminClient();
  if (!token || !admin) return null;
  try {
    const { data } = await admin.auth.getUser(token);
    return data?.user?.id ?? null;
  } catch {
    return null;
  }
}

export interface LimitSpec {
  /** Bucket name, e.g. "analyse". */
  name: string;
  windowSeconds: number;
  max: number;
}

/** Returns true when the call is allowed. Fails OPEN if the DB is unreachable. */
export async function checkLimit(key: string, windowSeconds: number, max: number): Promise<boolean> {
  const admin = adminClient();
  if (!admin) return true;
  try {
    const { data, error } = await admin.rpc("check_rate_limit", {
      p_key: key, p_window_seconds: windowSeconds, p_max: max,
    });
    if (error) { console.warn("rate limit rpc error", error.message); return true; }
    return data !== false;
  } catch (e) {
    console.warn("rate limit check failed", e);
    return true;
  }
}

export function envInt(name: string, fallback: number): number {
  const n = Number(Deno.env.get(name));
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function premiumEnforced(): boolean {
  return (Deno.env.get("PREMIUM_ENFORCED") ?? "").toLowerCase() === "true";
}

export async function isPremiumUser(userId: string): Promise<boolean> {
  const admin = adminClient();
  if (!admin) return false;
  const [{ data: prof }, { data: role }] = await Promise.all([
    admin.from("profiles").select("is_premium").eq("user_id", userId).maybeSingle(),
    admin.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle(),
  ]);
  return !!prof?.is_premium || !!role;
}

const adminCache = new Map<string, { v: boolean; t: number }>();
export async function isAdminUser(userId: string): Promise<boolean> {
  const hit = adminCache.get(userId);
  if (hit && Date.now() - hit.t < 5 * 60_000) return hit.v;
  const admin = adminClient();
  if (!admin) return false;
  const { data } = await admin.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  const v = !!data;
  adminCache.set(userId, { v, t: Date.now() });
  return v;
}

export type TurnstileResult = "ok" | "missing" | "failed" | "unavailable";

/** Check the caller's Turnstile token with Cloudflare. "unavailable" = Cloudflare could not be reached (not the caller's fault). */
export async function turnstileCheck(req: Request): Promise<TurnstileResult> {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) return "ok"; // inactive until a key is configured
  const token = req.headers.get("x-turnstile-token") ?? "";
  if (!token) return "missing";
  try {
    const form = new FormData();
    form.append("secret", secret);
    form.append("response", token);
    form.append("remoteip", clientIp(req));
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const j = await r.json();
    return j?.success ? "ok" : "failed";
  } catch (e) {
    console.warn("turnstile verify failed", e);
    return "unavailable";
  }
}

export async function verifyTurnstile(req: Request): Promise<boolean> {
  return (await turnstileCheck(req)) === "ok";
}

export interface GuardOptions {
  feature: string;
  requireUser?: boolean;
  /** Only enforced when PREMIUM_ENFORCED=true. */
  requirePremium?: boolean;
  /** Only enforced when TURNSTILE_SECRET_KEY is set. Default mode asks a guest for a check only past a small free allowance or when the request looks off (guestCap.ts). */
  turnstile?: boolean;
  /** Free guest calls per IP per hour before a check is asked for (default TURNSTILE_FREE_PER_HOUR, 3). */
  turnstileFree?: number;
  perMinute?: number;
  perDay?: number;
  /** Per-IP limit per hour (applies to anonymous and signed-in callers; the trader account and admins are exempt). */
  ipPerHour?: number;
  /** Signed-out callers only: per-IP caps per hour and per day for this endpoint. */
  guestIpPerHour?: number;
  guestIpPerDay?: number;
  /** Skip the scraper user-agent filter (only for endpoints that real non-browser clients call). */
  allowBots?: boolean;
}

/** Our own server-to-server calls carry the service-role key; they skip the bot filter and the limits. */
function isServiceCall(req: Request): boolean {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  return !!key && !!token && token === key;
}

function limited(kind: LimitKind, windowSeconds: number): Response {
  const retry = secondsToWindowEnd(windowSeconds);
  return json(rateLimitedBody(kind, retry), 429, { "Retry-After": String(retry) });
}

/**
 * Run all checks. Returns { userId } on success or { response } to return early.
 * Order: who is calling -> scraper user-agent filter -> rate limits -> Turnstile -> premium.
 * Daily caps can be overridden per feature with env DAILY_CAP_<FEATURE> (e.g. DAILY_CAP_ANALYSE=30).
 */
export async function guard(req: Request, o: GuardOptions): Promise<{ userId: string | null; response?: Response }> {
  const userId = await resolveUser(req);
  if (o.requireUser && !userId) return { userId, response: json({ error: "Please sign in to continue." }, 401) };

  // Internal calls and our own tooling (service-role key, or the optional BOT_BYPASS_TOKEN header) skip bot checks and limits.
  if (isServiceCall(req) || hasBypass(req.headers, envGet)) {
    if (o.requirePremium && premiumEnforced() && userId && !(await isPremiumUser(userId))) {
      return { userId, response: json({ error: "This feature needs a Valu8 Premium plan.", code: "premium_required" }, 402) };
    }
    return { userId };
  }

  const tier = tierOf(userId, userId ? await isAdminUser(userId) : false, envGet);
  const f = o.feature.toLowerCase();

  // Admins: exempt from limits, the bot filter and Turnstile.
  if (tier === "admin") return { userId };

  // Obvious scrapers (curl, python-requests, headless browsers...) on the API calls only: pages are never filtered.
  // The known trader account is exempt (it is signed in and accountable).
  if (!o.allowBots && tier !== "trader") {
    const mode = botFilterMode(envGet);
    const why = mode === "off" ? null : botUserAgentReason(req.headers.get("user-agent"));
    if (why) {
      console.warn("bot filter", mode, f, why, req.headers.get("cf-ipcountry") ?? "");
      if (mode === "block") return { userId, response: json(BOT_BLOCKED_BODY, 403) };
    }
  }

  const ipH = await ipKey(req);
  const dayEnv = Number(Deno.env.get(`DAILY_CAP_${f.toUpperCase().replace(/-/g, "_")}`));
  const checks = planLimits(o, { tier, userId, ipHash: ipH }, envGet, Number.isFinite(dayEnv) && dayEnv > 0 ? dayEnv : undefined);
  const results = await Promise.all(checks.map((c) => checkLimit(c.key, c.windowSeconds, c.max)));
  const tripped = checks.find((_, i) => !results[i]);
  if (tripped) return { userId, response: limited(tripped.kind, tripped.windowSeconds) };

  // Turnstile: only once TURNSTILE_SECRET_KEY is set. TURNSTILE_MODE = adaptive (default) | guests | all | off.
  if (o.turnstile && turnstileMode(envGet) !== "off") {
    let over = false;
    let suspicious = false;
    if (!userId && turnstileMode(envGet) === "adaptive") {
      suspicious = suspiciousReasons(req.headers, envGet).length > 0;
      over = !(await checkLimit(`${f}:free:${ipH}:h`, 3600, o.turnstileFree ?? turnstileFreePerHour(envGet)));
    }
    if (turnstileNeeded(envGet, { signedIn: !!userId, overFreeAllowance: over, suspicious })) {
      const v = await turnstileCheck(req);
      if (v === "missing") return { userId, response: json(TURNSTILE_REQUIRED_BODY, 403) };
      if (v === "failed") return { userId, response: json({ error: "Human verification failed. Please refresh and try again.", code: "turnstile_failed" }, 403) };
      // "unavailable" (Cloudflare unreachable): let a normal request through rather than shut everyone out.
    }
  }

  if (o.requirePremium && premiumEnforced()) {
    if (!userId || !(await isPremiumUser(userId))) {
      return { userId, response: json({ error: "This feature needs a Valu8 Premium plan.", code: "premium_required" }, 402) };
    }
  }
  return { userId };
}
