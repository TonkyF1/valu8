// Valu8 — Stripe webhook (verify_jwt = false; authenticated by signature).
// Inactive until STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET are set.
// Full Report (metadata.kind=full_report) -> report_purchases (idempotent).
// Syncs billing_customers and profiles.is_premium/plan via the service role.
// Valu8 Trade (metadata.kind trade_monthly / trade_daypass, or the STRIPE_PRICE_TRADE_* prices) is handled first by
// _shared/tradeBilling.ts and never reaches the Premium branches.
import { adminClient, json, premiumEnforced } from "../_shared/guard.ts";
import { stripe, verifyStripeSignature } from "../_shared/stripe.ts";
import { sendMetaPurchase } from "../_shared/metaCapi.ts";
import { recordPurchaseEvents, wantsRetry, type PurchaseLogResult } from "../_shared/purchaseEvents.ts";
import { handleTradeCheckout, handleTradeSubscription, tradeKind } from "../_shared/tradeBilling.ts";

const ACTIVE = new Set(["active", "trialing"]);

async function setPremium(userId: string, on: boolean) {
  // Sandbox: while PREMIUM_ENFORCED is off, never downgrade anyone.
  if (!on && !premiumEnforced()) return;
  await adminClient()!.from("profiles").update({ is_premium: on, plan: on ? "premium" : "free" }).eq("user_id", userId);
}

/**
 * One-off £2.99 Full Report (Embedded Checkout). Idempotent on stripe_session_id (unique in the database), so two
 * deliveries at once still make one purchase. Returns the purchase-event result, or null when nothing was paid.
 */
async function grantReport(obj: any, livemode: boolean): Promise<PurchaseLogResult | null> {
  const valuationId = obj.metadata?.valuation_id || obj.client_reference_id;
  // Only a checkout session Stripe reports as paid. "unpaid" (async method still pending) and
  // "no_payment_required" never unlock or count.
  if (!valuationId || obj.object !== "checkout.session" || obj.mode !== "payment" || obj.payment_status !== "paid") return null;
  const { data: inserted, error } = await adminClient()!.from("report_purchases").upsert({
    valuation_id: valuationId,
    registration: obj.metadata?.reg ?? null,
    stripe_session_id: obj.id,
    stripe_payment_intent_id: typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent?.id ?? null,
    price_id: obj.metadata?.price_id ?? null,
    amount_total: obj.amount_total ?? null,
    currency: obj.currency ?? null,
    customer_email: obj.customer_details?.email ?? null,
    status: "paid",
    livemode,
  }, { onConflict: "stripe_session_id", ignoreDuplicates: true }).select("id");
  // The unlock failed to save: answer 500 so Stripe delivers again.
  if (error) throw error;
  // From here the report is unlocked. Every delivery runs the logging: the events are unique per payment, so a
  // retry adds nothing and finishes a delivery whose logging failed. Only the first delivery (the one that
  // inserted the purchase row) sends the consented Meta Purchase.
  return await logPurchased(obj, livemode, !!inserted?.length);
}

/** Server-confirmed purchase events + consented Meta Purchase. Best effort: never fails the webhook. */
async function logPurchased(obj: any, livemode: boolean, firstDelivery: boolean): Promise<PurchaseLogResult> {
  let res: PurchaseLogResult = { funnel: "failed", site: "failed" };
  try { res = await recordPurchaseEvents(adminClient()!, obj, livemode); } catch { /* keep "failed": never fail the webhook */ }
  if (firstDelivery && obj.metadata?.meta_consent === "1" && livemode) try {
    await sendMetaPurchase({
      eventId: String(obj.id),
      value: (Number(obj.amount_total) || 0) / 100,
      currency: String(obj.currency || "gbp"),
      email: obj.customer_details?.email ?? null,
      sourceUrl: `https://valu8.uk/valuation/${obj.metadata?.valuation_id ?? ""}`,
    });
  } catch { /* advertising only: never fails the webhook */ }
  return res;
}

async function userForCustomer(customer: string): Promise<string | null> {
  const { data } = await adminClient()!.from("billing_customers").select("user_id").eq("stripe_customer_id", customer).maybeSingle();
  return (data?.user_id as string) ?? null;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!secret || !Deno.env.get("STRIPE_SECRET_KEY")) return json({ error: "billing inactive" }, 503);
  const payload = await req.text();
  if (!(await verifyStripeSignature(payload, req.headers.get("stripe-signature"), secret))) return json({ error: "bad signature" }, 400);
  const event = JSON.parse(payload);
  const obj = event?.data?.object ?? {};
  let logged: PurchaseLogResult | null = null;
  try {
    const db = adminClient()!;
    const trade = /^(checkout\.session|customer\.subscription)\./.test(String(event.type)) ? tradeKind(obj) : null;
    if (trade) {
      if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") await handleTradeCheckout(obj, trade, !!event.livemode);
      else if (String(event.type).startsWith("customer.subscription.")) await handleTradeSubscription(obj, event.type === "customer.subscription.deleted");
      return json({ received: true });
    }
    switch (event.type) {
      case "checkout.session.async_payment_succeeded":
        if (obj.metadata?.kind === "full_report") logged = await grantReport(obj, !!event.livemode);
        break;
      case "checkout.session.completed": {
        if (obj.metadata?.kind === "full_report") { logged = await grantReport(obj, !!event.livemode); break; }
        const userId = obj.client_reference_id || obj.metadata?.user_id;
        if (!userId) break;
        let status = obj.mode === "payment" ? "active" : "incomplete";
        let periodEnd: string | null = null, priceId: string | null = null;
        if (obj.subscription) {
          const sub = await stripe(`subscriptions/${obj.subscription}`, undefined, "GET");
          status = sub.status; priceId = sub.items?.data?.[0]?.price?.id ?? null;
          const end = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
          periodEnd = end ? new Date(end * 1000).toISOString() : null;
        }
        await db.from("billing_customers").upsert({ user_id: userId, stripe_customer_id: obj.customer, stripe_subscription_id: obj.subscription ?? null, status, price_id: priceId, current_period_end: periodEnd });
        await setPremium(userId, ACTIVE.has(status));
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const userId = await userForCustomer(obj.customer);
        if (!userId) break;
        const status = event.type.endsWith("deleted") ? "canceled" : obj.status;
        const end = obj.current_period_end ?? obj.items?.data?.[0]?.current_period_end;
        await db.from("billing_customers").update({ stripe_subscription_id: obj.id, status, price_id: obj.items?.data?.[0]?.price?.id ?? null, current_period_end: end ? new Date(end * 1000).toISOString() : null }).eq("user_id", userId);
        await setPremium(userId, ACTIVE.has(status));
        break;
      }
    }
    // The report is already unlocked. If a purchase event could not be written, ask Stripe to deliver again
    // (first day only); the retry writes just what is missing.
    if (wantsRetry(logged, event?.created)) return json({ error: "purchase logging incomplete, retry" }, 503);
    return json({ received: true });
  } catch (e) {
    // Message only: the raw error object can carry a Stripe id or a customer email.
    console.error("stripe-webhook", String((e as Error)?.message ?? "error").replace(/\b[a-z]{2,6}_(?:(?:live|test)_)?[A-Za-z0-9]{10,}\b/g, "[id]").replace(/\S+@\S+/g, "[email]").slice(0, 200));
    return json({ error: "handler error" }, 500);
  }
});
