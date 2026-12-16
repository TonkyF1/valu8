// Guest valuation caps: per device token first, with a looser per-IP ceiling as a backstop.
//
// Before (audit, 21 Nov 2026): the 3-a-day free cap was applied to the IP AND the device token at the same
// number, so everyone behind one IP (mobile carrier NAT, an office, a household, a café) shared 3 valuations.
// Now the device token carries the real cap (GUEST_DAILY_CAP, default 3) and the IP only gets a ceiling
// high enough for shared connections (GUEST_IP_DAILY_CAP, default 15) that still stops one person clearing
// localStorage over and over. When Turnstile checks every guest (TURNSTILE_MODE=guests or all), minting fresh tokens costs a human check, so the IP ceiling relaxes further (GUEST_IP_DAILY_CAP_TS,
// default 60). GUEST_CAP_MODE=ip restores the old behaviour without a code change.
//
// Pure (env is passed in) so it's unit-tested from the frontend test runner.

export type Env = (name: string) => string | undefined;

const int = (env: Env, name: string, fallback: number) => {
  const n = Number.parseInt(env(name) ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export type TurnstileMode = "off" | "adaptive" | "guests" | "all";

/**
 * Whether Turnstile is enforced for this caller.
 *  - No TURNSTILE_SECRET_KEY: never (inactive until keys exist).
 *  - TURNSTILE_MODE=off: never (kill switch, e.g. if Cloudflare has an outage).
 *  - TURNSTILE_MODE=all: everyone.
 *  - TURNSTILE_MODE=guests: every signed-out caller must present a token.
 *  - default "adaptive": a signed-out caller is only asked for a token once they pass a small free allowance
 *    (TURNSTILE_FREE_PER_HOUR, default 3 per IP per hour) or the request looks suspicious (see botGuard.ts). Ordinary
 *    visitors never see a challenge; with the widget in "interaction-only" mode most never see it at all.
 *    Signed-in users are already capped per account.
 */
export function turnstileMode(env: Env): TurnstileMode {
  if (!env("TURNSTILE_SECRET_KEY")) return "off";
  const m = (env("TURNSTILE_MODE") ?? "").trim().toLowerCase();
  return m === "off" || m === "all" || m === "guests" ? m : "adaptive";
}
/** Always-on enforcement (modes "all" and "guests"). In "adaptive" mode see turnstileNeeded(). */
export function turnstileRequired(env: Env, signedIn: boolean): boolean {
  const m = turnstileMode(env);
  return m === "all" || (m === "guests" && !signedIn);
}
/** Free guest requests per IP per hour before adaptive mode asks for a human check. */
export function turnstileFreePerHour(env: Env): number {
  return int(env, "TURNSTILE_FREE_PER_HOUR", 3);
}
/**
 * Adaptive decision for a signed-out caller: ask for a token when they are past the free allowance or look suspicious.
 * (The allowance counter is read by the guard; this keeps the rule in one tested place.)
 */
export function turnstileNeeded(env: Env, o: { signedIn: boolean; overFreeAllowance: boolean; suspicious: boolean }): boolean {
  const m = turnstileMode(env);
  if (m === "off") return false;
  if (m === "all") return true;
  if (o.signedIn) return false;
  if (m === "guests") return true;
  return o.overFreeAllowance || o.suspicious;
}

export interface GuestCaps {
  /** Free valuations per device token per day. */
  token: number;
  /** Free valuations per IP per day (shared-connection ceiling). */
  ip: number;
  /** Paid (Premium intent) valuations per token / per IP per day once the free cap is used. */
  premiumToken: number;
  premiumIp: number;
  mode: "token" | "ip";
}

export function guestCaps(env: Env): GuestCaps {
  const token = int(env, "GUEST_DAILY_CAP", 3);
  const premiumToken = int(env, "GUEST_PREMIUM_CAP", 8);
  const legacy = (env("GUEST_CAP_MODE") ?? "").trim().toLowerCase() === "ip";
  if (legacy) return { token, ip: token, premiumToken, premiumIp: premiumToken * 2, mode: "ip" };
  const tsMode = turnstileMode(env);
  // Only blanket verification (every guest proves they are human) justifies a looser IP ceiling.
  const ts = tsMode === "guests" || tsMode === "all";
  const ip = Math.max(token, ts ? int(env, "GUEST_IP_DAILY_CAP_TS", 60) : int(env, "GUEST_IP_DAILY_CAP", 15));
  return { token, ip, premiumToken, premiumIp: Math.max(premiumToken * 2, ip), mode: "token" };
}

export type GuestDecision = "free" | "premium" | "blocked";

/** Combine the limit-counter results into one decision. */
export function guestDecision(r: { okToken: boolean; okIp: boolean; premiumIntent: boolean; okPremiumToken?: boolean; okPremiumIp?: boolean }): GuestDecision {
  if (r.okToken && r.okIp) return "free";
  if (!r.premiumIntent) return "blocked";
  return r.okPremiumToken !== false && r.okPremiumIp !== false ? "premium" : "blocked";
}
