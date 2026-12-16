// Valu8 — "Sold it?" sale reports and free Premium Report credits.
// Owner actions (signed-in user id, or the guest token whose SHA-256 is on the valuation):
//   POST { action: "status",   valuationId, guestToken? }  -> { report, credit }
//   POST { action: "submit",   valuationId, guestToken?, salePrice, soldOn?, soldTo, proofType? }
//                                                          -> { status, accuracyPct, estimate, basis, upload? }
//   POST { action: "proof",    valuationId, guestToken? }  -> confirms the signed upload landed (status -> pending_review)
//   POST { action: "not_sold", valuationId, guestToken? }  -> records "not sold yet" (keeps the email re-ask going)
//   POST { action: "credits",  guestToken? }               -> { credit } the caller's unused, unexpired credit, if any
//   POST { action: "redeem",   valuationId, guestToken? }  -> { ok } uses one credit to unlock this valuation's Premium Report
// Admin (user_roles admin): "admin_queue", "admin_review" { valuationId, decision: "verify" | "reject", note? }.
// Cron (header x-cron-secret = SOLD_IT_CRON_SECRET): "sweep" deletes proofs older than 30 days and, only when
//   SOLD_IT_DVLA_CHECK=on with DVLA_VES_API_KEY set, verifies sales from the DVLA V5C issue date.
// Credits are only issued from a verified report. Pricing and Stripe are never touched.
import { adminClient, clientIp, corsHeaders, guard, isAdminUser, json } from "../_shared/guard.ts";
import { GUEST_TOKEN_RE, sha256Hex } from "../_shared/adverts.ts";
import { reportEntitlement } from "../_shared/entitlement.ts";
import { reportPricing, buildCreditEmail } from "../_shared/emailTemplates.ts";
import { sendEmail, makeUnsubToken, unsubUrl } from "../_shared/email.ts";
import { dvlaCheckEnabled, fetchLastV5cDate } from "../_shared/dvlaKeeper.ts";
import {
  accuracyPct, creditBlock, creditExpiry, dvlaShowsSale, estimateFor, initialStatus, normReg, proofDue, proofPath,
  publicStatus, saleFlags, validateSale, withinDvlaWindow, PROOF_TYPES, type SaleStatus,
} from "../_shared/soldIt.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = "sale-proofs";
const DAY = 86400_000;
type Db = any;
type Owner = { userId: string | null; guestHash: string | null };

async function ownedValuation(db: Db, id: string, userId: string | null, guestToken: unknown) {
  const { data } = await db.from("valuations").select("id, user_id, guest_token_hash, registration, created_at, make, model, year, mileage, private_value, report").eq("id", id).maybeSingle();
  if (!data) return null;
  if (userId && data.user_id === userId) return data;
  if (!data.user_id && typeof guestToken === "string" && GUEST_TOKEN_RE.test(guestToken) && data.guest_token_hash === await sha256Hex(guestToken)) return data;
  return null;
}

async function callerOwner(userId: string | null, guestToken: unknown): Promise<Owner> {
  const guestHash = typeof guestToken === "string" && GUEST_TOKEN_RE.test(guestToken) ? await sha256Hex(guestToken) : null;
  return { userId, guestHash };
}

/** Unused, unexpired credit belonging to the signed-in user or this browser's guest token. */
async function availableCredit(db: Db, o: Owner) {
  if (!o.userId && !o.guestHash) return null;
  const ors = [o.userId ? "user_id.eq." + o.userId : null, o.guestHash ? "guest_token_hash.eq." + o.guestHash : null].filter(Boolean).join(",");
  const { data } = await db.from("report_credits").select("id, expires_at").or(ors).is("redeemed_valuation_id", null)
    .gt("expires_at", new Date().toISOString()).order("expires_at", { ascending: true }).limit(1);
  return data?.[0] ?? null;
}

async function ownerEmail(db: Db, row: { user_id: string | null; guest_token_hash: string | null }): Promise<string | null> {
  if (row.user_id) {
    const { data } = await db.auth.admin.getUserById(row.user_id);
    return data?.user?.email?.toLowerCase() ?? null;
  }
  if (row.guest_token_hash) {
    const { data } = await db.from("guest_marketing_consents").select("email").eq("guest_token_hash", row.guest_token_hash)
      .order("consented_at", { ascending: false }).limit(1).maybeSingle();
    return data?.email?.toLowerCase() ?? null;
  }
  return null;
}

async function deleteProof(db: Db, valuationId: string, path: string | null) {
  if (path) await db.storage.from(BUCKET).remove([path]).catch(() => null);
  await db.from("sale_reports").update({ proof_path: null, proof_deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("valuation_id", valuationId);
}

/** Mark verified, mirror into the calibration pool and issue the credit (unique indexes stop doubles). */
async function verifyAndCredit(db: Db, rep: any, method: "proof" | "dvla", reviewer: string | null) {
  const now = new Date().toISOString();
  await db.from("sale_reports").update({ status: "verified", verify_method: method, reviewed_at: now, reviewed_by: reviewer, updated_at: now }).eq("valuation_id", rep.valuation_id);
  await db.from("sale_feedback").update({ verified: true, verify_method: method }).eq("valuation_id", rep.valuation_id);
  if (rep.status === "not_eligible") return { credited: false };
  const expiresAt = creditExpiry();
  const { error } = await db.from("report_credits").insert({
    user_id: rep.user_id, guest_token_hash: rep.user_id ? null : rep.guest_token_hash, source: "sale_report",
    source_valuation_id: rep.valuation_id, registration_norm: rep.registration_norm || null, expires_at: expiresAt,
  });
  if (error) return { credited: false };
  const to = await ownerEmail(db, rep);
  if (to) {
    const { data: sup } = await db.from("email_suppressions").select("email").eq("email", to).maybeSingle();
    if (!sup) {
      const unsubscribe = unsubUrl(await makeUnsubToken({ e: to, u: rep.user_id ?? undefined }));
      const m = buildCreditEmail({ expiresAt, unsubscribe });
      await sendEmail({ to, subject: m.subject, html: m.html, text: m.text, unsubscribe, idempotencyKey: "sold-it-credit-" + rep.valuation_id }).catch(() => null);
    }
  }
  return { credited: true };
}

async function mirrorOutcome(db: Db, valuationId: string, channel: string, price: number | null, date: string | null) {
  const row = { kind: "valuation", item_id: valuationId, source: "user", outcome_type: "seller", seller_type: channel, outcome_price: price, outcome_date: date };
  const { data: prev } = await db.from("check_outcomes").select("id").eq("kind", "valuation").eq("item_id", valuationId).eq("source", "user").maybeSingle();
  if (prev) await db.from("check_outcomes").update({ ...row, recorded_at: new Date().toISOString() }).eq("id", prev.id);
  else await db.from("check_outcomes").insert(row);
}

function statusPayload(rep: any) {
  if (!rep) return null;
  return { status: publicStatus(rep.status as SaleStatus), salePrice: rep.sale_price, soldOn: rep.sold_on, soldTo: rep.sold_to,
    estimate: rep.estimate_at_time, accuracyPct: accuracyPct(rep.sale_price, rep.estimate_at_time), proofReceived: !!rep.proof_uploaded_at,
    notEligibleReason: rep.status === "not_eligible" ? rep.not_eligible_reason : null };
}

async function handleOwner(db: Db, req: Request, body: any, userId: string | null) {
  const action = String(body?.action ?? "");
  const owner = await callerOwner(userId, body?.guestToken);

  if (action === "credits") {
    const c = await availableCredit(db, owner);
    return json({ credit: c ? { expiresAt: c.expires_at } : null });
  }

  const valuationId = String(body?.valuationId ?? "");
  if (!UUID.test(valuationId)) return json({ error: "Invalid valuation." }, 400);
  const v = await ownedValuation(db, valuationId, userId, body?.guestToken);
  if (!v) return json({ error: "Not your valuation." }, 403);

  if (action === "redeem") {
    const ent = await reportEntitlement(db, v.id);
    if (ent.paid) return json({ ok: true, already: true });
    const c = await availableCredit(db, owner);
    if (!c) return json({ ok: false, reason: "no_credit" });
    // Atomic: only succeeds while the credit is still unused.
    const { data: used } = await db.from("report_credits").update({ redeemed_valuation_id: v.id, redeemed_at: new Date().toISOString() })
      .eq("id", c.id).is("redeemed_valuation_id", null).select("id");
    return json({ ok: !!(used && used.length) });
  }

  const { data: rep } = await db.from("sale_reports").select("*").eq("valuation_id", v.id).maybeSingle();
  const { data: credit } = await db.from("report_credits").select("expires_at, redeemed_valuation_id").eq("source_valuation_id", v.id).maybeSingle();
  const creditOut = credit ? { expiresAt: credit.expires_at, redeemed: !!credit.redeemed_valuation_id } : null;

  if (action === "status") return json({ report: statusPayload(rep), credit: creditOut });

  if (action === "not_sold") {
    await mirrorOutcome(db, v.id, "not_sold", null, null);
    return json({ ok: true });
  }

  if (action === "proof") {
    if (!rep?.proof_path) return json({ error: "No upload expected." }, 400);
    const dir = rep.proof_path.split("/")[0], name = rep.proof_path.split("/")[1];
    const { data: files } = await db.storage.from(BUCKET).list(dir, { search: name });
    if (!files?.some((f: any) => f.name === name)) return json({ error: "We didn't receive the file. Please try again." }, 400);
    const now = new Date().toISOString();
    const next = rep.status === "needs_proof" || rep.status === "pending_dvla" ? "pending_review" : rep.status;
    await db.from("sale_reports").update({ proof_uploaded_at: now, status: next, updated_at: now }).eq("valuation_id", v.id);
    return json({ status: publicStatus(next) });
  }

  if (action !== "submit") return json({ error: "bad request" }, 400);
  if (rep?.status === "verified") return json({ error: "This sale is already verified." }, 409);
  const res = validateSale({ salePrice: body?.salePrice, soldOn: body?.soldOn, soldTo: body?.soldTo }, v.created_at);
  if (res.ok === false) return json({ error: res.error }, 400);
  const sale = res.value;
  const proofType = body?.proofType ? String(body.proofType) : null;
  if (proofType && !PROOF_TYPES[proofType]) return json({ error: "Upload a photo (JPG, PNG, HEIC) or a PDF." }, 400);

  const r = v.report ?? {};
  const pr = Number(r?.values?.privateSale) > 0 ? reportPricing(r) : null;
  const { estimate, basis } = estimateFor(sale.soldTo, { privateSale: pr?.privateSale ?? v.private_value, tradeIn: pr?.tradeIn ?? null });
  const flags = saleFlags(sale, estimate);

  // Abuse limits: one credit per car ever, 3 per owner per year, no consumer credit for trade-volume accounts.
  const reg = normReg(v.registration);
  const since365 = new Date(Date.now() - 365 * DAY).toISOString(), since30 = new Date(Date.now() - 30 * DAY).toISOString();
  const ownerCol = v.user_id ? "user_id" : "guest_token_hash", ownerVal = v.user_id ?? v.guest_token_hash;
  const [{ count: carCredits }, { count: ownerCredits }, { count: recentVals }] = await Promise.all([
    reg ? db.from("report_credits").select("id", { count: "exact", head: true }).eq("registration_norm", reg) : Promise.resolve({ count: 0 }),
    db.from("report_credits").select("id", { count: "exact", head: true }).eq(ownerCol, ownerVal).gte("created_at", since365),
    db.from("valuations").select("id", { count: "exact", head: true }).eq(ownerCol, ownerVal).gte("created_at", since30),
  ]);
  const block = creditBlock({ hasOwner: !!ownerVal, carAlreadyRewarded: (carCredits ?? 0) > 0, creditsLast365: ownerCredits ?? 0, valuationsLast30: recentVals ?? 0 });
  const status = initialStatus({ block, dvlaOn: dvlaCheckEnabled(), flags, proofComing: !!proofType });

  // Replacing an earlier unreviewed proof: delete the old file first.
  if (rep?.proof_path && proofType) await db.storage.from(BUCKET).remove([rep.proof_path]).catch(() => null);
  const path = proofType ? proofPath(v.id, proofType) : (rep?.proof_path ?? null);
  const now = new Date().toISOString();
  const ipHash = await sha256Hex("valu8-sold:" + clientIp(req));
  const { error: upErr } = await db.from("sale_reports").upsert({
    valuation_id: v.id, user_id: v.user_id, guest_token_hash: v.user_id ? null : v.guest_token_hash, registration_norm: reg || null,
    sale_price: sale.salePrice, sold_on: sale.soldOn, sold_to: sale.soldTo, estimate_at_time: estimate, estimate_basis: basis,
    flags, status: rep?.proof_uploaded_at && !proofType && status === "needs_proof" ? "pending_review" : status,
    not_eligible_reason: block, proof_path: path, ip_hash: ipHash, updated_at: now,
  }, { onConflict: "valuation_id" });
  if (upErr) { console.error("sale-report upsert", upErr.message); return json({ error: "Couldn't save that. Please try again." }, 500); }

  // Keep the existing pool/accuracy path: saleFeedback on the report (the DB trigger copies it to sale_feedback).
  const fb = { salePrice: sale.salePrice, soldOn: sale.soldOn, soldTo: sale.soldTo, recordedAt: now, estimateAtTime: estimate };
  await db.from("valuations").update({ report: { ...r, saleFeedback: fb } }).eq("id", v.id);
  // check_outcomes only knows private / part_ex / dealer / not_sold: a buying service counts as a dealer sale there.
  await mirrorOutcome(db, v.id, sale.soldTo === "buying_service" ? "dealer" : sale.soldTo, sale.salePrice, sale.soldOn).catch(() => null);

  let upload: { path: string; token: string } | null = null;
  if (proofType && path) {
    const { data: signed, error: sErr } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
    if (!sErr && signed?.token) upload = { path, token: signed.token };
  }
  return json({ status: publicStatus(status), accuracyPct: accuracyPct(sale.salePrice, estimate), estimate, basis, upload, notEligibleReason: block });
}

async function handleAdmin(db: Db, body: any, userId: string) {
  if (body?.action === "admin_queue") {
    const { data: rows } = await db.from("sale_reports")
      .select("valuation_id, sale_price, sold_on, sold_to, estimate_at_time, estimate_basis, flags, status, not_eligible_reason, proof_path, proof_uploaded_at, proof_deleted_at, created_at, user_id")
      .order("created_at", { ascending: false }).limit(100);
    const ids = (rows ?? []).map((r: any) => r.valuation_id);
    const { data: vals } = ids.length ? await db.from("valuations").select("id, make, model, year, mileage").in("id", ids) : { data: [] };
    const byId = new Map((vals ?? []).map((x: any) => [x.id, x]));
    const out = [];
    for (const r of rows ?? []) {
      let proofUrl: string | null = null;
      if (r.proof_path && r.proof_uploaded_at) {
        const { data: s } = await db.storage.from(BUCKET).createSignedUrl(r.proof_path, 600);
        proofUrl = s?.signedUrl ?? null;
      }
      const car: any = byId.get(r.valuation_id);
      out.push({ ...r, proof_path: undefined, proofUrl, car: car ? [car.year, car.make, car.model].filter(Boolean).join(" ") : null, mileage: car?.mileage ?? null,
        accuracyPct: accuracyPct(r.sale_price, r.estimate_at_time) });
    }
    const { data: pool } = await db.from("sale_feedback_calibration").select("verified, abs_error_pct, holdout");
    const med = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round(((s[m - 1] + s[m]) / 2) * 10) / 10; };
    const split = (ok: boolean) => { const xs = (pool ?? []).filter((p: any) => !!p.verified === ok && p.abs_error_pct !== null).map((p: any) => Number(p.abs_error_pct)); return { count: (pool ?? []).filter((p: any) => !!p.verified === ok).length, medianAbsPct: med(xs) }; };
    return json({ rows: out, accuracy: { verified: split(true), selfReported: split(false) } });
  }
  if (body?.action === "admin_review") {
    const id = String(body?.valuationId ?? "");
    if (!UUID.test(id) || !["verify", "reject"].includes(body?.decision)) return json({ error: "bad request" }, 400);
    const { data: rep } = await db.from("sale_reports").select("*").eq("valuation_id", id).maybeSingle();
    if (!rep) return json({ error: "Not found" }, 404);
    const note = body?.note ? String(body.note).slice(0, 300) : null;
    let credited = false;
    if (body.decision === "verify") credited = (await verifyAndCredit(db, rep, "proof", userId)).credited;
    else await db.from("sale_reports").update({ status: "rejected", reviewed_at: new Date().toISOString(), reviewed_by: userId, updated_at: new Date().toISOString() }).eq("valuation_id", id);
    if (note) await db.from("sale_reports").update({ review_note: note }).eq("valuation_id", id);
    await deleteProof(db, id, rep.proof_path); // proofs never outlive the review
    return json({ ok: true, credited });
  }
  return json({ error: "bad request" }, 400);
}

async function sweep(db: Db) {
  const now = Date.now();
  let deleted = 0, verified = 0;
  const { data: withProof } = await db.from("sale_reports").select("valuation_id, proof_path, proof_uploaded_at, created_at").not("proof_path", "is", null).limit(500);
  for (const r of withProof ?? []) {
    if (proofDue(r.proof_uploaded_at ?? r.created_at, now)) { await deleteProof(db, r.valuation_id, r.proof_path); deleted++; }
  }
  if (dvlaCheckEnabled()) {
    const { data: open } = await db.from("sale_reports").select("*").in("status", ["pending_dvla", "needs_proof", "pending_review", "not_eligible"])
      .is("verify_method", null).gte("created_at", new Date(now - 60 * DAY).toISOString()).limit(200);
    for (const rep of open ?? []) {
      const { data: v } = await db.from("valuations").select("registration, created_at").eq("id", rep.valuation_id).maybeSingle();
      if (!v?.registration || !withinDvlaWindow(rep.created_at, now)) continue;
      if (rep.flags?.includes("price_outlier") && !rep.proof_uploaded_at) continue; // outliers still need proof
      const v5c = await fetchLastV5cDate(normReg(v.registration));
      if (dvlaShowsSale(v5c, v.created_at)) { await verifyAndCredit(db, rep, "dvla", null); if (rep.proof_path) await deleteProof(db, rep.valuation_id, rep.proof_path); verified++; }
    }
  }
  return { deleted, verified, dvla: dvlaCheckEnabled() };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const db = adminClient();
  if (!db) return json({ error: "unavailable" }, 503);
  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }
  try {
    if (body?.action === "sweep") {
      const secret = Deno.env.get("SOLD_IT_CRON_SECRET");
      if (!secret || req.headers.get("x-cron-secret") !== secret) return json({ error: "forbidden" }, 403);
      return json(await sweep(db));
    }
    const g = await guard(req, { feature: "sale-report", perMinute: 20, perDay: 200, ipPerHour: 60 });
    if (g.response) return g.response;
    if (String(body?.action ?? "").startsWith("admin_")) {
      if (!g.userId || !(await isAdminUser(g.userId))) return json({ error: "forbidden" }, 403);
      return await handleAdmin(db, body, g.userId);
    }
    return await handleOwner(db, req, body, g.userId);
  } catch (e) {
    console.error("sale-report", (e as Error)?.message);
    return json({ error: "internal error" }, 500);
  }
});
