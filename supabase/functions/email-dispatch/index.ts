// Valu8 — scheduled email sender (Resend).
//  mode "report"    (DB trigger on insert/update): one "report ready" email per completed valuation / advert check of a signed-in user.
//  mode "followups" (daily): only to opted-in accounts or consenting guests (or a signed-in owner who ticked the
//                   "Email me in 3 weeks to ask what it sold for" box on that valuation).
//                   Advert checks: "did you buy it?" 7 days after, re-asked every 14 days, max 3 sends.
//                   Valuations: "Sold it?" (free Premium credit offer) 21 days after, one re-ask at day 45, max 2 sends.
//                   One-tap answers (no price) go through signed links → /email-answer page → email-answer function.
// Every email carries a signed one-click unsubscribe link; suppressed addresses are never emailed.
// Safe to call repeatedly: email_log (template,item_id) and email_followups make sends idempotent.
import { corsHeaders, json, adminClient, checkLimit } from "../_shared/guard.ts";
import { sendEmail, makeUnsubToken, unsubUrl } from "../_shared/email.ts";
import { buildReportEmail, buildFollowupEmail } from "../_shared/emailTemplates.ts";
import { reportEntitlement } from "../_shared/entitlement.ts";
import { buildReviewAskEmail } from "../_shared/emailTemplates.ts";
import { parseReviewAskMode, reviewAskDecision, reviewAskWindow, REVIEW_ASK_RUN_CAP, REVIEW_ASK_TEMPLATE } from "../_shared/reviewAsk.ts";

const DAY = 86400_000;
const MAX_ASKS = 3;
const REASK_DAYS = 14;
// "Sold it?" timing: cars take about 33 days to sell, so ask at day 21 and once more at day 45.
const SOLD_IT_FIRST_DAYS = 21;
const SOLD_IT_REASK_DAYS = 24;
const SOLD_IT_MAX_ASKS = 2;
const admin = adminClient()!;

const emailCache = new Map<string, string | null>();
async function userEmail(uid: string): Promise<string | null> {
  if (emailCache.has(uid)) return emailCache.get(uid)!;
  const { data } = await admin.auth.admin.getUserById(uid);
  const e = data?.user?.email?.toLowerCase() ?? null;
  emailCache.set(uid, e);
  return e;
}
async function suppressed(email: string): Promise<boolean> {
  const { data } = await admin.from("email_suppressions").select("email").eq("email", email).maybeSingle();
  return !!data;
}
async function sendReport(kind: "valuation" | "advert", item: any, to: string, uid: string): Promise<boolean> {
  const template = `report-${kind}`;
  const { error: claim } = await admin.from("email_log").insert({ template, item_id: item.id, recipient: to });
  if (claim) return false; // already sent (or being sent)
  const token = await makeUnsubToken({ e: to, u: uid });
  const unsubscribe = unsubUrl(token);
  // Part-ex and dealer figures are £2.99-only: same check as report-entitlement (paid purchase or redeemed referral).
  const entitled = kind === "valuation" && (await reportEntitlement(admin, String(item.id))).paid;
  const m = buildReportEmail(kind, item, unsubscribe, entitled);
  const r = await sendEmail({ to, subject: m.subject, html: m.html, text: m.text, unsubscribe, idempotencyKey: `${template}-${item.id}` });
  if (!r.ok) { await admin.from("email_log").delete().eq("template", template).eq("item_id", item.id); return false; }
  if (r.id) await admin.from("email_log").update({ provider_id: r.id }).eq("template", template).eq("item_id", item.id);
  return true;
}

async function runReports(windowHours: number, only?: { kind: "valuation" | "advert"; id: string }) {
  const since = new Date(Date.now() - windowHours * 3600_000).toISOString();
  let sent = 0;
  for (const kind of ["valuation", "advert"] as const) {
    if (only && only.kind !== kind) continue;
    let q = kind === "valuation"
      ? admin.from("valuations").select("id, user_id, make, model, year, mileage, registration, private_value, report, photo_urls, mot_expiry").gt("private_value", 0)
      : admin.from("advert_checks").select("id, user_id, make, model, year, mileage, asking_price, estimate_private, estimate_dealer_low, estimate_dealer_high").gt("estimate_private", 0);
    q = q.not("user_id", "is", null).gte("created_at", since);
    if (only) q = q.eq("id", only.id);
    const { data: rows } = await q.limit(100);
    for (const it of (rows ?? []) as any[]) {
      const { data: done } = await admin.from("email_log").select("item_id").eq("template", `report-${kind}`).eq("item_id", it.id).maybeSingle();
      if (done) continue;
      const to = await userEmail(it.user_id);
      if (!to || await suppressed(to)) continue;
      if (await sendReport(kind, it, to, it.user_id)) sent++;
    }
  }
  return sent;
}

async function answered(kind: "advert" | "valuation", item: any): Promise<boolean> {
  const { data } = await admin.from("check_outcomes").select("outcome_type, seller_type").eq("kind", kind).eq("item_id", item.id).eq("source", "user");
  // "Still looking" and "Not sold yet" keep the re-ask going; anything else is a final answer.
  const open = (o: any) => o.outcome_type === "still_looking" || (o.outcome_type === "seller" && o.seller_type === "not_sold");
  if ((data ?? []).some((o: any) => !open(o))) return true;
  if (kind === "valuation" && (item.report?.saleFeedback || item.report?.followupDeclined)) return true;
  return false;
}

async function runFollowups() {
  const now = Date.now();
  const dueFor = (kind: "advert" | "valuation") => new Date(now - (kind === "valuation" ? SOLD_IT_FIRST_DAYS : 7) * DAY).toISOString();
  const oldest = new Date(now - 90 * DAY).toISOString();
  let sent = 0;
  const optIn = new Map<string, boolean>();
  const optedIn = async (uid: string) => {
    if (!optIn.has(uid)) {
      const { data } = await admin.from("profiles").select("marketing_opt_in").eq("user_id", uid).maybeSingle();
      optIn.set(uid, !!data?.marketing_opt_in);
    }
    return optIn.get(uid)!;
  };
  const guestEmail = new Map<string, string | null>();
  const consentFor = async (hash: string) => {
    if (!guestEmail.has(hash)) {
      const { data } = await admin.from("guest_marketing_consents").select("email").eq("guest_token_hash", hash).eq("marketing_opt_in", true)
        .order("consented_at", { ascending: false }).limit(1).maybeSingle();
      guestEmail.set(hash, data?.email ?? null);
    }
    return guestEmail.get(hash)!;
  };
  // "Does this sound right?" card: ticking "Email me later to ask what it sold for" opts in that one valuation.
  const feedbackOptIn = async (valuationId: string) => {
    const { data } = await admin.from("valuation_feedback").select("followup_opt_in").eq("valuation_id", valuationId).maybeSingle();
    return !!data?.followup_opt_in;
  };
  const mailedThisRun = new Set<string>();

  for (const kind of ["advert", "valuation"] as const) {
    const q = kind === "advert"
      ? admin.from("advert_checks").select("id, user_id, guest_token_hash, make, model, year, mileage, asking_price, created_at")
      : admin.from("valuations").select("id, user_id, guest_token_hash, make, model, year, mileage, registration, private_value, report, created_at").gt("private_value", 0);
    const { data: rows } = await q.lte("created_at", dueFor(kind)).gte("created_at", oldest).order("created_at", { ascending: false }).limit(300);
    for (const it of (rows ?? []) as any[]) {
      let to: string | null = null;
      if (it.user_id) { if (await optedIn(it.user_id) || (kind === "valuation" && await feedbackOptIn(it.id))) to = await userEmail(it.user_id); }
      else if (it.guest_token_hash) to = await consentFor(it.guest_token_hash);
      if (!to || mailedThisRun.has(to) || await suppressed(to)) continue;
      const { data: f } = await admin.from("email_followups").select("sent_count, next_at").eq("kind", kind).eq("item_id", it.id).maybeSingle();
      if (f && (f.sent_count >= (kind === "valuation" ? SOLD_IT_MAX_ASKS : MAX_ASKS) || (f.next_at && new Date(f.next_at).getTime() > now))) continue;
      if (await answered(kind, it)) continue;
      const count = (f?.sent_count ?? 0) + 1;
      const token = await makeUnsubToken({ e: to, u: it.user_id ?? undefined });
      const unsubscribe = unsubUrl(token);
      const m = await buildFollowupEmail(kind, it, unsubscribe, count);
      const r = await sendEmail({ to, subject: m.subject, html: m.html, text: m.text, unsubscribe, idempotencyKey: `followup-${kind}-${it.id}-${count}` });
      if (!r.ok) continue;
      mailedThisRun.add(to);
      sent++;
      await admin.from("email_followups").upsert({
        kind, item_id: it.id, user_id: it.user_id ?? null, recipient: to, sent_count: count,
        last_sent_at: new Date().toISOString(), next_at: new Date(now + (kind === "valuation" ? SOLD_IT_REASK_DAYS : REASK_DAYS) * DAY).toISOString(),
      }, { onConflict: "kind,item_id" });
    }
  }
  return sent;
}

// "Was your Valu8 report useful?": ONE email per customer, about 3 days after a paid report. Behind the REVIEW_ASK_EMAILS
// secret (off | dry_run | on), OFF unless it is exactly "on" or "dry_run". Off does no queries and sends nothing.
async function runReviewAsks(): Promise<{ mode: string; due: number; sent: number; skipped: Record<string, number> }> {
  const mode = parseReviewAskMode(Deno.env.get("REVIEW_ASK_EMAILS"));
  const skipped: Record<string, number> = {};
  if (mode === "off") return { mode, due: 0, sent: 0, skipped };
  const win = reviewAskWindow(Date.now());
  const { data: purchases } = await admin.from("report_purchases").select("valuation_id, customer_email, created_at")
    .eq("status", "paid").eq("livemode", true).gte("created_at", win.from).lte("created_at", win.to).order("created_at", { ascending: true }).limit(200);
  const mailedThisRun = new Set<string>();
  let due = 0, sent = 0;
  for (const pu of (purchases ?? []) as any[]) {
    if (sent >= REVIEW_ASK_RUN_CAP) break;
    const { data: v } = await admin.from("valuations").select("id, user_id, make, model, year, mileage, registration").eq("id", pu.valuation_id).maybeSingle();
    if (!v) continue;
    const to = v.user_id ? await userEmail(v.user_id) : (typeof pu.customer_email === "string" ? pu.customer_email.trim().toLowerCase() || null : null);
    const { data: rated } = await admin.from("report_ratings").select("id").eq("valuation_id", v.id).maybeSingle();
    const { data: optOut } = to ? await admin.from("review_ask_optouts").select("email").eq("email", to).maybeSingle() : { data: null };
    const { data: asked } = to ? await admin.from("email_log").select("item_id").eq("template", REVIEW_ASK_TEMPLATE).eq("recipient", to).limit(1) : { data: null };
    const d = reviewAskDecision({
      to, rated: !!rated, suppressed: to ? await suppressed(to) : false, optedOut: !!optOut,
      alreadyAsked: !!asked?.length, mailedThisRun: !!to && mailedThisRun.has(to),
    });
    if (d.send === false) { skipped[d.reason] = (skipped[d.reason] ?? 0) + 1; continue; }
    due++;
    if (mode === "dry_run") { mailedThisRun.add(to!); continue; }
    const { error: claim } = await admin.from("email_log").insert({ template: REVIEW_ASK_TEMPLATE, item_id: v.id, recipient: to });
    if (claim) { skipped.already_asked = (skipped.already_asked ?? 0) + 1; continue; }
    const unsubscribe = unsubUrl(await makeUnsubToken({ e: to!, u: v.user_id ?? undefined }));
    const optOutUrl = unsubUrl(await makeUnsubToken({ e: to!, u: v.user_id ?? undefined, s: "reviews" }));
    const m = buildReviewAskEmail(v, { unsubscribe, optOut: optOutUrl });
    const r = await sendEmail({ to: to!, subject: m.subject, html: m.html, text: m.text, unsubscribe, idempotencyKey: REVIEW_ASK_TEMPLATE + "-" + v.id });
    if (!r.ok) { await admin.from("email_log").delete().eq("template", REVIEW_ASK_TEMPLATE).eq("item_id", v.id); continue; }
    if (r.id) await admin.from("email_log").update({ provider_id: r.id }).eq("template", REVIEW_ASK_TEMPLATE).eq("item_id", v.id);
    mailedThisRun.add(to!);
    sent++;
  }
  return { mode, due, sent, skipped };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const b = await req.json().catch(() => ({}));
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (b?.mode === "report") {
      // Fired by a database trigger when a report row is saved. Only recent rows qualify, and email_log makes it once-only.
      if (!["valuation", "advert"].includes(b?.kind) || !UUID.test(String(b?.id))) return json({ error: "bad request" }, 400);
      return json({ mode: "report", sent: await runReports(1, { kind: b.kind, id: b.id }) });
    }
    if (b?.mode !== "followups") return json({ error: "bad request" }, 400);
    if (!(await checkLimit("email-dispatch:followups", 3600, 2))) return json({ skipped: "rate_limited" });
    // Daily: backstop for any report email a trigger missed in the last day, then follow-ups.
    const reports = await runReports(26);
    const sent = await runFollowups();
    // Review-ask emails: off unless REVIEW_ASK_EMAILS is "on" or "dry_run". A failure here never affects the follow-ups.
    const reviewAsks = await runReviewAsks().catch((e) => { console.error("review-ask", e); return { mode: "error" }; });
    return json({ mode: "followups", reports, sent, reviewAsks });
  } catch (e) {
    console.error("email-dispatch", e);
    return json({ error: "internal error" }, 500);
  }
});
