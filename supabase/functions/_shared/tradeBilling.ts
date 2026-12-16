// Valu8 Trade — Stripe webhook handling for the Trade subscription (£29/month) and day pass (£6.99).
// Called by stripe-webhook BEFORE the Premium/Full Report branches, so a Trade payment never sets is_premium or
// touches billing_customers. Idempotent: day passes are unique per checkout session; the subscription row mirrors
// Stripe's latest state.
import { adminClient } from "./guard.ts";
import { stripe } from "./stripe.ts";
import { dayPassPaid, dayPassWindow, tradeKindOf, type TradeStripeKind } from "./tradePlan.ts";

export function tradePrices() {
  return { monthly: Deno.env.get("STRIPE_PRICE_TRADE_MONTHLY") ?? null, dayPass: Deno.env.get("STRIPE_PRICE_TRADE_DAYPASS") ?? null };
}

export function tradeKind(obj: any): TradeStripeKind {
  return tradeKindOf(obj, tradePrices());
}

const iso = (s?: number | null) => (s ? new Date(s * 1000).toISOString() : null);

function subRow(sub: any) {
  const end = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  return {
    stripe_subscription_id: sub.id,
    subscription_status: sub.status,
    price_id: sub.items?.data?.[0]?.price?.id ?? null,
    current_period_end: iso(end),
    trial_end: iso(sub.trial_end),
    cancel_at_period_end: !!sub.cancel_at_period_end,
    updated_at: new Date().toISOString(),
  };
}

/** checkout.session.completed / async_payment_succeeded for a Trade session. */
export async function handleTradeCheckout(obj: any, kind: TradeStripeKind, livemode: boolean): Promise<void> {
  const db = adminClient()!;
  const userId = obj.metadata?.user_id || obj.client_reference_id;
  if (!userId) return;
  if (kind === "trade_daypass") {
    if (!dayPassPaid(obj)) return; // async methods still pending: wait for async_payment_succeeded
    const w = dayPassWindow(new Date((obj.created ? Math.max(obj.created * 1000, Date.now() - 3_600_000) : Date.now())));
    const { error } = await db.from("trade_passes").upsert({
      user_id: userId, stripe_session_id: obj.id, ...w,
      amount_total: obj.amount_total ?? null, currency: obj.currency ?? null, livemode,
    }, { onConflict: "stripe_session_id", ignoreDuplicates: true });
    if (error) throw error;
    return;
  }
  if (kind === "trade_monthly" && obj.mode === "subscription" && obj.subscription) {
    const sub = await stripe("subscriptions/" + (typeof obj.subscription === "string" ? obj.subscription : obj.subscription.id), undefined, "GET");
    const { error } = await db.from("trade_accounts").upsert({
      user_id: userId, stripe_customer_id: typeof obj.customer === "string" ? obj.customer : obj.customer?.id ?? null,
      ...subRow(sub), trial_used: true,
    }, { onConflict: "user_id" });
    if (error) throw error;
  }
}

/** customer.subscription.created / updated / deleted for the Trade subscription. */
export async function handleTradeSubscription(sub: any, deleted: boolean): Promise<void> {
  const db = adminClient()!;
  const row = { ...subRow(sub), ...(deleted ? { subscription_status: "canceled" } : {}) };
  const { data: bySub } = await db.from("trade_accounts").select("user_id").eq("stripe_subscription_id", sub.id).maybeSingle();
  let userId = (bySub?.user_id as string) ?? null;
  if (!userId) {
    const { data: byCust } = await db.from("trade_accounts").select("user_id").eq("stripe_customer_id", sub.customer).maybeSingle();
    userId = (byCust?.user_id as string) ?? sub.metadata?.user_id ?? null;
  }
  if (!userId) return;
  const { error } = await db.from("trade_accounts").upsert({ user_id: userId, stripe_customer_id: sub.customer ?? null, ...row, trial_used: true }, { onConflict: "user_id" });
  if (error) throw error;
}
