// MOT odometer outliers: DVSA readings are keyed in by testers, so a typo (HK53HRE Z4: 646,622 for 64,662) or a
// transposed digit (NJ12WGM Astra: 68,037 between 33,423 and 40,085) turns up now and then. One bad reading used to
// become the car's "MOT mileage", so we priced a 114k-mile Z4 as a 646k-mile one and flagged a clocking drop.
//
// A reading is discarded ONLY when it is an isolated outlier: the readings either side of it agree with each other
// (the history is consistent without it) and it breaks that run (a spike above the next reading, or a dip below the
// previous one), or it is the newest reading and is an implausible jump from the one before. A genuine rollback, where
// later readings stay low, is NOT discarded: it keeps being flagged as clocking.
export interface OdoEntry { date: string; mileage?: number | null; [k: string]: unknown }
export interface OdoDiscard { date: string; mileage: number; reason: "spike" | "dip" | "implausible_jump" }

const DAY = 86_400_000;
const t = (d: string) => Date.parse(d.slice(0, 10) + "T00:00:00Z");
/** Noise allowed between readings before a lower one counts as a drop (matches motSignals: 1,000 mi / 3%). */
const tol = (m: number) => Math.max(1000, 0.03 * m);
/** The newest reading is only judged on its own jump: more than this in total AND per year (UK cars average ~7k mi/yr). */
const JUMP_MIN_MILES = 60_000, JUMP_MIN_PER_YEAR = 60_000;

/**
 * Returns the same entries with isolated odometer outliers blanked (mileage 0, odometerDiscarded true) so every
 * downstream reading of the MOT mileage ignores them, plus what was discarded and why. Order and length are kept.
 */
export function discardOdometerOutliers<T extends OdoEntry>(entries: T[]): { entries: T[]; discarded: OdoDiscard[] } {
  const out = entries.map((e) => ({ ...e }));
  const discarded: OdoDiscard[] = [];
  // Chronological indexes of usable readings; same-day tests are ordered low to high (they describe the same odometer).
  const live = () => out.map((e, i) => i).filter((i) => Number(out[i].mileage) > 0 && out[i].date)
    .sort((a, b) => t(out[a].date) - t(out[b].date) || Number(out[a].mileage) - Number(out[b].mileage));
  for (let guard = 0; guard < 6; guard++) {
    const idx = live();
    let hit: { i: number; reason: OdoDiscard["reason"] } | null = null;
    for (let k = 0; k < idx.length && !hit; k++) {
      const m = Number(out[idx[k]].mileage);
      const prev = k > 0 ? Number(out[idx[k - 1]].mileage) : null;
      const next = k < idx.length - 1 ? Number(out[idx[k + 1]].mileage) : null;
      if (next != null && prev != null) {
        const ok = next >= prev - tol(prev);               // the neighbours agree with each other
        if (ok && m > next + tol(m)) hit = { i: idx[k], reason: "spike" };
        else if (ok && m < prev - tol(prev)) hit = { i: idx[k], reason: "dip" };
      } else if (next == null && prev != null) {
        const years = Math.max(1 / 12, (t(out[idx[k]].date) - t(out[idx[k - 1]].date)) / (365.25 * DAY));
        const jump = m - prev;
        if (jump > JUMP_MIN_MILES && jump / years > JUMP_MIN_PER_YEAR) hit = { i: idx[k], reason: "implausible_jump" };
      }
    }
    if (!hit) break;
    discarded.push({ date: out[hit.i].date, mileage: Number(out[hit.i].mileage), reason: hit.reason });
    (out[hit.i] as any).mileage = 0;
    (out[hit.i] as any).odometerDiscarded = true;
  }
  return { entries: out, discarded };
}
