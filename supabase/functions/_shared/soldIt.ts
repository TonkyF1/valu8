// Valu8 — "Sold it?" incentive rules (pure, unit-tested). A verified sale report earns one free Premium Report
// credit for the owner's next car. Nothing here touches pricing or Stripe.

export type SoldTo = "private" | "dealer" | "part_ex" | "buying_service";
export const SOLD_TO: SoldTo[] = ["private", "dealer", "part_ex", "buying_service"];

export type SaleStatus = "needs_proof" | "pending_review" | "pending_dvla" | "verified" | "rejected" | "not_eligible";
export type NotEligible = "trader" | "car_already_rewarded" | "yearly_cap" | "no_owner";

export const CREDIT_DAYS = 365;
export const MAX_CREDITS_PER_YEAR = 3;
/** Accounts (or guest tokens) with more valuations than this in 30 days are treated as trade and get no consumer credit. */
export const TRADER_VALUATIONS_30D = 20;
/** A sale below 40% or above 160% of the matching estimate needs proof before it counts. */
export const RATIO_MIN = 0.4;
export const RATIO_MAX = 1.6;
/** DVLA keeper-change re-checks run for this long after the report. */
export const DVLA_WINDOW_DAYS = 60;
/** Proof files are deleted on review, and never kept longer than this. */
export const PROOF_MAX_DAYS = 30;
export const PROOF_MAX_BYTES = 8 * 1024 * 1024;
export const PROOF_TYPES: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif", "application/pdf": "pdf",
};
const MAX_PRICE = 2_000_000;
const DAY = 86400_000;

export const normReg = (r: string | null | undefined) => String(r ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Which of our figures a sale should be compared with: private sales vs the private estimate, trade-type sales vs part-ex. */
export function estimateFor(soldTo: SoldTo, v: { privateSale?: number | null; tradeIn?: number | null }): { estimate: number | null; basis: "private" | "trade" } {
  if (soldTo === "private") return { estimate: v.privateSale && v.privateSale > 0 ? Math.round(v.privateSale) : null, basis: "private" };
  const t = v.tradeIn && v.tradeIn > 0 ? Math.round(v.tradeIn) : null;
  return { estimate: t, basis: "trade" };
}

export interface SaleInput { salePrice: unknown; soldOn?: unknown; soldTo?: unknown }
export interface CleanSale { salePrice: number; soldOn: string | null; soldTo: SoldTo }

/** Validate a sale report. soldOn may be YYYY-MM (stored as the 1st) or YYYY-MM-DD. */
export function validateSale(input: SaleInput, valuationCreatedAt: string, now = Date.now()): { ok: true; value: CleanSale } | { ok: false; error: string } {
  const raw = String(input.salePrice ?? "").replace(/[£,\s]/g, "");
  const n = Number(raw);
  if (!raw || !Number.isFinite(n) || n <= 0) return { ok: false, error: "Enter the price it sold for" };
  if (n > MAX_PRICE) return { ok: false, error: "That price looks too high. Please check it." };
  if (!SOLD_TO.includes(input.soldTo as SoldTo)) return { ok: false, error: "Choose who bought it" };
  let soldOn: string | null = null;
  if (input.soldOn !== undefined && input.soldOn !== null && input.soldOn !== "") {
    const s = String(input.soldOn);
    const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(s);
    if (!m) return { ok: false, error: "Enter a valid month" };
    const iso = m[3] ? s : s + "-01";
    const d = Date.parse(iso + "T00:00:00Z");
    if (isNaN(d)) return { ok: false, error: "Enter a valid month" };
    if (d > now) return { ok: false, error: "The sale date can't be in the future" };
    // Month precision: the sale month can't be before the month we valued it in.
    const created = new Date(valuationCreatedAt);
    const createdMonth = Date.UTC(created.getUTCFullYear(), created.getUTCMonth(), 1);
    const saleKey = m[3] ? d : Date.UTC(Number(m[1]), Number(m[2]) - 1, 1);
    if ((m[3] ? Date.UTC(created.getUTCFullYear(), created.getUTCMonth(), created.getUTCDate()) : createdMonth) > saleKey)
      return { ok: false, error: "That's before you valued it on Valu8" };
    soldOn = iso;
  }
  return { ok: true, value: { salePrice: Math.round(n), soldOn, soldTo: input.soldTo as SoldTo } };
}

/** Flags for review. "price_outlier" means proof is needed before a credit. */
export function saleFlags(sale: CleanSale, estimate: number | null): string[] {
  const f: string[] = [];
  if (!estimate) f.push("no_estimate");
  else {
    const r = sale.salePrice / estimate;
    if (r < RATIO_MIN || r > RATIO_MAX) f.push("price_outlier");
  }
  if (!sale.soldOn) f.push("no_date");
  return f;
}

/** Signed % difference of sale vs estimate (positive = sold above). */
export function accuracyPct(salePrice: number, estimate: number | null): number | null {
  if (!estimate || estimate <= 0 || !(salePrice > 0)) return null;
  return Math.round(((salePrice - estimate) / estimate) * 1000) / 10;
}

/** Why this report can't earn a credit, or null when it can. */
export function creditBlock(o: {
  hasOwner: boolean; carAlreadyRewarded: boolean; creditsLast365: number; valuationsLast30: number;
}): NotEligible | null {
  if (!o.hasOwner) return "no_owner";
  if (o.valuationsLast30 > TRADER_VALUATIONS_30D) return "trader";
  if (o.carAlreadyRewarded) return "car_already_rewarded";
  if (o.creditsLast365 >= MAX_CREDITS_PER_YEAR) return "yearly_cap";
  return null;
}

/** Status right after a report is saved. Credits are only ever issued from "verified". */
export function initialStatus(o: { block: NotEligible | null; dvlaOn: boolean; flags: string[]; proofComing: boolean }): SaleStatus {
  if (o.block) return "not_eligible";
  if (o.proofComing) return "needs_proof"; // becomes pending_review once the upload is confirmed
  if (o.dvlaOn && !o.flags.includes("price_outlier")) return "pending_dvla";
  return "needs_proof";
}

/** DVLA keeper change: a new V5C issued after the day we valued the car means it changed hands. */
export function dvlaShowsSale(dateOfLastV5CIssued: string | null | undefined, valuationCreatedAt: string): boolean {
  if (!dateOfLastV5CIssued || !/^\d{4}-\d{2}-\d{2}/.test(dateOfLastV5CIssued)) return false;
  const v5c = Date.parse(dateOfLastV5CIssued.slice(0, 10) + "T00:00:00Z");
  const c = new Date(valuationCreatedAt);
  const valuedDay = Date.UTC(c.getUTCFullYear(), c.getUTCMonth(), c.getUTCDate());
  return Number.isFinite(v5c) && v5c > valuedDay;
}

export const creditExpiry = (now = Date.now()) => new Date(now + CREDIT_DAYS * DAY).toISOString();
export const proofDue = (uploadedAt: string, now = Date.now()) => now - Date.parse(uploadedAt) >= PROOF_MAX_DAYS * DAY;
export const withinDvlaWindow = (createdAt: string, now = Date.now()) => now - Date.parse(createdAt) <= DVLA_WINDOW_DAYS * DAY;

export function proofPath(valuationId: string, contentType: string, rand: string = crypto.randomUUID()): string | null {
  const ext = PROOF_TYPES[contentType];
  return ext ? valuationId + "/" + rand + "." + ext : null;
}

/** Public status shown to the owner (never includes proof paths, flags or review notes). */
export function publicStatus(s: SaleStatus): "verified" | "checking" | "needs_proof" | "not_eligible" | "rejected" {
  if (s === "verified") return "verified";
  if (s === "pending_review" || s === "pending_dvla") return "checking";
  if (s === "not_eligible") return "not_eligible";
  if (s === "rejected") return "rejected";
  return "needs_proof";
}
