import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { discardOdometerOutliers } from "./motOdometer.ts";
import { motSignals } from "./motSignals.ts";
import { reconcileMileage } from "./pricing.ts";

const e = (date: string, mileage: number, result = "Pass") => ({ date, mileage, result });
const maxMiles = (xs: { mileage?: number | null }[]) => xs.reduce((m, x) => Math.max(m, Number(x.mileage) || 0), 0);

// Real MOT history of HK53HRE (BMW Z4), newest first: 2012-01-27 reads 646,622 one day after 64,662.
const Z4 = [e("2023-12-15", 104053), e("2022-04-08", 102417), e("2021-03-04", 99416), e("2020-02-19", 96100), e("2019-03-08", 92246),
  e("2018-03-09", 88010), e("2017-03-07", 84323), e("2016-03-12", 83221), e("2015-02-13", 79641), e("2014-02-03", 76285),
  e("2013-02-02", 73250), e("2012-01-27", 646622), e("2012-01-26", 64662, "Fail"), e("2011-01-31", 54176), e("2010-01-18", 39071)];

Deno.test("Z4 646,622 typo is discarded, so the car is priced on 104k not 646k", () => {
  const r = discardOdometerOutliers(Z4);
  assertEquals(r.discarded, [{ date: "2012-01-27", mileage: 646622, reason: "spike" }]);
  assertEquals(maxMiles(Z4), 646622);
  assertEquals(maxMiles(r.entries), 104053);
  assertEquals(r.entries.length, Z4.length);
  assertEquals(motSignals(r.entries as any, { year: 2003 })!.mileageAnomaly, false);
  assertEquals(motSignals(Z4 as any, { year: 2003 })!.mileageAnomaly, true);
  assertEquals(reconcileMileage(114000, maxMiles(r.entries)).status, "ok");
  assertEquals(reconcileMileage(114000, maxMiles(Z4)).status, "clocking"); // the bug: priced on 646,622 and flagged as clocking
});

Deno.test("NJ12WGM 68,037 between 33,423 and 40,085 is discarded", () => {
  const h = [e("2026-04-02", 93299), e("2025-03-15", 89941), e("2024-11-11", 87133), e("2023-10-18", 83722), e("2021-02-20", 65313), e("2020-03-02", 50397),
    e("2019-01-29", 46288), e("2018-03-01", 40085), e("2017-02-09", 68037), e("2017-02-09", 33423, "Fail"), e("2016-02-09", 25563), e("2015-02-18", 18649)];
  const r = discardOdometerOutliers(h);
  assertEquals(r.discarded.map((d) => d.mileage), [68037]);
  assertEquals(motSignals(r.entries as any, { year: 2012 })!.mileageAnomaly, false);
});

Deno.test("a dip typo (10,405 for 104,053) is discarded", () => {
  const r = discardOdometerOutliers([e("2024-03-01", 108000), e("2023-03-01", 10405), e("2022-03-01", 102000), e("2021-03-01", 96000)]);
  assertEquals(r.discarded.map((d) => [d.mileage, d.reason]), [[10405, "dip"]]);
});

Deno.test("a genuine rollback (later readings stay low) is NOT discarded", () => {
  const h = [e("2025-03-01", 41000), e("2024-03-01", 36000), e("2023-03-01", 90000), e("2022-03-01", 84000), e("2021-03-01", 77000)];
  const r = discardOdometerOutliers(h);
  assertEquals(r.discarded, []);
  assertEquals(motSignals(r.entries as any, { year: 2015 })!.mileageAnomaly, true);
});

Deno.test("clean history untouched; newest-reading implausible jump discarded; normal jump kept", () => {
  const clean = [e("2025-03-01", 90000), e("2024-03-01", 82000), e("2023-03-01", 74000)];
  assertEquals(discardOdometerOutliers(clean).discarded, []);
  assertEquals(discardOdometerOutliers(clean).entries, clean);
  assertEquals(discardOdometerOutliers([e("2025-03-01", 950000), e("2024-03-01", 82000), e("2023-03-01", 74000)]).discarded.map((d) => d.reason), ["implausible_jump"]);
  assertEquals(discardOdometerOutliers([e("2025-03-01", 130000), e("2024-03-01", 82000)]).discarded, []); // 48k in a year: high but possible
  assertEquals(discardOdometerOutliers([]).discarded, []);
});
