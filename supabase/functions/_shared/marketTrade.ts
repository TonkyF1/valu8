/**
 * Market-adjusted trade figures (part-exchange / dealer trade-in).
 *
 * Private and retail values already come from live adverts and the daily advert harvest, so they move with the
 * retail market on their own. The trade figure is NOT observed: it is a fixed ratio of those (tradeFrom in pricing.ts:
 * min(retail × 0.74, private × 0.9)). When trade prices fall faster than usual (Cap HPI's monthly guide moves), that
 * ratio is too generous; when they hold up better than usual, it is too mean. This module turns the gap between this
 * month's trade move and the usual seasonal move into a small, capped multiplier on the trade figure only.
 *
 * Rules (all enforced here, see marketTrade.test.ts):
 *  - only the trade-side figure is touched; private, range, ask and retail never change (no double counting);
 *  - excess = trade move − usual move for the month, interpolated across the 1y/3y/5y/10y age bands (flat outside);
 *  - an optional fuel tilt only from fuel-specific TRADE moves when the data has them (none are seeded: we were not
 *    given any, and retail year-on-year fuel figures are not a monthly trade signal);
 *  - total effect hard-capped at ±5% (MAX_EFFECT_PCT); fuel tilt alone capped at ±1.5%;
 *  - full strength up to 30 days after as_of, fading linearly to nothing at 45 days;
 *  - missing / malformed data = no-op (factor 1);
 *  - model movers and risk flags are notes only (reasons[]), never a price change.
 */

export type AgeBand = "1y" | "3y" | "5y" | "10y";
export type FuelKey = "petrol" | "diesel" | "hybrid" | "ev";

export type MarketSource = { id: string; name: string; url: string; short?: string; feeds_trade?: boolean; published?: string; note?: string };

export type ModelMover = { make: string; model: string; fuel?: string | null; retail_change_pct: number; source: string };

export type MarketData = {
  schema: 1;
  /** Date the figures were compiled (YYYY-MM-DD). Drives the staleness fade. */
  as_of: string;
  /** Month the trade guide figures describe, e.g. "2026-12". Used for the user-facing wording. */
  period: string;
  sources: MarketSource[];
  /** Trade guide month-on-month change by age band, in %. e.g. Cap HPI: 3y/60k −3.5. */
  trade_index_change_mom_pct: Partial<Record<AgeBand, number>>;
  /** The usual move for this month, in %, by band where known; "all" applies to bands with no own figure. */
  trade_index_typical_mom_pct: Partial<Record<AgeBand | "all", number>>;
  /** Optional fuel-specific trade month-on-month change (same basis as the age bands). Feeds the fuel tilt. */
  trade_index_change_mom_pct_by_fuel?: Partial<Record<FuelKey | "all", number>> | null;
  /** Optional auction sales versus guide, %, by band. Recorded for audit; not used in the multiplier. */
  auction_sales_vs_guide_pct?: Partial<Record<AgeBand, number>> | null;
  /** Retail context (already reflected in adverts, so NOT applied): days to sell by fuel. */
  retail_days_to_sell?: Partial<Record<FuelKey | "all", number>> | null;
  model_movers?: ModelMover[];
  risk_flags?: { ev_residual_risk?: boolean; chinese_brand_residual_risk?: boolean; notes?: string[] };
  /** Free-text context lines kept with the data (not used in the maths). */
  notes?: string[];
};

export type TradeAdjustInput = { age: number; fuel?: string | null; make?: string | null; model?: string | null; today?: Date };

export type TradeAdjustResult = {
  /** Multiplier for the trade figure (1 = unchanged). */
  factor: number;
  /** factor − 1 in %, one decimal. */
  pct: number;
  applied: boolean;
  reasons: string[];
  asOf: string | null;
  period: string | null;
  /** Components before the cap and fade, in %. */
  agePct: number;
  fuelPct: number;
  /** 1 = fresh, 0 = stale. */
  freshness: number;
  capped: boolean;
};

export const MAX_EFFECT_PCT = 5;
export const MAX_FUEL_TILT_PCT = 1.5;
export const FRESH_DAYS = 30;
export const STALE_DAYS = 45;
const BAND_AGES: [AgeBand, number][] = [["1y", 1], ["3y", 3], ["5y", 5], ["10y", 10]];

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const round1 = (v: number) => Math.round(v * 10) / 10;

export function fuelKey(fuel: string | null | undefined): FuelKey | null {
  const f = String(fuel ?? "").toLowerCase();
  if (!f) return null;
  if (/plug|phev|hybrid/.test(f)) return "hybrid";
  if (/electric|\bev\b|bev/.test(f)) return "ev";
  if (/diesel/.test(f)) return "diesel";
  if (/petrol|gasoline/.test(f)) return "petrol";
  return null;
}

/** Excess trade move (this month minus the usual month) for each band that has both figures, in %. */
function bandExcess(d: MarketData): [number, number][] {
  const out: [number, number][] = [];
  const typ = d.trade_index_typical_mom_pct ?? {};
  for (const [band, age] of BAND_AGES) {
    const m = d.trade_index_change_mom_pct?.[band];
    const t = num(typ[band]) ? typ[band] : typ.all;
    if (num(m) && num(t)) out.push([age, m - t]);
  }
  return out;
}

/** Linear interpolation across the band points, held flat beyond the first and last band. */
export function interpolate(points: [number, number][], age: number): number | null {
  if (!points.length || !num(age)) return null;
  const a = Math.max(0, age);
  if (a <= points[0][0]) return points[0][1];
  const last = points[points.length - 1];
  if (a >= last[0]) return last[1];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    if (a <= x1) return y0 + ((a - x0) / (x1 - x0)) * (y1 - y0);
  }
  return last[1];
}

export function freshnessOf(asOf: string, today: Date): number {
  const t = Date.parse(asOf + "T00:00:00Z");
  if (!Number.isFinite(t)) return 0;
  const days = (today.getTime() - t) / 86_400_000;
  if (days < -2) return 0; // dated in the future: treat as bad data
  if (days <= FRESH_DAYS) return 1;
  if (days >= STALE_DAYS) return 0;
  return (STALE_DAYS - days) / (STALE_DAYS - FRESH_DAYS);
}

const NOOP = (reason: string, d?: MarketData | null): TradeAdjustResult => ({
  factor: 1, pct: 0, applied: false, reasons: [reason], asOf: d?.as_of ?? null, period: d?.period ?? null,
  agePct: 0, fuelPct: 0, freshness: 0, capped: false,
});

const CHINESE_MAKES = /^(byd|mg|omoda|jaecoo|gwm|ora|xpeng|nio|polestar|leapmotor|chery|zeekr|geely|dongfeng|maxus|skywell|jac)$/i;

export function marketTradeAdjustment(input: TradeAdjustInput, data: MarketData | null | undefined): TradeAdjustResult {
  if (!data || data.schema !== 1 || typeof data.as_of !== "string") return NOOP("no market data");
  if (!num(input.age) || input.age < 0) return NOOP("car age unknown", data);
  const today = input.today ?? new Date();
  const freshness = freshnessOf(data.as_of, today);
  if (freshness <= 0) return NOOP("market data " + data.as_of + " is stale (over " + STALE_DAYS + " days) or undated", data);

  const reasons: string[] = [];
  const pts = bandExcess(data);
  const ageExcess = interpolate(pts, input.age);
  const agePct = ageExcess ?? 0;
  if (ageExcess == null) reasons.push("no age-band trade figures");
  else reasons.push("trade guide for a " + round1(input.age) + "-year-old car: " + (agePct >= 0 ? "+" : "") + round1(agePct) + "% versus a usual month");

  // Fuel tilt: only from fuel-specific TRADE moves, relative to the all-fuel figure. Not seeded (none given).
  let fuelPct = 0;
  const fk = fuelKey(input.fuel);
  const byFuel = data.trade_index_change_mom_pct_by_fuel;
  if (fk && byFuel && num(byFuel[fk])) {
    const ref = num(byFuel.all) ? byFuel.all : data.trade_index_change_mom_pct?.["3y"];
    if (num(ref)) {
      fuelPct = Math.max(-MAX_FUEL_TILT_PCT, Math.min(MAX_FUEL_TILT_PCT, (byFuel[fk] as number) - ref));
      reasons.push(fk + " trade " + (fuelPct >= 0 ? "+" : "") + round1(fuelPct) + "% versus all fuels");
    }
  }

  const raw = agePct + fuelPct;
  const cappedPct = Math.max(-MAX_EFFECT_PCT, Math.min(MAX_EFFECT_PCT, raw));
  const capped = cappedPct !== raw;
  if (capped) reasons.push("capped at ±" + MAX_EFFECT_PCT + "%");
  const finalPct = cappedPct * freshness;
  if (freshness < 1) reasons.push("faded to " + Math.round(freshness * 100) + "% strength: data dated " + data.as_of);

  // Notes only: never change the price.
  const mk = String(input.make ?? "").trim().toLowerCase(), md = String(input.model ?? "").trim().toLowerCase();
  for (const m of data.model_movers ?? []) {
    if (!mk || !md || m.make.toLowerCase() !== mk || !md.includes(m.model.toLowerCase())) continue;
    const mf = fuelKey(m.fuel ?? null);
    if (mf && fk && mf !== fk) continue;
    reasons.push("note: " + m.make + " " + m.model + (m.fuel ? " " + m.fuel : "") + " retail " + (m.retail_change_pct >= 0 ? "+" : "") + m.retail_change_pct + "% (" + m.source + "), already in adverts, not applied to trade");
  }
  if (fk === "ev" && data.risk_flags?.ev_residual_risk) reasons.push("note: EV residual risk flagged (not applied)");
  if (CHINESE_MAKES.test(mk) && data.risk_flags?.chinese_brand_residual_risk) reasons.push("note: Chinese-brand residual risk flagged (not applied)");

  const pct = round1(finalPct);
  const factor = Math.round((1 + finalPct / 100) * 10000) / 10000;
  return { factor, pct, applied: pct !== 0, reasons, asOf: data.as_of, period: data.period, agePct: round1(agePct), fuelPct: round1(fuelPct), freshness: round1(freshness), capped };
}

/**
 * Apply the factor to an already-coherent trade figure. Keeps every existing invariant: the result is rounded to £50,
 * stays strictly below the private range low (and the private sale), and never goes negative. Private figures are
 * never touched.
 */
export function applyTradeFactor(tradeIn: number, factor: number, privateLow: number, privateSale: number): number {
  if (!num(tradeIn) || tradeIn <= 0 || !num(factor) || factor === 1) return tradeIn;
  const f = Math.max(1 - MAX_EFFECT_PCT / 100, Math.min(1 + MAX_EFFECT_PCT / 100, factor));
  let t = Math.round((tradeIn * f) / 50) * 50;
  const ceiling = Math.min(num(privateLow) && privateLow > 0 ? privateLow : Infinity, num(privateSale) && privateSale > 0 ? privateSale : Infinity) - 50;
  if (f > 1) t = Math.max(tradeIn, Math.min(t, ceiling)); // a rise never breaks the ordering; if no room, unchanged
  else t = Math.min(t, tradeIn);
  return Math.max(0, t);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** One quiet user-facing line, only when the trade figure actually moved. */
export function tradeMarketLabel(r: TradeAdjustResult, data: MarketData | null | undefined): string | null {
  if (!r.applied || !data) return null;
  const m = /^\d{4}-(\d{2})$/.exec(data.period ?? "");
  const month = m ? MONTHS[Number(m[1]) - 1] : null;
  const src = (data.sources ?? []).filter((s) => s.feeds_trade).map((s) => s.short || s.name).slice(0, 2);
  return "Part-ex adjusted for " + (month ? month + " " : "current ") + "trade prices" + (src.length ? " (" + src.join(", ") + ")" : "");
}
