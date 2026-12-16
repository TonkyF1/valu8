// Valu8 - harvest ingest (called by the scheduled GitHub Actions harvest; no Supabase service key ever leaves Supabase).
//   POST { action: "upsert", rows: [...] }   (max 500 rows) -> { received, accepted, rejected }
//   POST { action: "freshness", count?: true }                -> { newest_last_seen, total (only when count is true) }
//   POST { action: "export", after?: id, limit?: <=1000 }      -> { rows, next }  READ-ONLY page of adverts (id order) for the weekly
//        engine rebuild (scripts/owncomps/rebuild.sh): pricing fields + body/engine_cc + first-seen date. No URL, location or text.
// Auth: header x-harvest-token must match the harvest token (constant-time compare against the HARVEST_INGEST_TOKEN secret and/or the
// stored SHA-256), else 401. POST only.
// Writes (service role, inside the function) follow market_sync.mjs exactly, in two passes so history is never reset:
//   1. insert unseen ids with their listed_on (ignore-duplicates: existing rows are untouched);
//   2. refresh price / last_seen / flags / etc. on existing ids WITHOUT touching listed_on or created_at.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";
import { MAX_BODY_BYTES, cleanBatch, tokenOk } from "./validate.ts";

// SHA-256 of the harvest token (the token itself is only in the GitHub secret HARVEST_INGEST_TOKEN). To rotate: new token -> new hash here.
// A HARVEST_INGEST_TOKEN function secret, if one is ever set, is accepted as well.
const TOKEN_SHA256 = "5010f02dcf99efd23516101f394e9067d0f0bfed7e203b951213240f8d9a86d9";

const H = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: H });

Deno.serve(async (req) => {
  if (req.method !== "POST") return out({ error: "POST only" }, 405);
  if (!(await tokenOk(req.headers.get("x-harvest-token"), Deno.env.get("HARVEST_INGEST_TOKEN"), TOKEN_SHA256))) return out({ error: "unauthorized" }, 401);
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return out({ error: "server not configured" }, 500);
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BODY_BYTES) return out({ error: "body too large" }, 413);
  let body: any;
  try { const text = await req.text(); if (text.length > MAX_BODY_BYTES) return out({ error: "body too large" }, 413); body = JSON.parse(text); } catch { return out({ error: "invalid JSON" }, 400); }
  const db = createClient(url, key, { auth: { persistSession: false } });

  if (body?.action === "freshness") {
    const { data, error } = await db.from("market_listings").select("last_seen").order("last_seen", { ascending: false }).limit(1);
    if (error) { console.error("harvest-ingest freshness read failed", error.code, error.message); return out({ error: "read failed" }, 500); }
    let total: number | null = null;
    if (body.count === true) { const c = await db.from("market_listings").select("id", { count: "exact", head: true }); total = c.count ?? null; }
    return out({ newest_last_seen: data?.[0]?.last_seen ?? null, total });
  }

  if (body?.action === "export") {
    const limit = Math.max(1, Math.min(1000, Number(body.limit) || 1000));
    const after = typeof body.after === "string" ? body.after.slice(0, 60) : "";
    let q = db.from("market_listings").select("id,source,make,model,variant,year,mileage,fuel,gearbox,seller,price,flags,created_at,last_seen").order("id", { ascending: true }).limit(limit);
    if (after) q = q.gt("id", after);
    const { data, error } = await q;
    if (error) { console.error("harvest-ingest export read failed", error.code, error.message); return out({ error: "read failed" }, 500); }
    const rows = (data ?? []).map((r: any) => ({ id: r.id, source: r.source, make: r.make, model: r.model, variant: r.variant, year: r.year, mileage: r.mileage,
      fuel: r.fuel, gearbox: r.gearbox, seller: r.seller, price: r.price, body: r.flags?.body ?? null, cc: r.flags?.engine_cc ?? null,
      created: String(r.created_at ?? "").slice(0, 10), last_seen: r.last_seen }));
    return out({ rows, next: rows.length === limit ? rows[rows.length - 1].id : null });
  }

  if (body?.action === "upsert") {
    let batch;
    try { batch = cleanBatch(body.rows); } catch (e) { return out({ error: (e as Error).message }, 400); }
    if (batch.rows.length) {
      const a = await db.from("market_listings").upsert(batch.rows, { onConflict: "id", ignoreDuplicates: true });
      if (a.error) { console.error("harvest-ingest insert failed", a.error.code, a.error.message); return out({ error: "write failed" }, 500); }
      const b = await db.from("market_listings").upsert(batch.rows.map(({ listed_on: _l, ...rest }) => rest), { onConflict: "id" });
      if (b.error) { console.error("harvest-ingest refresh failed", b.error.code, b.error.message); return out({ error: "write failed" }, 500); }
    }
    return out({ received: Array.isArray(body.rows) ? body.rows.length : 0, accepted: batch.rows.length, rejected: batch.rejected });
  }
  return out({ error: "unknown action" }, 400);
});
