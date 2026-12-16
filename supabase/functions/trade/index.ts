// Valu8 Trade — plan status, checkout (£29/month subscription with first month free, £6.99 day pass), billing
// portal and the data-swap agreement. Prices come ONLY from env (STRIPE_PRICE_TRADE_MONTHLY,
// STRIPE_PRICE_TRADE_DAYPASS); without them checkout answers 503 billing_inactive and the site shows early access.
// Access is granted only by stripe-webhook (or trade-admin credits), never by a return URL.
import { adminClient, corsHeaders, guard, json } from "../_shared/guard.ts";
import { siteUrl, stripe, stripeConfigured } from "../_shared/stripe.ts";
import { stripeLogText } from "../_shared/checkoutReuse.ts";
import { tradeStatus } from "../_shared/tradeServer.ts";
import { tradePrices } from "../_shared/tradeBilling.ts";
import { joinTrialDays, suggestMonthly, swapProgress } from "../_shared/tradePlan.ts";

async function customerFor(userId: string): Promise<string> {
  const db = adminClient()!;
  const [{ data: ta }, { data: bc }] = await Promise.all([
    db.from("trade_accounts").select("stripe_customer_id").eq("user_id", userId).maybeSingle(),
    db.from("billing_customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle(),
  ]);
  let customer = (ta?.stripe_customer_id as string) || (bc?.stripe_customer_id as string) || "";
  if (!customer) {
    const { data: u } = await db.auth.admin.getUserById(userId);
    const c = await stripe("customers", { email: u?.user?.email ?? undefined, "metadata[user_id]": userId });
    customer = c.id;
  }
  if (!ta?.stripe_customer_id) await db.from("trade_accounts").upsert({ user_id: userId, stripe_customer_id: customer }, { onConflict: "user_id" });
  return customer;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }
  const action = String(body?.action ?? "");
  const prices = tradePrices();

  // Public: is checkout open? Booleans only, never the price ids.
  if (action === "config") {
    const on = stripeConfigured();
    return json({ checkout: { monthly: on && !!prices.monthly, dayPass: on && !!prices.dayPass } });
  }

  const g = await guard(req, { feature: "trade", requireUser: true, perMinute: 30, perDay: 2000 });
  if (g.response) return g.response;
  const userId = g.userId!;
  const db = adminClient();
  if (!db) return json({ error: "Valu8 Trade is not available just now." }, 503);

  try {
    if (action === "status") {
      const { access, used, remaining, state } = await tradeStatus(db, userId);
      const { data: deals } = await db.from("trade_deals").select("submitted_at, status").eq("user_id", userId).gte("submitted_at", new Date(Date.now() - 400 * 86_400_000).toISOString());
      const a = state.account as any;
      return json({
        access, used, remaining,
        account: a ? { status: a.subscription_status ?? null, periodEnd: a.current_period_end ?? null, trialEnd: a.trial_end ?? null, cancelAtPeriodEnd: !!a.cancel_at_period_end, trialUsed: !!a.trial_used, dataAgreement: !!a.data_agreement_at, hasBilling: !!a.stripe_customer_id } : null,
        joinTrialDays: joinTrialDays(a),
        suggestMonthly: access.plan === "day_pass" && suggestMonthly(state.passes),
        swap: swapProgress(deals ?? [], state.credits as any[]),
        credits: (state.credits as any[]).map((c) => ({ month: c.month, reason: c.reason, appliedTo: c.applied_to, endsAt: c.ends_at })),
        checkout: { monthly: stripeConfigured() && !!prices.monthly, dayPass: stripeConfigured() && !!prices.dayPass },
      });
    }

    if (action === "agree") {
      await db.from("trade_accounts").upsert({ user_id: userId, data_agreement_at: new Date().toISOString() }, { onConflict: "user_id" });
      return json({ ok: true });
    }

    if (action === "checkout") {
      const plan = body?.plan === "day_pass" ? "day_pass" : body?.plan === "monthly" ? "monthly" : null;
      if (!plan) return json({ error: "Choose a plan." }, 400);
      const price = plan === "monthly" ? prices.monthly : prices.dayPass;
      if (!stripeConfigured() || !price) return json({ error: "Trade checkout isn't open yet.", code: "billing_inactive" }, 503);
      const { access, state } = await tradeStatus(db, userId);
      if (plan === "monthly" && access.plan === "monthly") return json({ already: true });
      const customer = await customerFor(userId);
      const base = siteUrl(req).replace(/\/$/, "");
      const common: Record<string, string | undefined> = {
        customer, client_reference_id: userId,
        "line_items[0][price]": price, "line_items[0][quantity]": "1",
        "metadata[user_id]": userId, "metadata[price_id]": price,
        success_url: base + "/trade/app?billing=success",
        cancel_url: base + "/trade?billing=cancelled",
      };
      const params: Record<string, string | undefined> = plan === "monthly"
        ? {
          ...common, mode: "subscription",
          "metadata[kind]": "trade_monthly",
          "subscription_data[metadata][kind]": "trade_monthly",
          "subscription_data[metadata][user_id]": userId,
          // First month free on joining, once per account.
          "subscription_data[trial_period_days]": joinTrialDays(state.account as any) ? String(joinTrialDays(state.account as any)) : undefined,
        }
        : {
          ...common, mode: "payment",
          "metadata[kind]": "trade_daypass",
          "payment_intent_data[metadata][kind]": "trade_daypass",
          "payment_intent_data[metadata][user_id]": userId,
        };
      // Card rail only, as for the Premium Report (Apple Pay and Google Pay included). Same fallbacks as
      // create-checkout-session: Stripe now rejects payment_method_types on new Checkout Sessions on this
      // account, so try allowed_payment_method_types first, then the old list, then automatic methods.
      const attempts: Array<[string, Record<string, string>]> = [
        ["allowed_card", { "allowed_payment_method_types[0]": "card" }],
        ["types_card", { "payment_method_types[0]": "card" }],
        ["auto", {}],
      ];
      let lastErr: unknown = null;
      for (const [pm, extra] of attempts) {
        try {
          const session = await stripe("checkout/sessions", { ...params, ...extra });
          return json({ url: session.url });
        } catch (e) {
          lastErr = e;
          console.error("trade checkout attempt", plan, pm, stripeLogText(e));
        }
      }
      throw lastErr;
    }

    if (action === "portal") {
      if (!stripeConfigured()) return json({ error: "Billing isn't open yet.", code: "billing_inactive" }, 503);
      const { data } = await db.from("trade_accounts").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
      if (!data?.stripe_customer_id) return json({ error: "No Trade billing account found." }, 404);
      const s = await stripe("billing_portal/sessions", { customer: data.stripe_customer_id, return_url: siteUrl(req).replace(/\/$/, "") + "/trade/app" });
      return json({ url: s.url });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    console.error("trade", action, stripeLogText(e));
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
