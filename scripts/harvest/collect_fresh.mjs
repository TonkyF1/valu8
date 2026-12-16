#!/usr/bin/env node
// Valu8 Gumtree "fresh listings" collector (the harvest that feeds public.market_listings).
// Gumtree only. robots.txt-compliant: fetches only page 1 of /cars-vans-motorbikes/{cars|vans}/<make>[/<model>][/uk/<town>]
// with the single allowed ?seller_type= param (pagination, ?sort= and /search are disallowed, so never used).
// EVERY url (and every redirect target) is checked against the live robots.txt before it is fetched. Page 1 of these feeds is
// newest-first, so we cycle the feeds and adapt each feed's revisit interval to how many unseen advert IDs it yields: feeds that
// only show already-seen IDs back off (x1.6, up to 24h), busy feeds are revisited sooner (x0.6, down to MIN). Progress is
// checkpointed in data/listings/state/fresh_feeds.json after every fetch (committed by the workflow), so restarts never repeat work.
// A bot challenge or 403 is never solved or circumvented: the run saves, syncs what it has and exits with code 3.
// Stores asking prices + vehicle attributes only; phone numbers/emails/plates are redacted from the 160-char desc snippet;
// seller names/IDs/postcodes/coordinates are never kept, and market_listings.location is always NULL.
//
// Output: merged into data/listings/listings.csv.gz, then every listing seen in THIS run is pushed to market_listings
// (scripts/harvest/market_sync.mjs). Exit codes: 0 ok | 2 not allowed by robots / robots unreadable | 3 bot challenge or 403 |
// 4 market_listings write failed or secrets missing (data is still saved so nothing is lost).
// Env: DELAY_MS (8000), MAX_MINUTES (720; the workflow uses 20), BASE_MIN (120), MIN_MIN (45), MAX_IV_MIN (1440), TOWN_FEEDS (1),
//      CHALLENGE_MAX (3), CHALLENGE_PAUSE_MIN (20), SYNC (1; 0 = collect only), DRY (0).
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib";
import { parseGumtreePage, merge, readGz, toCsv, redactPlates } from "./collect.mjs";
import { parseRobots, robotsAllows } from "./robots.mjs";
import { buildFeeds, HOST, DEFAULT_TOWNS } from "./fresh_feeds.mjs";
import { syncMarketListings } from "./market_sync.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const DIR = path.join(ROOT, "data/listings");
const MASTER = path.join(DIR, "listings.csv.gz");
const SFILE = path.join(DIR, "state/fresh_feeds.json"), STATUS = path.join(DIR, "state/fresh_status.json");
const E = process.env, DELAY = +(E.DELAY_MS ?? 8000), MAX_MIN = +(E.MAX_MINUTES ?? 720), T0 = Date.now();
const BASE = +(E.BASE_MIN ?? 120), MINI = +(E.MIN_MIN ?? 45), MAXI = +(E.MAX_IV_MIN ?? 1440), MIN = 60000;
const CHALLENGE_MAX = +(E.CHALLENGE_MAX ?? 3), CHALLENGE_PAUSE = +(E.CHALLENGE_PAUSE_MIN ?? 20);
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
let STOP = false; for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { console.log(ts(), "signal", s, "- saving and stopping"); STOP = true; });
function ts() { return new Date().toISOString(); }
const sleep = async (ms) => { const end = Date.now() + ms; while (!STOP && Date.now() < end) await new Promise((r) => setTimeout(r, Math.min(5000, end - Date.now()))); };
const writeAtomic = (p, buf) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p + ".tmp", buf); fs.renameSync(p + ".tmp", p); };
const remainingMs = () => MAX_MIN * MIN - (Date.now() - T0);

// ---------- robots.txt ----------
let RULES = null;
async function loadRobots() {
  const r = await fetch(HOST + "/robots.txt", { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error("robots.txt http " + r.status);
  RULES = parseRobots(await r.text());
  console.log(ts(), "robots.txt loaded,", RULES.length, "rules for *");
  if (!RULES.length) throw new Error("robots.txt had no readable rules for * - refusing to crawl blind");
}
const robotsOk = (url) => robotsAllows(RULES, url);

// ---------- feeds + state ----------
const feeds = buildFeeds({ towns: (E.TOWNS ?? DEFAULT_TOWNS.join(",")).split(","), townFeeds: E.TOWN_FEEDS !== "0" });
const tierIv = (t) => (t === "B" ? { base: BASE * 6, min: MINI * 8, max: MAXI * 3 } : { base: BASE, min: MINI, max: MAXI });
let S = fs.existsSync(SFILE) ? JSON.parse(fs.readFileSync(SFILE, "utf8")) : { feeds: {}, created: ts() };
const now0 = Date.now();
for (const [i, f] of feeds.entries()) if (!S.feeds[f.key]) { const iv = tierIv(f.tier);
  // spread first visits: national feeds over ~the first cycle, town feeds over their base interval
  S.feeds[f.key] = { due: now0 + (f.tier === "A" ? (i % 97) * 1000 : Math.random() * iv.base * MIN), iv: iv.base, n: 0, newTot: 0, fails: 0, lastNew: null }; }
const saveState = () => writeAtomic(SFILE, JSON.stringify(S));
const ST = fs.existsSync(STATUS) ? JSON.parse(fs.readFileSync(STATUS, "utf8")) : {};
const day = () => new Date().toISOString().slice(0, 10);
const status = (extra = {}) => { if (ST.day !== day()) Object.assign(ST, { day: day(), fetchesToday: 0, newToday: 0, errorsToday: 0 });
  Object.assign(ST, extra, { updated: ts(), pid: process.pid, feeds: feeds.length, dueNow: feeds.filter((f) => S.feeds[f.key].due <= Date.now()).length }); writeAtomic(STATUS, JSON.stringify(ST, null, 1)); };

// ---------- master / save ----------
const scrub = (s) => redactPlates(s).replace(/(\+44\s?7\d{3}|\(?07\d{3}\)?)[\s-]?\d{3}[\s-]?\d{3}/g, "[phone]").replace(/\b0\d{2,4}[\s-]?\d{3}[\s-]?\d{3,4}\b/g, "[phone]")
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]");
let known = new Set(readGz(MASTER).map((r) => r.source + ":" + r.listing_id)); let pending = [], lastSave = Date.now(), runNew = 0;
const observed = new Set(); // listing ids seen in THIS run: these (and only these) are pushed to market_listings
console.log(ts(), "start: feeds", feeds.length, "known ids", known.size, "delay", DELAY, "ms, budget", MAX_MIN, "min");
function save(why) {
  if (!pending.length) return;
  if (E.DRY === "1") { console.log(ts(), "DRY: would merge", pending.length); pending = []; return; }
  const master = readGz(MASTER), before = master.length; const { rows, newBySource } = merge(master, pending);
  writeAtomic(MASTER, zlib.gzipSync(toCsv(rows), { level: 9 }));
  const n = newBySource.gumtree ?? 0; runNew += n; known = new Set(rows.map((r) => r.source + ":" + r.listing_id));
  console.log(ts(), "saved", JSON.stringify({ why, batch: pending.length, new: n, rowsBefore: before, total: rows.length, runNew }));
  if (n) ST.lastSavedNewAt = ts(); status({ masterRows: rows.length, lastSave: ts(), lastSaveNew: n, newToday: (ST.day === day() ? ST.newToday : 0) + n });
  pending = []; lastSave = Date.now();
}

// ---------- fetch one feed ----------
async function fetchFeed(url, hops = 0) {
  // redirects are followed by hand so a redirect target is robots-checked BEFORE it is requested
  const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en-GB,en;q=0.9" }, signal: AbortSignal.timeout(45000), redirect: "manual" });
  if (r.status >= 300 && r.status < 400) { const loc = r.headers.get("location"); const to = loc && new URL(loc, url).href;
    if (!to || hops >= 2 || !robotsOk(to)) return { kind: "gone", status: "redirect " + r.status + " -> " + (to ? new URL(to).pathname : "?") + " (not followed: robots/loop)" };
    return fetchFeed(to, hops + 1); }
  if (r.status === 403) return { kind: "blocked", status: 403 };
  if (r.status === 404 || r.status === 410) return { kind: "gone", status: r.status };
  if (r.status === 429 || r.status >= 500) return { kind: "http", status: r.status };
  if (!r.ok) return { kind: "http", status: r.status };
  const html = await r.text();
  if (/window\.rbzns|kramericaindustries/.test(html)) return { kind: "challenge" };
  return { kind: "ok", ...parseGumtreePage(html) };
}

// ---------- main loop ----------
try { await loadRobots(); } catch (e) { console.error(ts(), "ERROR", e.message); process.exit(2); }
status({ started: ts() });
let gFails = 0, challenges = 0, fetches = 0, exitCode = 0;
while (!STOP && remainingMs() > 0) {
  if (Date.now() - lastSave > 10 * MIN || pending.length >= 600) save("periodic");
  const next = feeds.reduce((a, f) => (S.feeds[f.key].due < S.feeds[a.key].due ? f : a), feeds[0]);
  const fs_ = S.feeds[next.key], wait = fs_.due - Date.now();
  if (wait > 0) {
    if (wait > remainingMs()) { console.log(ts(), "nothing due before the time budget ends - finishing"); break; }
    save("idle"); status({ idleUntil: new Date(fs_.due).toISOString() }); await sleep(Math.min(wait, 5 * MIN)); continue;
  }
  const iv = tierIv(next.tier);
  if (!robotsOk(next.url)) { console.log(ts(), "robots disallows", next.url, "- feed parked 7d"); fs_.due = Date.now() + 7 * 1440 * MIN; saveState(); continue; }
  let res; fetches++;
  try { res = await fetchFeed(next.url); } catch (e) { res = { kind: "error", msg: e.name === "TimeoutError" ? "timeout" : e.message }; }
  ST.fetchesToday = (ST.day === day() ? ST.fetchesToday || 0 : 0) + 1;
  if (res.kind === "ok") {
    gFails = 0; fs_.fails = 0; fs_.n++;
    const fresh = res.ads.filter((a) => !known.has("gumtree:" + a.listing_id) && !pending.some((p) => p.listing_id === a.listing_id));
    for (const a of res.ads) { a.desc = scrub(a.desc); observed.add(a.listing_id); }
    pending.push(...res.ads); fs_.newTot += fresh.length; if (fresh.length) fs_.lastNew = ts();
    if (!res.ads.length) fs_.iv = iv.max; else if (fresh.length >= 5) fs_.iv = Math.max(iv.min, fs_.iv * 0.6); else if (fresh.length === 0) fs_.iv = Math.min(iv.max, fs_.iv * 1.6);
    fs_.due = Date.now() + fs_.iv * MIN * (0.85 + Math.random() * 0.3);
    console.log(ts(), "f" + fetches, next.key, "->", res.ads.length, "ads,", fresh.length, "unseen (tr " + res.total + "); next in " + Math.round(fs_.iv) + "m");
  } else if (res.kind === "gone") { fs_.iv = iv.max; fs_.due = Date.now() + iv.max * MIN; console.log(ts(), "f" + fetches, next.key, "->", res.status + ", parked " + iv.max + "m"); }
  else if (res.kind === "challenge" || res.kind === "blocked") {
    ST.errorsToday = (ST.errorsToday || 0) + 1; fs_.due = Date.now() + 60 * MIN;
    if (res.kind === "blocked" || ++challenges >= CHALLENGE_MAX) { console.error(ts(), res.kind === "blocked" ? "403 blocked" : "bot challenge x" + challenges, "- saving and exiting (code 3)"); exitCode = 3; saveState(); break; }
    console.error(ts(), "bot challenge (" + challenges + ") on " + next.key + " - not solving it, pausing " + CHALLENGE_PAUSE + " min"); saveState(); status({ lastError: ts() + " challenge" }); await sleep(CHALLENGE_PAUSE * MIN); continue;
  } else { // timeout / network / 429 / 5xx: exponential backoff per feed and globally, never a hot loop
    ST.errorsToday = (ST.errorsToday || 0) + 1; fs_.fails++; gFails++;
    fs_.due = Date.now() + Math.min(24 * 60, 30 * 2 ** (fs_.fails - 1)) * MIN;
    const pause = Math.min(60 * MIN, (res.status === 429 ? 10 * MIN : 30000) * 2 ** (gFails - 1));
    console.error(ts(), "f" + fetches, next.key, "->", res.kind, (res.status ?? res.msg) + "; feed fails " + fs_.fails + ", global fails " + gFails + ", pausing " + Math.round(pause / 1000) + "s");
    saveState(); status({ lastError: ts() + " " + res.kind + " " + (res.status ?? res.msg) }); await sleep(Math.min(pause, Math.max(0, remainingMs()))); continue;
  }
  saveState(); status({ lastFetch: ts() });
  await sleep(Math.min(DELAY + Math.random() * DELAY * 0.6, Math.max(0, remainingMs())));
}
save("exit"); saveState();

// ---------- push this run's listings to market_listings (loud on failure) ----------
let synced = 0;
if (E.DRY !== "1" && E.SYNC !== "0" && observed.size) {
  try {
    const rows = readGz(MASTER).filter((r) => r.source === "gumtree" && observed.has(r.listing_id));
    synced = await syncMarketListings(rows);
    console.log(ts(), "market_listings: synced", synced, "of", observed.size, "listings seen this run");
  } catch (e) { console.error(ts(), "ERROR market_listings sync failed:", e.message, "(data is saved in the repo master; fix the cause and re-run - nothing is lost)"); exitCode = exitCode || 4; }
} else if (E.SYNC !== "0" && E.DRY !== "1") console.log(ts(), "nothing seen this run - no market_listings write");
const master = readGz(MASTER);
const summary = { date: day(), run: "fresh", fetches, seen: { gumtree: observed.size }, new: { gumtree: runNew }, synced, total: master.length,
  active: master.filter((r) => r.status === "active").length, delisted: master.filter((r) => r.status === "delisted").length, exit: exitCode };
if (E.DRY !== "1") fs.appendFileSync(path.join(DIR, "runs.jsonl"), JSON.stringify(summary) + "\n");
status({ exited: ts(), exitCode });
console.log(ts(), "DONE", JSON.stringify(summary));
process.exit(exitCode);
