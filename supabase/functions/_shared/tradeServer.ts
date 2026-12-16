// Valu8 Trade — server-side plan checks (service role). The plan rules themselves live in tradePlan.ts.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { adminClient, isAdminUser, json } from "./guard.ts";
import { tradeAccess, remaining, withinLimit, type TradeAccess } from "./tradePlan.ts";

export interface TradeStatus { access: TradeAccess; used: number; remaining: number }

/** Load what decides a user's Trade access. */
export async function loadTradeState(db: SupabaseClient, userId: string) {
  const [admin, { data: account }, { data: passes }, { data: credits }] = await Promise.all([
    isAdminUser(userId),
    db.from("trade_accounts").select("subscription_status, current_period_end, trial_used, cancel_at_period_end, trial_end, stripe_customer_id, stripe_subscription_id, data_agreement_at").eq("user_id", userId).maybeSingle(),
    db.from("trade_passes").select("starts_at, ends_at, valuations_limit").eq("user_id", userId).gte("ends_at", new Date(Date.now() - 31 * 86_400_000).toISOString()),
    db.from("trade_credits").select("month, reason, applied_to, starts_at, ends_at, created_at").eq("user_id", userId),
  ]);
  return { isAdmin: admin, account: account ?? null, passes: passes ?? [], credits: credits ?? [] };
}

export async function usedSince(db: SupabaseClient, userId: string, sinceIso: string): Promise<number> {
  const { count } = await db.from("trade_usage").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", sinceIso);
  return count ?? 0;
}

export async function tradeStatus(db: SupabaseClient, userId: string): Promise<TradeStatus & { state: Awaited<ReturnType<typeof loadTradeState>> }> {
  const state = await loadTradeState(db, userId);
  const access = tradeAccess(state);
  const used = access.active ? await usedSince(db, userId, access.windowStart) : 0;
  return { access, used, remaining: remaining(access, used), state };
}

/**
 * Gate for trade mode in lookup-vehicle / analyse-vehicle. Returns a Response to send back when the caller has no
 * Trade access or has used their allowance, otherwise null. Never charges a valuation (see recordTradeUse).
 */
export async function tradeGate(userId: string | null): Promise<Response | null> {
  if (!userId) return json({ error: "Please sign in to use Valu8 Trade.", code: "trade_sign_in" }, 401);
  const db = adminClient();
  if (!db) return json({ error: "Valu8 Trade is not available just now." }, 503);
  const { access, used } = await tradeStatus(db, userId);
  if (!access.active) return json({ error: "This needs a Valu8 Trade plan or day pass.", code: "trade_required" }, 402);
  if (!withinLimit(access, used)) {
    const msg = access.plan === "day_pass"
      ? "You've used this day pass's 100 valuations. Buy another pass or switch to monthly."
      : "You've reached the fair-use limit of 1,000 valuations in 30 days. Email hello@valu8.uk if you need more.";
    return json({ error: msg, code: "trade_limit" }, 429);
  }
  return null;
}

/** Count one priced Trade valuation. Best effort: a logging failure never loses the caller their result. */
export async function recordTradeUse(userId: string, registration?: string | null): Promise<void> {
  try {
    await adminClient()?.from("trade_usage").insert({ user_id: userId, registration: registration ? String(registration).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) : null });
  } catch { /* best effort */ }
}
