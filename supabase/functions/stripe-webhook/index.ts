// Valu8 — Stripe webhook (verify_jwt = false; authenticated by signature).
// Inactive until STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET are set.
// Full Report (metadata.kind=full_report) -> report_purchases (idempotent).
// Syncs billing_customers and profiles.is_premium/plan via the service role.
import { adminClient, json, premiumEnforced } from "../_shared/guard.ts";
import { stripe, verifyStripeSignature } from "../_shared/stripe.ts";
import { sendMetaPurchase } from "../_shared/metaCapi.ts";
import { recordPurchaseEvents } from "../_shared/purchaseEvents.ts";

const ACTIVE = new Set(["active", "trialing"]);

async function setPremium(userId: string, on: boolean) {
  // Sandbox: while PREMIUM_ENFORCED is off, never downgrade anyone.
  if (!on && !premiumEnforced()) return;
  await adminClient()!.from("profiles").update({ is_premium: on, plan: on ? "premium" : "free" }).eq("user_id", userId);
}

/** One-off £2.99 Full Report (Embedded Checkout). Idempotent on stripe_session_id. */
async function grantReport(obj: any, livemode: boolean) {
  const valuationId = obj.metadata?.valuation_id || obj.client_reference_id;
  if (!valuationId || obj.payment_status !== "paid") return;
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
  if (error) throw error;
  // Every delivery: the confirmed-purchase events check for themselves first, so a retry adds nothing and a
  // delivery whose logging failed is finished by the next one. Only the first delivery (the one that inserted
  // the purchase row) sends the consented Meta Purchase.
  await logPurchased(obj, livemode, !!inserted?.length);
}

/** Server-confirmed purchase events + consented Meta Purchase. Best effort: never fails the webhook. */
async function logPurchased(obj: any, livemode: boolean, firstDelivery: boolean) {
  await recordPurchaseEvents(adminClient()!, obj, livemode);
  if (firstDelivery && obj.metadata?.meta_consent === "1" && livemode) {
    await sendMetaPurchase({
      eventId: String(obj.id),
      value: (Number(obj.amount_total) || 0) / 100,
      currency: String(obj.currency || "gbp"),
      email: obj.customer_details?.email ?? null,
      sourceUrl: `https://valu8.uk/valuation/${obj.metadata?.valuation_id ?? ""}`,
    });
  }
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
  try {
    const db = adminClient()!;
    switch (event.type) {
      case "checkout.session.async_payment_succeeded":
        if (obj.metadata?.kind === "full_report") await grantReport(obj, !!event.livemode);
        break;
      case "checkout.session.completed": {
        if (obj.metadata?.kind === "full_report") { await grantReport(obj, !!event.livemode); break; }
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
    return json({ received: true });
  } catch (e) {
    // Message only: the raw error object can carry a Stripe id or a customer email.
    console.error("stripe-webhook", String((e as Error)?.message ?? "error").replace(/\b[a-z]{2,6}_(?:(?:live|test)_)?[A-Za-z0-9]{10,}\b/g, "[id]").replace(/\S+@\S+/g, "[email]").slice(0, 200));
    return json({ error: "handler error" }, 500);
  }
});
