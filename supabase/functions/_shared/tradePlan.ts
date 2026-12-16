// Valu8 Trade — plan rules, limits, the data-swap credit rule and CSV helpers.
// Pure: no Deno or browser APIs, so edge functions, the site and the site's tests all import this one file.
// Server-side checks (analyse-vehicle / lookup-vehicle trade mode, trade, trade-admin, stripe-webhook) are the
// real gate; the site only uses these to explain the plan.

export const TRADE_MONTHLY_PENCE = 2900;   // founding price, £29/month
export const TRADE_DAYPASS_PENCE = 699;    // £6.99, 24 hours
export const DAY_PASS_HOURS = 24;
export const DAY_PASS_VALUATIONS = 100;
/** Fair use on the monthly plan (and on free credit months): valuations per rolling 30 days. */
export const MONTHLY_FAIR_USE = 1000;
export const FAIR_USE_WINDOW_DAYS = 30;
/** Multi-reg batches. */
export const MAX_BATCH = 50;
/** Saved watchlist size. */
export const MAX_WATCHLIST = 300;
/** Data swap: verified deals needed in a calendar month for one free month, and the most free months anyone can earn. */
export const DEALS_PER_CREDIT = 10;
export const MAX_SWAP_CREDITS = 6;
/** Proof files are deleted this many days after review. */
export const PROOF_RETENTION_DAYS = 30;
/** Grace after a missed renewal (Stripe retries the card) before monthly access stops. */
export const PAST_DUE_GRACE_DAYS = 3;
/** Nudge to monthly once someone buys this many day passes in 30 days. */
export const NUDGE_PASSES = 4;

const DAY = 86_400_000;
const SUB_ACTIVE = new Set(["active", "trialing", "past_due"]);

export type TradePlanKind = "admin" | "monthly" | "credit" | "day_pass";

export interface TradeAccountRow { subscription_status?: string | null; current_period_end?: string | null }
export interface TradePassRow { starts_at: string; ends_at: string; valuations_limit?: number | null }
export interface TradeCreditRow { starts_at?: string | null; ends_at?: string | null }
export interface TradeState { isAdmin?: boolean; account?: TradeAccountRow | null; passes?: TradePassRow[]; credits?: TradeCreditRow[] }

export type TradeAccess =
  | { active: false; plan: null }
  | { active: true; plan: TradePlanKind; limit: number; windowStart: string; endsAt: string | null };

const ms = (s?: string | null) => (s ? Date.parse(s) : NaN);

/** Which Trade access someone has right now, and the usage window and limit that go with it. Best plan wins. */
export function tradeAccess(s: TradeState, now = new Date()): TradeAccess {
  const t = now.getTime();
  const rolling = new Date(t - FAIR_USE_WINDOW_DAYS * DAY).toISOString();
  if (s.isAdmin) return { active: true, plan: "admin", limit: Number.MAX_SAFE_INTEGER, windowStart: rolling, endsAt: null };
  const a = s.account;
  if (a && SUB_ACTIVE.has(String(a.subscription_status ?? ""))) {
    const end = ms(a.current_period_end);
    const grace = a.subscription_status === "past_due" ? PAST_DUE_GRACE_DAYS * DAY : DAY;
    if (Number.isFinite(end) && end + grace > t) return { active: true, plan: "monthly", limit: MONTHLY_FAIR_USE, windowStart: rolling, endsAt: new Date(end).toISOString() };
  }
  const credit = (s.credits ?? []).filter((c) => ms(c.starts_at) <= t && ms(c.ends_at) > t).sort((x, y) => ms(y.ends_at) - ms(x.ends_at))[0];
  if (credit) return { active: true, plan: "credit", limit: MONTHLY_FAIR_USE, windowStart: rolling, endsAt: String(credit.ends_at) };
  // Every live day pass counts: limits add up and usage is counted from the earliest one, so a second pass
  // bought mid-auction gives another 100 straight away.
  const live = (s.passes ?? []).filter((p) => ms(p.starts_at) <= t && ms(p.ends_at) > t);
  if (live.length) {
    const start = Math.min(...live.map((p) => ms(p.starts_at)));
    const end = Math.max(...live.map((p) => ms(p.ends_at)));
    const limit = live.reduce((n, p) => n + (Number(p.valuations_limit) > 0 ? Number(p.valuations_limit) : DAY_PASS_VALUATIONS), 0);
    return { active: true, plan: "day_pass", limit, windowStart: new Date(start).toISOString(), endsAt: new Date(end).toISOString() };
  }
  return { active: false, plan: null };
}

/** May one more valuation run? */
export function withinLimit(access: TradeAccess, used: number): boolean {
  return access.active && used < access.limit;
}

export function remaining(access: TradeAccess, used: number): number {
  return access.active ? Math.max(0, access.limit - used) : 0;
}

/** A day pass bought now: 24 hours, 100 valuations. */
export function dayPassWindow(paidAt: Date): { starts_at: string; ends_at: string; valuations_limit: number } {
  return { starts_at: paidAt.toISOString(), ends_at: new Date(paidAt.getTime() + DAY_PASS_HOURS * 3_600_000).toISOString(), valuations_limit: DAY_PASS_VALUATIONS };
}

/** Day-pass buyers who'd save with the monthly plan. */
export function suggestMonthly(passes: { starts_at: string }[], now = new Date()): boolean {
  const since = now.getTime() - FAIR_USE_WINDOW_DAYS * DAY;
  return passes.filter((p) => ms(p.starts_at) >= since).length >= NUDGE_PASSES;
}

/** First month free on joining: a 30-day trial, once per account. */
export function joinTrialDays(account: { trial_used?: boolean | null } | null | undefined): number {
  return account?.trial_used ? 0 : 30;
}

// ---------- Stripe event routing (stripe-webhook) ----------

export type TradeStripeKind = "trade_monthly" | "trade_daypass" | null;

/** Is this Stripe object a Trade one? By our metadata first, then by the Trade price ids from env. */
export function tradeKindOf(obj: any, prices: { monthly?: string | null; dayPass?: string | null }): TradeStripeKind {
  const k = obj?.metadata?.kind;
  if (k === "trade_monthly" || k === "trade_daypass") return k;
  const priceIds: string[] = [
    ...(obj?.items?.data ?? []).map((i: any) => i?.price?.id),
    obj?.metadata?.price_id,
  ].filter(Boolean);
  if (prices.monthly && priceIds.includes(prices.monthly)) return "trade_monthly";
  if (prices.dayPass && priceIds.includes(prices.dayPass)) return "trade_daypass";
  return null;
}

/** A day pass is granted only for a paid one-off checkout session. */
export function dayPassPaid(obj: any): boolean {
  return obj?.object === "checkout.session" && obj?.mode === "payment" && obj?.payment_status === "paid";
}

// ---------- Data swap ----------

/** Calendar month (UK time) as YYYY-MM. */
export function ukMonth(d: string | Date): string {
  const x = typeof d === "string" ? new Date(d) : d;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit" }).formatToParts(x);
  const y = parts.find((p) => p.type === "year")?.value; const m = parts.find((p) => p.type === "month")?.value;
  return y + "-" + m;
}

export interface DealForCredit { submitted_at: string; status: string }
export interface CreditForSwap { month: string; reason: string }

/**
 * Free months earned by the data swap: one for each UK calendar month in which at least 10 deals sent that month
 * were verified, oldest month first, skipping months already credited, and never more than 6 in all.
 */
export function swapCreditsDue(deals: DealForCredit[], credits: CreditForSwap[]): string[] {
  const swap = credits.filter((c) => c.reason === "data_swap");
  const done = new Set(swap.map((c) => c.month));
  const left = Math.max(0, MAX_SWAP_CREDITS - swap.length);
  const perMonth = new Map<string, number>();
  for (const d of deals) if (d.status === "verified") { const m = ukMonth(d.submitted_at); perMonth.set(m, (perMonth.get(m) ?? 0) + 1); }
  return [...perMonth.entries()].filter(([m, n]) => n >= DEALS_PER_CREDIT && !done.has(m)).map(([m]) => m).sort().slice(0, left);
}

/** Verified deals sent so far this UK month, and how many more earn this month's credit. */
export function swapProgress(deals: DealForCredit[], credits: CreditForSwap[], now = new Date()): { month: string; verified: number; pending: number; needed: number; earned: boolean; creditsLeft: number } {
  const month = ukMonth(now);
  const mine = deals.filter((d) => ukMonth(d.submitted_at) === month);
  const verified = mine.filter((d) => d.status === "verified").length;
  const pending = mine.filter((d) => d.status === "pending").length;
  const swap = credits.filter((c) => c.reason === "data_swap");
  return { month, verified, pending, needed: Math.max(0, DEALS_PER_CREDIT - verified), earned: swap.some((c) => c.month === month), creditsLeft: Math.max(0, MAX_SWAP_CREDITS - swap.length) };
}

/** Where a free month goes: a paying subscriber's next bill moves a month later; anyone else gets a month of access from when their current access ends. */
export function creditWindow(currentEnd: string | null, now = new Date()): { starts_at: string; ends_at: string } {
  const startMs = Math.max(now.getTime(), Number.isFinite(ms(currentEnd)) ? ms(currentEnd) : 0);
  const start = new Date(startMs);
  const end = new Date(start); end.setUTCMonth(end.getUTCMonth() + 1);
  return { starts_at: start.toISOString(), ends_at: end.toISOString() };
}

/** Unix seconds for a subscriber's new trial_end after one free month (one month after their next bill or current trial end). */
export function extendedTrialEnd(currentPeriodEndS: number, trialEndS: number | null | undefined): number {
  const base = new Date(Math.max(currentPeriodEndS, Number(trialEndS) || 0) * 1000);
  base.setUTCMonth(base.getUTCMonth() + 1);
  return Math.floor(base.getTime() / 1000);
}

/** Proof is deleted 30 days after review. */
export function proofDeleteDue(reviewedAt: string | null | undefined, now = new Date()): boolean {
  const t = ms(reviewedAt);
  return Number.isFinite(t) && now.getTime() - t >= PROOF_RETENTION_DAYS * DAY;
}

// ---------- CSV / registration parsing ----------

export function normaliseTradeReg(s: string): string {
  return String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** UK plates from 2 to 7 characters, at least one letter and one digit. */
export function plausibleReg(r: string): boolean {
  return /^[A-Z0-9]{2,7}$/.test(r) && /[A-Z]/.test(r) && /\d/.test(r);
}

/** Split one CSV line, honouring double quotes ("" is a literal quote). */
export function csvLine(line: string, sep = ","): string[] {
  const out: string[] = []; let cur = ""; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === sep) { out.push(cur.trim()); cur = ""; }
    else cur += c;
  }
  out.push(cur.trim());
  return out;
}

function lines(text: string): string[] {
  return String(text ?? "").replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

const num = (s: string | undefined): number | null => {
  if (s === undefined) return null;
  const t = String(s).replace(/[£,\s]/g, "").replace(/k$/i, "000").replace(/miles?$/i, "");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

export interface RegLine { registration: string; mileage: number | null }
export interface RegParse { regs: RegLine[]; invalid: string[]; duplicates: number; overLimit: number }

/**
 * Multi-reg input: pasted text (one per line, or comma/space separated) or a CSV with a "registration"/"reg"
 * column and an optional "mileage" column. Dedupes, keeps the first 50, reports the rest.
 */
export function parseRegInput(text: string, max = MAX_BATCH): RegParse {
  const ls = lines(text);
  const found: RegLine[] = []; const invalid: string[] = [];
  if (!ls.length) return { regs: [], invalid, duplicates: 0, overLimit: 0 };
  const sep = ls[0].includes(";") && !ls[0].includes(",") ? ";" : ",";
  const head = csvLine(ls[0].toLowerCase(), sep);
  const regCol = head.findIndex((h) => /^(registration|reg|vrm|reg(istration)?[ _]?(no|number|plate)|number ?plate|plate)$/.test(h));
  if (regCol >= 0) {
    const milCol = head.findIndex((h) => /^(mileage|miles|odometer|mileage_bought)$/.test(h));
    for (const l of ls.slice(1)) {
      const cells = csvLine(l, sep); const r = normaliseTradeReg(cells[regCol] ?? "");
      if (!r) continue;
      if (plausibleReg(r)) found.push({ registration: r, mileage: milCol >= 0 ? num(cells[milCol]) : null }); else invalid.push(cells[regCol]);
    }
  } else {
    for (const l of ls) {
      // "AB12 CDE, 112000" or "AB12CDE 112k" keeps the mileage; otherwise every token is a reg.
      const m = l.match(/^([A-Za-z0-9 ]{2,9}?)\s*[,;\t ]\s*(\d[\d,]*k?)\s*(miles)?$/i);
      if (m && plausibleReg(normaliseTradeReg(m[1])) && !/[A-Za-z]/.test(m[2].replace(/k$/i, ""))) {
        found.push({ registration: normaliseTradeReg(m[1]), mileage: num(m[2]) });
        continue;
      }
      const whole = normaliseTradeReg(l);
      if (plausibleReg(whole) && !/[,;\t]/.test(l)) { found.push({ registration: whole, mileage: null }); continue; }
      for (const tok of l.split(/[,;\t]+|\s{2,}/).map((x) => x.trim()).filter(Boolean)) {
        const r = normaliseTradeReg(tok);
        if (plausibleReg(r)) found.push({ registration: r, mileage: null }); else invalid.push(tok);
      }
    }
  }
  const seen = new Set<string>(); const uniq: RegLine[] = [];
  for (const f of found) if (!seen.has(f.registration)) { seen.add(f.registration); uniq.push(f); }
  return { regs: uniq.slice(0, max), invalid, duplicates: found.length - uniq.length, overLimit: Math.max(0, uniq.length - max) };
}

export const BOUGHT_FROM = ["auction", "private", "trade", "motorway", "online marketplace", "part-ex"] as const;
export const SOLD_VIA = ["forecourt", "private", "trade", "auction"] as const;
export const DEAL_COLUMNS = ["registration", "mileage_bought", "date_bought", "price_paid", "bought_from", "buyer_fees", "prep_costs", "date_sold", "price_sold", "mileage_sold", "sold_via", "condition_note", "proof_file"] as const;
const REQUIRED = ["registration", "mileage_bought", "date_bought", "price_paid", "bought_from", "date_sold", "price_sold", "mileage_sold", "sold_via"] as const;

export interface DealRow {
  registration: string; mileage_bought: number; date_bought: string; price_paid: number; bought_from: string;
  buyer_fees: number | null; prep_costs: number | null; date_sold: string; price_sold: number; mileage_sold: number;
  sold_via: string; condition_note: string | null; proof_file: string | null;
}
export interface DealParse { rows: DealRow[]; errors: { line: number; message: string }[]; missingColumns: string[] }

/** dd/mm/yyyy, dd-mm-yyyy or yyyy-mm-dd -> yyyy-mm-dd (UK order for slashes). */
export function parseUkDate(s: string): string | null {
  const t = String(s ?? "").trim();
  let y: number, m: number, d: number;
  let r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (r) { y = +r[1]; m = +r[2]; d = +r[3]; }
  else if ((r = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/))) { d = +r[1]; m = +r[2]; y = +r[3]; if (y < 100) y += 2000; }
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

const pick = (v: string, list: readonly string[]): string | null => {
  const t = v.trim().toLowerCase().replace(/[_]+/g, " ").replace(/^part ?ex(change)?$/, "part-ex").replace(/^online( marketplace)?$/, "online marketplace");
  return list.includes(t) ? t : null;
};

/** The data-swap deal CSV (columns as in the Trade offer). Rows with problems are reported, never half-saved. */
export function parseDealCsv(text: string, today = new Date()): DealParse {
  const ls = lines(text);
  const errors: DealParse["errors"] = [];
  if (!ls.length) return { rows: [], errors: [{ line: 0, message: "The file is empty." }], missingColumns: [...REQUIRED] };
  const head = csvLine(ls[0]).map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  const missingColumns = REQUIRED.filter((c) => !head.includes(c));
  if (missingColumns.length) return { rows: [], errors: [{ line: 1, message: "Missing columns: " + missingColumns.join(", ") }], missingColumns };
  const col = (cells: string[], c: string) => { const i = head.indexOf(c); return i >= 0 ? (cells[i] ?? "").trim() : ""; };
  const rows: DealRow[] = [];
  const todayIso = today.toISOString().slice(0, 10);
  ls.slice(1).forEach((l, idx) => {
    const line = idx + 2; const cells = csvLine(l); const bad: string[] = [];
    const registration = normaliseTradeReg(col(cells, "registration"));
    if (!plausibleReg(registration)) bad.push("registration");
    const mileage_bought = num(col(cells, "mileage_bought")); if (mileage_bought === null || mileage_bought > 999_999) bad.push("mileage_bought");
    const mileage_sold = num(col(cells, "mileage_sold")); if (mileage_sold === null || mileage_sold > 999_999) bad.push("mileage_sold");
    const price_paid = num(col(cells, "price_paid")); if (!price_paid || price_paid > 500_000) bad.push("price_paid");
    const price_sold = num(col(cells, "price_sold")); if (!price_sold || price_sold > 500_000) bad.push("price_sold");
    const date_bought = parseUkDate(col(cells, "date_bought")); if (!date_bought || date_bought > todayIso) bad.push("date_bought");
    const date_sold = parseUkDate(col(cells, "date_sold")); if (!date_sold || date_sold > todayIso || (date_bought && date_sold < date_bought)) bad.push("date_sold");
    const bought_from = pick(col(cells, "bought_from"), BOUGHT_FROM); if (!bought_from) bad.push("bought_from");
    const sold_via = pick(col(cells, "sold_via"), SOLD_VIA); if (!sold_via) bad.push("sold_via");
    if (mileage_bought !== null && mileage_sold !== null && mileage_sold < mileage_bought) bad.push("mileage_sold below mileage_bought");
    const fees = col(cells, "buyer_fees"); const buyer_fees = fees ? num(fees) : null; if (fees && buyer_fees === null) bad.push("buyer_fees");
    const prep = col(cells, "prep_costs"); const prep_costs = prep ? num(prep) : null; if (prep && prep_costs === null) bad.push("prep_costs");
    if (bad.length) { errors.push({ line, message: "Check " + bad.join(", ") }); return; }
    rows.push({
      registration, mileage_bought: mileage_bought!, date_bought: date_bought!, price_paid: price_paid!, bought_from: bought_from!,
      buyer_fees, prep_costs, date_sold: date_sold!, price_sold: price_sold!, mileage_sold: mileage_sold!, sold_via: sold_via!,
      condition_note: col(cells, "condition_note").slice(0, 300) || null, proof_file: col(cells, "proof_file").slice(0, 200) || null,
    });
  });
  return { rows, errors, missingColumns: [] };
}

/** Quote a CSV cell when needed, and neutralise spreadsheet formulas. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export const DEAL_TEMPLATE_CSV = toCsv([...DEAL_COLUMNS], [["AB12CDE", 112000, "02/11/2026", 2450, "auction", 180, 120, "20/11/2026", 3495, 112150, "forecourt", "Small dent rear bumper", "ab12cde-invoices.pdf"]]);

// ---------- Premium Report via Trade (used by entitlement.ts) ----------

/**
 * Valu8 Trade includes the Premium Report on cars the member values from their own account: the valuation's owner
 * has live Trade access right now (monthly, a free month or a day pass; tradePlan.ts rules). Shared links follow the
 * owner's plan. Best effort: any read error means "no".
 */
// deno-lint-ignore no-explicit-any
export async function ownerHasTrade(db: { from: (table: string) => any }, valuationId: string): Promise<boolean> {
  try {
    const { data: v } = await db.from("valuations").select("user_id").eq("id", valuationId).maybeSingle();
    const userId = (v?.user_id as string | null) ?? null;
    if (!userId) return false;
    const since = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const [{ data: account }, { data: passes }, { data: credits }] = await Promise.all([
      db.from("trade_accounts").select("subscription_status, current_period_end").eq("user_id", userId).maybeSingle(),
      db.from("trade_passes").select("starts_at, ends_at, valuations_limit").eq("user_id", userId).gte("ends_at", since),
      db.from("trade_credits").select("starts_at, ends_at").eq("user_id", userId).eq("applied_to", "access").gte("ends_at", since),
    ]);
    return tradeAccess({ account: account ?? null, passes: passes ?? [], credits: credits ?? [] }).active;
  } catch {
    return false;
  }
}
