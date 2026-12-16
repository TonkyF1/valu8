// Valu8 Trade — data-swap review for admins: list deals with short-lived proof links, verify or reject, grant the
// free months the data swap earns (10+ verified deals sent in a UK calendar month, max 6), grant a manual month,
// and delete proof files 30 days after review. Admin role checked from the caller's JWT.
// "purge" can also run from a daily schedule with header x-cron-secret = TRADE_CRON_SECRET.
import { adminClient, corsHeaders, guard, isAdminUser, json } from "../_shared/guard.ts";
import { stripe, stripeConfigured } from "../_shared/stripe.ts";
import { stripeLogText } from "../_shared/checkoutReuse.ts";
import { tradeAccess, swapCreditsDue, creditWindow, extendedTrialEnd, proofDeleteDue, PROOF_RETENTION_DAYS } from "../_shared/tradePlan.ts";
import { loadTradeState } from "../_shared/tradeServer.ts";

const BUCKET = "trade-proofs";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Delete proof files reviewed 30+ days ago. Returns how many were deleted. */
async function purgeProofs(): Promise<number> {
  const db = adminClient()!;
  const cutoff = new Date(Date.now() - PROOF_RETENTION_DAYS * 86_400_000).toISOString();
  const { data } = await db.from("trade_deals").select("id, proof_path, reviewed_at").not("proof_path", "is", null).is("proof_deleted_at", null).lte("reviewed_at", cutoff).limit(500);
  const due = (data ?? []).filter((d: any) => proofDeleteDue(d.reviewed_at));
  if (!due.length) return 0;
  const paths = [...new Set(due.map((d: any) => String(d.proof_path)))];
  const { error } = await db.storage.from(BUCKET).remove(paths);
  if (error) { console.error("trade-admin purge", error.message); return 0; }
  await db.from("trade_deals").update({ proof_path: null, proof_deleted_at: new Date().toISOString() }).in("id", due.map((d: any) => d.id));
  return due.length;
}

/** Give one free month: push a live subscription's next bill a month later, otherwise a month of access. */
async function applyCredit(userId: string, month: string, reason: "data_swap" | "admin"): Promise<"subscription" | "access" | "exists"> {
  const db = adminClient()!;
  const state = await loadTradeState(db, userId);
  const a = state.account as any;
  const subLive = a?.stripe_subscription_id && ["active", "trialing"].includes(String(a.subscription_status)) && !a.cancel_at_period_end;
  // Claim the month first (unique per user and month), so a double click never gives two.
  let appliedTo: "subscription" | "access" = subLive && stripeConfigured() ? "subscription" : "access";
  const access = tradeAccess({ ...state, isAdmin: false });
  const win = appliedTo === "access" ? creditWindow(access.active ? access.endsAt : null) : { starts_at: null, ends_at: null };
  const { data: ins, error } = await db.from("trade_credits").upsert({ user_id: userId, month, reason, applied_to: appliedTo, ...win }, { onConflict: "user_id,month", ignoreDuplicates: true }).select("id");
  if (error) throw error;
  if (!ins?.length) return "exists";
  if (appliedTo === "subscription") {
    try {
      const sub = await stripe("subscriptions/" + a.stripe_subscription_id, undefined, "GET");
      const end = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
      await stripe("subscriptions/" + a.stripe_subscription_id, { trial_end: String(extendedTrialEnd(Number(end), sub.trial_end)), proration_behavior: "none" });
    } catch (e) {
      // Stripe refused: fall back to a month of access so the credit is never lost.
      console.error("trade-admin credit", stripeLogText(e));
      appliedTo = "access";
      await db.from("trade_credits").update({ applied_to: "access", ...creditWindow(access.active ? access.endsAt : null) }).eq("id", ins[0].id);
    }
  }
  return appliedTo;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }
  const action = String(body?.action ?? "");
  const db = adminClient();
  if (!db) return json({ error: "unavailable" }, 503);

  const cron = Deno.env.get("TRADE_CRON_SECRET");
  if (action === "purge" && cron && req.headers.get("x-cron-secret") === cron) return json({ deleted: await purgeProofs() });

  const g = await guard(req, { feature: "trade-admin", requireUser: true, perMinute: 60 });
  if (g.response) return g.response;
  if (!(await isAdminUser(g.userId!))) return json({ error: "Forbidden" }, 403);

  try {
    if (action === "purge") return json({ deleted: await purgeProofs() });

    if (action === "list") {
      const deleted = await purgeProofs();
      const status = ["pending", "verified", "rejected"].includes(body?.status) ? body.status : "pending";
      const { data: deals } = await db.from("trade_deals").select("*").eq("status", status).order("submitted_at", { ascending: status === "pending" }).limit(200);
      const rows = deals ?? [];
      const users = [...new Set(rows.map((d: any) => d.user_id as string))];
      const emails: Record<string, string> = {};
      await Promise.all(users.map(async (u) => { const { data } = await db.auth.admin.getUserById(u); emails[u] = data?.user?.email ?? ""; }));
      const paths = rows.map((d: any) => d.proof_path).filter(Boolean) as string[];
      const links: Record<string, string> = {};
      if (paths.length) {
        const { data: signed } = await db.storage.from(BUCKET).createSignedUrls(paths, 600);
        for (const s of signed ?? []) if (s.path && s.signedUrl) links[s.path] = s.signedUrl;
      }
      return json({ deleted, deals: rows.map((d: any) => ({ ...d, email: emails[d.user_id] ?? "", proof_url: d.proof_path ? links[d.proof_path] ?? null : null })) });
    }

    if (action === "review") {
      const ids: string[] = Array.isArray(body?.ids) ? body.ids.filter((x: unknown) => typeof x === "string" && UUID.test(x)).slice(0, 200) : [];
      const status = body?.status === "verified" ? "verified" : body?.status === "rejected" ? "rejected" : null;
      if (!ids.length || !status) return json({ error: "Choose deals and a decision." }, 400);
      const note = typeof body?.note === "string" ? body.note.slice(0, 300) : null;
      const { data: changed, error } = await db.from("trade_deals").update({ status, review_note: note, reviewed_at: new Date().toISOString(), reviewed_by: g.userId }).in("id", ids).select("user_id");
      if (error) throw error;
      const granted: { userId: string; month: string; appliedTo: string }[] = [];
      for (const userId of new Set((changed ?? []).map((r: any) => r.user_id as string))) {
        const [{ data: deals }, { data: credits }] = await Promise.all([
          db.from("trade_deals").select("submitted_at, status").eq("user_id", userId),
          db.from("trade_credits").select("month, reason").eq("user_id", userId),
        ]);
        for (const month of swapCreditsDue(deals ?? [], credits ?? [])) {
          const appliedTo = await applyCredit(userId, month, "data_swap");
          if (appliedTo !== "exists") granted.push({ userId, month, appliedTo });
        }
      }
      return json({ updated: changed?.length ?? 0, granted });
    }

    if (action === "grant") {
      const userId = String(body?.userId ?? "");
      if (!UUID.test(userId)) return json({ error: "Invalid user." }, 400);
      const appliedTo = await applyCredit(userId, "admin-" + new Date().toISOString().slice(0, 19), "admin");
      return json({ appliedTo });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    console.error("trade-admin", action, stripeLogText(e));
    return json({ error: "Something went wrong." }, 500);
  }
});
