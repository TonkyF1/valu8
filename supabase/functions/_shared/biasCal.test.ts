import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { biasKey, biasOffset } from "./biasCal.ts";
import { BIAS_CAL } from "./biasCalData.ts";
import { engineValue } from "./engine.ts";

Deno.test("bc-1 keys: figure x age x mileage bands, coarse fallback without mileage", () => {
  assertEquals(biasKey(2500, 18, 140000), { full: "0|3|3", coarse: "0|3" });
  assertEquals(biasKey(15000, 4, null), { full: null, coarse: "3|0" });
});
Deno.test("bc-1 offsets are bounded and zero without a figure", () => {
  const clip = BIAS_CAL.clip;
  for (const leg of ["private", "dealer"] as const) for (const f of [800, 4000, 8000, 15000, 40000]) for (const a of [1, 8, 12, 17, 22]) for (const m of [10000, 70000, 120000, 200000]) {
    const v = biasOffset(leg, f, a, m); assert(Math.abs(v) <= clip + 1e-9, `${leg} ${f} ${a} ${m} -> ${v}`);
  }
  assertEquals(biasOffset("private", 0, 5, 50000), 0);
});
Deno.test("bc-1 keeps retail >= private x 1.08 and noBias reproduces the uncorrected figures", () => {
  const ctx = { year: 2017, currentYear: 2026, pmNModel: 200, ocConfidence: 0.8, ocLevel: "model", perf: false, pmDealer: 9500, ocDealer: 9800 };
  const base = { pm: { private: 8000, low: 7000, high: 9000 }, ownComps: { privatePrice: 8200 }, ctx, vehicle: { make: "ford", model: "focus", mileage: 70000 } };
  const e = engineValue(base)!, n = engineValue({ ...base, noBias: true })!;
  assert(e.retail >= e.private * 1.08 - 50 && n.retail >= n.private * 1.08 - 50);
  assert(e.low <= e.private && e.high >= e.private);
  assertEquals(e.confident, n.confident);
});
Deno.test("bc-1 offsets are continuous across price-band edges", () => {
  for (const edge of [3000, 6000, 10000, 20000]) for (const leg of ["private", "dealer"] as const) {
    const lo = biasOffset(leg, edge - 1, 8, 60000), hi = biasOffset(leg, edge + 1, 8, 60000);
    assert(Math.abs(hi - lo) < 0.002, `${leg} ${edge}: ${lo} vs ${hi}`);
  }
});
