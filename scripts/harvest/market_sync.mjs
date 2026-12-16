#!/usr/bin/env node
// Writes harvested listings into public.market_listings and checks that the table is still fresh.
//   node scripts/harvest/market_sync.mjs check                       fail (exit 1) if secrets are missing or the table is stale
//   node scripts/harvest/market_sync.mjs backfill --since=YYYY-MM-DD  one-off: push repo-master rows seen since a date
// Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (repo secrets), MAX_STALE_DAYS (default 3).
// Unlike the old collect.mjs upsert, a missing secret or a failed write is an ERROR (it used to print "skipped" and the
// workflow stayed green for two weeks while market_listings went stale).
import path from "node:path";
import { readGz } from "./collect.mjs";

const PRE = { gumtree: "gt", ebay: "eb" };
const SELLERS = new Set(["private", "dealer"]);
const UPDATE_COLUMNS = "id,source,source_url,make,model,variant,year,mileage,fuel,gearbox,seller,price,location,flags,last_seen";

/** CSV row -> market_listings row. Location is never stored (owner decision 2026-10-23) and the free-text desc is never uploaded. */
export function toMarketRow(r) {
  return {
    id: (PRE[r.source] ?? r.source) + r.listing_id, source: r.source, source_url: r.url || null, make: r.make, model: r.model, variant: r.trim || null,
    year: +r.year, mileage: Math.round(+r.mileage) || 0, fuel: r.fuel || null, gearbox: r.gearbox || null, seller: r.seller_type || null,
    price: Math.round(+r.price), location: null,
    flags: { status: r.status, sold_price_inferred: Math.round(+r.sold_price_inferred) || null, body: r.body || null, engine_cc: Math.round(+r.engine_cc) || null },
    listed_on: r.first_seen, last_seen: r.last_seen,
  };
}

/** Rows the table accepts (CHECK price > 0, seller private|dealer; NOT NULL make/model/year). */
export function syncable(r) {
  return r.status !== "duplicate" && !!r.make && !!r.model && +r.year > 0 && +r.price > 0 && SELLERS.has(r.seller_type) && !!r.listing_id;
}

export function creds(env = process.env) {
  const url = (env.SUPABASE_URL ?? "").replace(/\/+$/, ""), key = env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY repo secrets are not set - market_listings cannot be updated");
  return { url, key };
}

async function post(fetchFn, { url, key }, query, prefer, body) {
  const r = await fetchFn(`${url}/rest/v1/market_listings?${query}`, {
    method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", Prefer: prefer }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`market_listings write failed: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
}

/**
 * Two passes per 500-row batch so an upsert can never reset history:
 *  1. insert unseen ids with their first_seen as listed_on (ignore-duplicates: existing rows are untouched);
 *  2. refresh price / last_seen / flags on existing ids WITHOUT touching listed_on or created_at.
 * (The harvest's local master is much smaller than the table, so "new here" is often "already in the table".)
 */
export async function syncMarketListings(csvRows, { env = process.env, fetchFn = fetch, batch = 500 } = {}) {
  const c = creds(env), rows = csvRows.filter(syncable).map(toMarketRow).filter((r) => SELLERS.has(r.seller));
  for (let i = 0; i < rows.length; i += batch) {
    const part = rows.slice(i, i + batch);
    await post(fetchFn, c, "on_conflict=id", "resolution=ignore-duplicates,return=minimal", part);
    await post(fetchFn, c, `on_conflict=id&columns=${UPDATE_COLUMNS}`, "resolution=merge-duplicates,return=minimal", part.map(({ listed_on, ...rest }) => rest));
  }
  return rows.length;
}

/** Newest last_seen in the table, as YYYY-MM-DD (null when empty). Throws if the table cannot be read. */
export async function newestLastSeen({ env = process.env, fetchFn = fetch } = {}) {
  const c = creds(env);
  const r = await fetchFn(`${c.url}/rest/v1/market_listings?select=last_seen&order=last_seen.desc&limit=1`, { headers: { apikey: c.key, Authorization: "Bearer " + c.key } });
  if (!r.ok) throw new Error(`market_listings read failed: HTTP ${r.status}`);
  const j = await r.json();
  return j[0]?.last_seen ?? null;
}

export async function checkFreshness({ env = process.env, fetchFn = fetch, today = new Date().toISOString().slice(0, 10) } = {}) {
  const maxDays = +(env.MAX_STALE_DAYS ?? 3), last = await newestLastSeen({ env, fetchFn });
  if (!last) throw new Error("market_listings is empty");
  const age = Math.floor((Date.parse(today) - Date.parse(last)) / 864e5);
  if (age > maxDays) throw new Error(`market_listings is stale: newest last_seen is ${last} (${age} days old, limit ${maxDays})`);
  return { last, age };
}

async function cli() {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === "check") { const f = await checkFreshness(); console.log(`market_listings fresh: newest last_seen ${f.last} (${f.age}d old)`); return; }
  if (cmd === "backfill") {
    const since = (args.find((a) => a.startsWith("--since=")) ?? "").slice(8);
    if (!/^\d{4}-\d\d-\d\d$/.test(since)) throw new Error("usage: backfill --since=YYYY-MM-DD");
    const master = readGz(path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../data/listings/listings.csv.gz"));
    const rows = master.filter((r) => r.last_seen >= since);
    console.log(`backfill: ${rows.length} master rows with last_seen >= ${since}`);
    console.log("backfill: pushed", await syncMarketListings(rows));
    return;
  }
  throw new Error("usage: market_sync.mjs check | backfill --since=YYYY-MM-DD");
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) cli().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
