// Headline private-sale RANGE for cheap cars (our own private estimate < £5,000). Pure TS, no imports: used by the edge
// functions (analyse-vehicle report.priceRange, emails) and the frontend (report page, share card, PDF, dashboard).
//
// Why: below £5k our single figure is much less precise (held-out median error ~22% vs ~10% above), so one number
// over-promises. Sized on the H1 time holdout (1,093 adverts first seen after the training snapshot; private adverts
// whose estimate was < £5k, n=231): actual/estimate is skewed upwards (adverts ask high), so the band is asymmetric:
//   estimate < £2,000:       x0.70 .. x1.50, £50 steps  (H1 69.7% inside, n=142)
//   estimate £2,000-£4,999:  x0.82 .. x1.35, £100 steps (H1 71.9% inside, n=89)
// Overall 70.6% of H1 private adverts inside; 60.8% on the later H2 holdout (scored once, not tuned on).
// The single midpoint (the engine's private figure) is unchanged and is still what we store (private_value).
// Low is rounded down and high up to the step.
// £5,000+ estimates (rule "mid-range-1", added 2026-12-16): a range is ALWAYS shown when priced. Before, £5,000+ cars under 16y
// showed a single figure, which read as false precision and left the engine's own range (low/high) unused. Sized on the
// time holdout (adverts first seen 2026-11-30 to 2026-12-16, relists dropped, n=901 private adverts whose estimate was £5,000+):
// asking price / estimate has 15th-85th percentile 0.73-1.30 for £5-10k (n=657) and 0.63-1.38 for £10k+ (n=244), so about 70% of
// private adverts fall inside, the same target as the cheap-car bands. Rounded outwards to £250 (£500 from £20k).

export const MID_RANGE = {
  RULE: "mid-range-1",
  TIERS: [
    { below: 10000, lo: 0.73, hi: 1.30, grain: 250 },
    { below: 20000, lo: 0.65, hi: 1.37, grain: 250 },
    { below: Infinity, lo: 0.65, hi: 1.37, grain: 500 },
  ],
} as const;

export const CHEAP_RANGE = {
  RULE: "cheap-range-1",
  THRESHOLD: 5000,
  TIERS: [
    { below: 2000, lo: 0.70, hi: 1.50, grain: 50 },
    { below: 5000, lo: 0.82, hi: 1.35, grain: 100 },
  ],
} as const;

// Older cars (16y+, any price): our figure is far less precise (held-out median error 27-48%), so show a wider band.
// Sized on private adverts first seen <= 2026-10-28 (15th-85th pct of actual/estimate), checked on 10-29 adverts:
//   16-19y x0.63..x1.40 (53% inside vs 50% cheap-range), 20-24y x0.62..x1.62 (55% vs 40%), 25y+ x0.65..x3.10 (68% vs 20%).
// Merged with the cheap-range band (widest of the two). Rule "old-range-1".
export const OLD_RANGE = {
  RULE: "old-range-1",
  TIERS: [
    { minAge: 25, lo: 0.65, hi: 3.10 },
    { minAge: 20, lo: 0.62, hi: 1.62 },
    { minAge: 16, lo: 0.63, hi: 1.40 },
  ],
} as const;

// Less-certain range (rule "less-certain-1"): used when the engines broadly agree on a cheap or older car but the AI's view
// sits far from them, so sanityVerdict used to refuse the car. We show the engines' price with the headline range widened
// to x0.55..x1.90 of it (and never narrower than the normal cheap/old band), instead of "We couldn't price this one". The
// shape follows the cheap-car band (asking prices skew high) but is clearly wider: for a £900 car £450-£1,750 vs £600-£1,350.
export const LESS_CERTAIN = { RULE: "less-certain-1", LO: 0.55, HI: 1.90 } as const;

export interface PriceRange { low: number; high: number; mid: number; rule: string }

const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : null);

/** Range for a private estimate (every tier: under £5,000, £5,000+, and the older-car widening), or null when the estimate is missing. */
export function cheapPriceRange(estimate: unknown, ageYears?: unknown): PriceRange | null {
  const p = num(estimate);
  if (p == null) return null;
  const age = typeof ageYears === "number" && Number.isFinite(ageYears) ? ageYears : -1;
  const ot = OLD_RANGE.TIERS.find((x) => age >= x.minAge);
  if (ot) {
    const base = p < CHEAP_RANGE.THRESHOLD ? cheapPriceRange(p) : null;
    const grain = p < 2000 ? 50 : 100;
    const low = Math.max(grain, Math.floor((p * ot.lo) / grain) * grain, 0);
    const high = Math.ceil((p * ot.hi) / grain) * grain;
    return { low: Math.min(low, base?.low ?? low), high: Math.max(high, base?.high ?? high), mid: Math.round(p), rule: OLD_RANGE.RULE };
  }
  if (p >= CHEAP_RANGE.THRESHOLD) {
    const m = MID_RANGE.TIERS.find((x) => p < x.below)!;
    const mlow = Math.max(m.grain, Math.floor((p * m.lo) / m.grain) * m.grain);
    const mhigh = Math.max(mlow + m.grain, Math.ceil((p * m.hi) / m.grain) * m.grain);
    return { low: mlow, high: mhigh, mid: Math.round(p), rule: MID_RANGE.RULE };
  }
  const t = CHEAP_RANGE.TIERS.find((x) => p < x.below)!;
  const low = Math.max(t.grain, Math.floor((p * t.lo) / t.grain) * t.grain);
  const high = Math.max(low + t.grain, Math.ceil((p * t.hi) / t.grain) * t.grain);
  return { low, high, mid: Math.round(p), rule: CHEAP_RANGE.RULE };
}

/** Headline range for a less-certain price: the normal cheap/old band, widened to x0.55..x1.90 of the figure at least. */
export function lessCertainPriceRange(estimate: unknown, ageYears?: unknown): PriceRange | null {
  const p = num(estimate);
  if (p == null) return null;
  const base = cheapPriceRange(p, ageYears);
  const grain = p < 2000 ? 50 : p < 5000 ? 100 : 250;
  const low = Math.max(grain, Math.floor((p * LESS_CERTAIN.LO) / grain) * grain);
  const high = Math.max(low + grain, Math.ceil((p * LESS_CERTAIN.HI) / grain) * grain);
  return { low: Math.min(low, base?.low ?? low), high: Math.max(high, base?.high ?? high), mid: Math.round(p), rule: LESS_CERTAIN.RULE };
}

/** Range to show for a stored report: the saved report.priceRange when present and consistent with the shown private
 *  figure, else computed from that figure (older reports). null = show the single figure. */
export function reportPriceRange(report: any, privateSale?: number | null): PriceRange | null {
  const p = num(privateSale ?? report?.values?.privateSale);
  if (p == null || report?.valuationUnavailable) return null;
  const s = report?.priceRange;
  if (s && num(s.low) && num(s.high) && s.low <= p && p <= s.high && (p < CHEAP_RANGE.THRESHOLD || s.rule === OLD_RANGE.RULE || s.rule === LESS_CERTAIN.RULE || s.rule === MID_RANGE.RULE)) {
    return { low: s.low, high: s.high, mid: Math.round(p), rule: String(s.rule ?? CHEAP_RANGE.RULE) };
  }
  return cheapPriceRange(p);
}

const gbp = (n: number) => `£${Math.round(n).toLocaleString("en-GB")}`;
/** "£700–£1,500" */
export function formatPriceRange(r: PriceRange, sep = "–"): string {
  return `${gbp(r.low)}${sep}${gbp(r.high)}`;
}
/** Headline private figure as text: a range for every priced car (cheap, older or mid-range rule), else the single £ figure only when unpriced. */
export function headlinePrivateText(privateSale: number, report?: any, sep = "–"): string {
  const r = report ? reportPriceRange(report, privateSale) : cheapPriceRange(privateSale);
  return r ? formatPriceRange(r, sep) : gbp(privateSale);
}

/** Short reason shown under a headline range. Matches the rule that produced the range. Not an accuracy claim. */
export const RANGE_COPY = {
  cheap: "Prices vary more for cars under £5,000, so we show a range rather than one figure.",
  old: "Prices for older and classic cars vary widely, so we show a range.",
  fallback: "Prices for this car vary, so we show a range.",
  mid: "Asking prices for similar cars vary quite a bit, so we show a range rather than one figure.",
  lessCertain: "Our sources disagreed more than usual on this car, so this range is wider than normal. Check similar adverts before you list.",
} as const;

export function rangeReasonCopy(range: PriceRange): string {
  if (range.rule === LESS_CERTAIN.RULE) return RANGE_COPY.lessCertain;
  if (range.rule === OLD_RANGE.RULE) return RANGE_COPY.old;
  if (range.rule === MID_RANGE.RULE) return RANGE_COPY.mid;
  if (range.rule === CHEAP_RANGE.RULE || range.mid < CHEAP_RANGE.THRESHOLD) return RANGE_COPY.cheap;
  return RANGE_COPY.fallback;
}
