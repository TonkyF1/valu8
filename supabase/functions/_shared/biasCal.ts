// bc-1 (2026-12-16): weekly bias correction on top of ens-3 + ac-1. A shrunk median of log(asking price / engine figure) per
// leg (private adverts vs the private figure, dealer adverts vs the retail figure), by engine-figure band x age band x mileage
// band, fitted by scripts/accuracy/fit_bias.py on recent adverts the engine had NOT seen (data cut-off before the window).
// Fallback when a cell is thin: figure band x age band, then the leg's global offset. Shrunk n/(n+K), clipped to +/-CLIP.
import { BIAS_CAL } from "./biasCalData.ts";

export const PRICE_EDGES = [3000, 6000, 10000, 20000];
export const AGE_EDGES = [6, 10, 15, 20];
export const MILE_EDGES = [50000, 100000, 130000];
const bin = (v: number, edges: number[]) => { let i = 0; while (i < edges.length && v >= edges[i]) i++; return i; };
export function biasKey(figure: number, age: number, mileage?: number | null): { full: string | null; coarse: string } {
  const p = bin(figure, PRICE_EDGES), a = bin(Math.max(0, age), AGE_EDGES);
  const m = mileage != null && Number.isFinite(mileage) && mileage >= 0 ? bin(mileage, MILE_EDGES) : null;
  return { full: m == null ? null : `${p}|${a}|${m}`, coarse: `${p}|${a}` };
}
// Typical figure in each price band; offsets are interpolated linearly in log(figure) between neighbouring band centres so the
// correction has no steps at band edges (a dearer car never comes out cheaper than a slightly cheaper one).
export const PRICE_CENTRES = [2000, 4250, 7750, 14000, 28000];
type LegTable = { full: Record<string, number>; coarse: Record<string, number>; global: number };
function cellOffset(t: LegTable, p: number, a: number, m: number | null): number {
  const v = (m != null ? t.full[`${p}|${a}|${m}`] : undefined) ?? t.coarse[`${p}|${a}`] ?? t.global ?? 0;
  return v;
}
// Performance variants with a known gearbox (Octavia vRS, Golf GTI/R, Fiesta ST...): the dealer retail figure of automatic ones ran
// ~17% high on the time holdout while manual ones were unbiased, so a small residual per leg x gearbox is added on top of the
// cell offset (fitted by fit_bias.py as the shrunk median of what the cell offset leaves over; 0 when fewer than 20 adverts).
export type PerfAuto = boolean | null | undefined; // true/false = performance variant with a known gearbox; null = not applicable
function perfResidual(leg: "private" | "dealer", perfAuto: PerfAuto): number {
  if (perfAuto == null) return 0;
  const p = (BIAS_CAL as any).perf?.[leg] as { auto?: number; manual?: number } | undefined;
  return (perfAuto ? p?.auto : p?.manual) ?? 0;
}
/** Log-offset to add for one leg ("private" | "dealer"). 0 when there is no table. */
export function biasOffset(leg: "private" | "dealer", figure: number, age: number, mileage?: number | null, perfAuto?: PerfAuto): number {
  const t = (BIAS_CAL as any)[leg] as LegTable | undefined;
  if (!t || !(figure > 0)) return 0;
  const a = bin(Math.max(0, age), AGE_EDGES);
  const m = mileage != null && Number.isFinite(mileage) && mileage >= 0 ? bin(mileage, MILE_EDGES) : null;
  const lf = Math.log(figure), C = PRICE_CENTRES.map(Math.log);
  let v: number;
  if (lf <= C[0]) v = cellOffset(t, 0, a, m);
  else if (lf >= C[C.length - 1]) v = cellOffset(t, C.length - 1, a, m);
  else {
    let i = 0; while (lf > C[i + 1]) i++;
    const w = (lf - C[i]) / (C[i + 1] - C[i]);
    v = (1 - w) * cellOffset(t, i, a, m) + w * cellOffset(t, i + 1, a, m);
  }
  const c = BIAS_CAL.clip ?? 0.25;
  return Math.max(-c, Math.min(c, v + perfResidual(leg, perfAuto)));
}
