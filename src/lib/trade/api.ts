// Valu8 Trade — site calls. Every price comes from the existing pipeline (lookup-vehicle + analyse-vehicle in trade
// mode); nothing here prices a car. Plan checks happen server-side; the site only reflects them.
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { functionErrorBody } from "@/lib/guest";
import type { TradeAccess } from "../../../supabase/functions/_shared/tradePlan";
import { MAX_WATCHLIST } from "../../../supabase/functions/_shared/tradePlan";

/** The Trade tables are newer than the generated types: an untyped handle for them only. */
export const tradeDb = supabase as unknown as SupabaseClient;

export interface TradeConfig { checkout: { monthly: boolean; dayPass: boolean } }
export interface TradeStatus {
  access: TradeAccess; used: number; remaining: number;
  account: null | { status: string | null; periodEnd: string | null; trialEnd: string | null; cancelAtPeriodEnd: boolean; trialUsed: boolean; dataAgreement: boolean; hasBilling: boolean };
  joinTrialDays: number; suggestMonthly: boolean;
  swap: { month: string; verified: number; pending: number; needed: number; earned: boolean; creditsLeft: number };
  credits: { month: string; reason: string; appliedTo: string; endsAt: string | null }[];
  checkout: { monthly: boolean; dayPass: boolean };
}

export class TradeError extends Error {
  constructor(message: string, public code: string | null, public status: number) { super(message); }
}

async function call<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) {
    const { status, body: eb } = await functionErrorBody(error);
    throw new TradeError(eb?.error || "Something went wrong. Please try again.", eb?.code ?? null, status ?? 0);
  }
  if ((data as any)?.error) throw new TradeError((data as any).error, (data as any).code ?? null, 200);
  return data as T;
}

export const tradeConfig = () => call<TradeConfig>("trade", { action: "config" });
export const tradeStatus = () => call<TradeStatus>("trade", { action: "status" });
export const tradeCheckout = (plan: "monthly" | "day_pass") => call<{ url?: string; already?: boolean }>("trade", { action: "checkout", plan });
export const tradePortal = () => call<{ url: string }>("trade", { action: "portal" });
export const tradeAgree = () => call<{ ok: true }>("trade", { action: "agree" });

// ---------- Multi-reg valuation ----------

export interface TradeResult {
  registration: string;
  state: "queued" | "working" | "done" | "unpriced" | "error";
  error?: string; code?: string | null;
  make?: string; model?: string; year?: number; fuelType?: string;
  mileage?: number; mileageSource?: "given" | "mot";
  privateSale?: number; privateLow?: number; privateHigh?: number; dealerRetail?: number; tradeValue?: number;
  confidence?: string;
}

/** One reg through the same lookup and price engine as the site, in trade mode (no AI step, nothing saved). */
export async function valueReg(registration: string, mileage: number | null): Promise<TradeResult> {
  const l = await call<any>("lookup-vehicle", { registration, trade: true });
  if (!l?.make || !l?.model || !l?.year) return { registration, state: "error", error: "We couldn't find this car." };
  const miles = mileage ?? (Number(l.lastMileage) > 0 ? Number(l.lastMileage) : null);
  const base: TradeResult = { registration, state: "working", make: l.make, model: l.model, year: l.year, fuelType: l.fuelType, mileage: miles ?? undefined, mileageSource: mileage != null ? "given" : "mot" };
  if (miles == null) return { ...base, state: "error", error: "Add a mileage for this car." };
  const a = await call<any>("analyse-vehicle", {
    trade: true,
    make: l.make, model: l.model, variant: l.variant || undefined, year: l.year, mileage: miles,
    registration: l.registration || registration, motExpiry: l.motExpiry || undefined, colour: l.colour || undefined,
    fuelType: l.fuelType || undefined, transmission: l.transmission || undefined, engineCapacity: l.engineCapacity || undefined,
    bodyStyle: l.bodyStyle || undefined, firstRegistered: l.firstRegistered || undefined, manufactureYear: l.manufactureYear || undefined,
    motAdvisories: l.recentAdvisories?.length ? l.recentAdvisories : undefined, photoUrls: [], photos: [],
  });
  if (!a?.priced) return { ...base, state: "unpriced", error: a?.reason === "needs_full" ? "Needs a full valuation" : "Not enough market data" };
  return {
    ...base, state: "done", mileage: Number(a.pricedMiles) || miles,
    privateSale: a.values?.privateSale, privateLow: a.valueRange?.privateSaleLow, privateHigh: a.valueRange?.privateSaleHigh,
    dealerRetail: a.values?.dealerRetail, tradeValue: a.values?.dealerTradeIn, confidence: a.confidence,
  };
}

/** Run a batch a few at a time; stops early when the plan says no (no plan, limit reached). */
export async function runBatch(items: { registration: string; mileage: number | null }[], onRow: (i: number, r: TradeResult) => void, concurrency = 3, value = valueReg): Promise<void> {
  let next = 0; let stop: TradeError | null = null;
  const worker = async () => {
    while (next < items.length && !stop) {
      const i = next++; const it = items[i];
      onRow(i, { registration: it.registration, state: "working" });
      try { onRow(i, await value(it.registration, it.mileage)); }
      catch (e) {
        const te = e instanceof TradeError ? e : new TradeError("Couldn't value this one.", null, 0);
        if (te.code === "trade_required" || te.code === "trade_limit" || te.code === "trade_sign_in") stop = te;
        onRow(i, { registration: it.registration, state: "error", error: te.message, code: te.code });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  if (stop) throw stop;
}

// ---------- Watchlist ----------

export interface WatchRow {
  id: string; registration: string; label: string | null; note: string | null; mileage: number | null;
  private_value: number | null; private_low: number | null; private_high: number | null; dealer_retail: number | null; trade_value: number | null;
  checked_at: string | null; prev_private_value: number | null; prev_trade_value: number | null; prev_dealer_retail: number | null; prev_checked_at: string | null; created_at: string;
}

export async function listWatch(): Promise<WatchRow[]> {
  const { data, error } = await tradeDb.from("trade_watchlist").select("*").order("created_at", { ascending: false }).limit(MAX_WATCHLIST);
  if (error) throw new TradeError(error.message, null, 0);
  return (data ?? []) as WatchRow[];
}

const figures = (r: TradeResult) => ({ private_value: r.privateSale ?? null, private_low: r.privateLow ?? null, private_high: r.privateHigh ?? null, dealer_retail: r.dealerRetail ?? null, trade_value: r.tradeValue ?? null });

export async function addWatch(r: TradeResult): Promise<void> {
  const label = [r.year, r.make, r.model].filter(Boolean).join(" ").slice(0, 80) || null;
  const { error } = await tradeDb.from("trade_watchlist").upsert({
    registration: r.registration, label, mileage: r.mileage ?? null, ...figures(r), checked_at: r.state === "done" ? new Date().toISOString() : null,
  }, { onConflict: "user_id,registration" });
  if (error) throw new TradeError(error.message, null, 0);
}

/** A fresh look: today's figures become "last look", and the ones before become the comparison. */
export async function refreshWatch(w: WatchRow, r: TradeResult): Promise<WatchRow> {
  const patch = {
    ...figures(r), mileage: r.mileage ?? w.mileage, checked_at: new Date().toISOString(),
    prev_private_value: w.private_value, prev_trade_value: w.trade_value, prev_dealer_retail: w.dealer_retail, prev_checked_at: w.checked_at,
  };
  const { error } = await tradeDb.from("trade_watchlist").update(patch).eq("id", w.id);
  if (error) throw new TradeError(error.message, null, 0);
  return { ...w, ...patch };
}

export async function removeWatch(id: string): Promise<void> {
  const { error } = await tradeDb.from("trade_watchlist").delete().eq("id", id);
  if (error) throw new TradeError(error.message, null, 0);
}

/** Price change since the last look, or null when there's nothing to compare. */
export function watchChange(w: Pick<WatchRow, "private_value" | "prev_private_value">): { diff: number; pct: number } | null {
  if (!(Number(w.private_value) > 0) || !(Number(w.prev_private_value) > 0)) return null;
  const diff = Number(w.private_value) - Number(w.prev_private_value);
  return { diff, pct: Math.round((diff / Number(w.prev_private_value)) * 1000) / 10 };
}

// ---------- Data swap ----------

export interface DealListRow { id: string; registration: string; price_paid: number; price_sold: number; date_sold: string; status: string; review_note: string | null; submitted_at: string; proof_path: string | null; proof_deleted_at: string | null }

export async function listDeals(): Promise<DealListRow[]> {
  const { data, error } = await tradeDb.from("trade_deals").select("id, registration, price_paid, price_sold, date_sold, status, review_note, submitted_at, proof_path, proof_deleted_at").order("submitted_at", { ascending: false }).limit(300);
  if (error) throw new TradeError(error.message, null, 0);
  return (data ?? []) as DealListRow[];
}

/** Safe storage name for a proof file. */
export function proofObjectName(name: string): string {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) : "";
  const stem = (dot > 0 ? name.slice(0, dot) : name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "proof";
  return ext ? stem + "." + ext : stem;
}

/** Upload proof files to private storage, then save the rows, each linked to its proof by the CSV's proof_file name. */
export async function submitDeals(userId: string, rows: import("../../../supabase/functions/_shared/tradePlan").DealRow[], files: File[]): Promise<{ saved: number; withProof: number }> {
  const batch = crypto.randomUUID();
  const paths: Record<string, string> = {};
  const used = new Set<string>();
  for (const f of files) {
    let name = proofObjectName(f.name);
    for (let n = 2; used.has(name); n++) name = n + "-" + proofObjectName(f.name);
    used.add(name);
    const path = userId + "/" + batch + "/" + name;
    const { error } = await tradeDb.storage.from("trade-proofs").upload(path, f, { upsert: false, contentType: f.type || undefined });
    if (error) throw new TradeError("Couldn't upload " + f.name + ": " + error.message, null, 0);
    paths[f.name.toLowerCase()] = path;
  }
  const insert = rows.map((r) => ({ ...r, batch_id: batch, proof_path: r.proof_file ? paths[r.proof_file.toLowerCase()] ?? null : null }));
  const { error } = await tradeDb.from("trade_deals").insert(insert);
  if (error) throw new TradeError(error.message, null, 0);
  return { saved: insert.length, withProof: insert.filter((r) => r.proof_path).length };
}

// ---------- Admin ----------
export const adminList = (status: "pending" | "verified" | "rejected") => call<{ deleted: number; deals: any[] }>("trade-admin", { action: "list", status });
export const adminReview = (ids: string[], status: "verified" | "rejected", note?: string) => call<{ updated: number; granted: { userId: string; month: string; appliedTo: string }[] }>("trade-admin", { action: "review", ids, status, note });
export const adminGrant = (userId: string) => call<{ appliedTo: string }>("trade-admin", { action: "grant", userId });
