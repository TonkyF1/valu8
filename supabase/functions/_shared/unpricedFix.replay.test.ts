// Replays the four plates from the unpriced-car investigation through the new guards, using the figures saved with the real
// valuations (MOT history, pm / own-comps / ensemble shadows) so nothing is charged, called or written to the live data.
// What was NOT saved with those rows is the raw AI price (debug-only), so the AI side is tested at several values.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { sanityVerdict, enginesAgree } from "./variantGuard.ts";
import { unpricedReason } from "./unpricedReason.ts";
import { discardOdometerOutliers } from "./motOdometer.ts";
import { reconcileMileage } from "./pricing.ts";
import { pricePm } from "./priceModel.ts";
import { lessCertainPriceRange, cheapPriceRange, reportPriceRange, LESS_CERTAIN, rangeReasonCopy, RANGE_COPY } from "./cheapRange.ts";

const e = (date: string, mileage: number, result = "Pass") => ({ date, mileage, result });

Deno.test("NJ12WGM 2012 Astra GTC 1.4: engines agree at about £900-£1,100, AI far off -> priced with a wider range, not refused", () => {
  // saved: pmWithMot 900, own-comps 1,100 (172 model-level adverts), shown 900, ensemble disagreement 0.2
  const base = { shown: 900, disagreement: 0.2, engines: { pm: 900, oc: 1100 }, ageYears: 14 };
  for (const ai of [2300, 2800, 3600]) {
    const old = { shown: 900, aiPrivate: ai, disagreement: 0.2 };          // what the code passed before: no engines
    assertEquals(sanityVerdict(old).verdict, "unavailable", "before: refused at AI " + ai);
    const v = sanityVerdict({ ...base, aiPrivate: ai });
    assertEquals(v.verdict, "lessCertain"); assert(v.codes.includes("engines_agree_override")); assertEquals(v.rangePad, 0.3);
  }
  // prose-only refusal (AI wrote "£2,500" in its text against a £900 price)
  assertEquals(sanityVerdict({ ...base, aiPrivate: 1000, proseRatio: 2.8 }).verdict, "lessCertain");
  // still refuses when the AI is absurdly far off (beyond 5x), so the override is bounded
  assertEquals(sanityVerdict({ ...base, aiPrivate: 6000 }).verdict, "unavailable");
  const r = lessCertainPriceRange(900, 14)!;
  assertEquals(r.rule, LESS_CERTAIN.RULE); assertEquals([r.low, r.high], [450, 1750]);
  assertEquals([cheapPriceRange(900, 14)!.low, cheapPriceRange(900, 14)!.high], [600, 1350]);
  assert(r.low < 600 && r.high > 1350, "clearly wider than the normal cheap band for the same car");
  assertEquals(reportPriceRange({ values: { privateSale: 900 }, priceRange: r }, 900)!.rule, LESS_CERTAIN.RULE);
  assertEquals(rangeReasonCopy(r), RANGE_COPY.lessCertain);
  console.log("NJ12WGM headline range:", JSON.stringify(r));
});

Deno.test("M16MTA 1995 BMW 525 TDS: AI ~£9,850, model £2,400, comps £700 -> still refused", () => {
  // saved: pm 2,400 (2,100 with MOT), own-comps 700 (318 adverts, confidence 0.01), ensemble disagreement 3.17
  for (const shown of [2100, 2400, 9850]) {
    for (const ai of [9850, 12000]) {
      const v = sanityVerdict({ shown, aiPrivate: ai, disagreement: 3.17, engines: { pm: 2100, oc: 700 }, ageYears: 31 });
      assert(v.verdict !== "ok", "shown " + shown);
      if (v.verdict === "unavailable") assert(!v.codes.includes("engines_agree_override"));
    }
  }
  assertEquals(sanityVerdict({ shown: 2400, aiPrivate: 9850, disagreement: 3.17, engines: { pm: 2100, oc: 700 }, ageYears: 31 }).verdict, "unavailable");
  assertEquals(enginesAgree({ shown: 2400, engines: { pm: 2100, oc: 700 }, ageYears: 31 }), false);
  // 0.2x..5x AI bound and pm/oc spread both have to hold, so a 3.4x pm/oc split can't be waved through
  assertEquals(sanityVerdict({ shown: 700, aiPrivate: 9850, engines: { pm: 2100, oc: 700 }, ageYears: 31 }).verdict, "unavailable");
});

Deno.test("performance mismatch is never overridden, even if engines agree", () => {
  assertEquals(sanityVerdict({ shown: 900, aiPrivate: 2800, perfMismatch: true, engines: { pm: 900, oc: 1000 }, ageYears: 14 }).verdict, "unavailable");
});

Deno.test("expensive young car: engines agreeing does not override (override is for cheap/older cars only)", () => {
  assertEquals(sanityVerdict({ shown: 21000, aiPrivate: 60000, engines: { pm: 21000, oc: 21500 }, ageYears: 3 }).verdict, "unavailable");
  assertEquals(sanityVerdict({ shown: 21000, aiPrivate: 60000, engines: { pm: 21000, oc: 21500 }, ageYears: 15 }).verdict, "unavailable"); // 15y but £21k: not a cheap/older-cheap car, so no override
  assertEquals(sanityVerdict({ shown: 8000, aiPrivate: 20000, engines: { pm: 8000, oc: 8500 }, ageYears: 15 }).verdict, "lessCertain"); // 15y and under £10k: override applies
});

Deno.test("reason codes are always returned with the verdict", () => {
  const ok = sanityVerdict({ shown: 5450, aiPrivate: 7900, disagreement: 0.08 });
  assertEquals([ok.verdict, ok.codes], ["ok", []]);
  assertEquals(sanityVerdict({ shown: 6100, disagreement: 0.74 }).codes, ["sources_disagree"]);
  assertEquals(sanityVerdict({ shown: 6100, aiPrivate: 24000, disagreement: 0.74 }).codes, ["ai_extreme"]);
  assertEquals(sanityVerdict({ shown: 6100, aiPrivate: 12000 }).codes, ["ai_wide"]);
});

Deno.test("HK53HRE BMW Z4 2003: the 646,622 MOT typo no longer sets the priced mileage or the clocking flag", () => {
  const mot = [e("2023-12-15", 104053), e("2022-04-08", 102417), e("2021-03-04", 99416), e("2020-02-19", 96100), e("2019-03-08", 92246),
    e("2018-03-09", 88010), e("2017-03-07", 84323), e("2016-03-12", 83221), e("2015-02-13", 79641), e("2014-02-03", 76285), e("2013-02-02", 73250),
    e("2012-01-27", 646622), e("2012-01-26", 64662, "Fail"), e("2011-01-31", 54176), e("2010-01-18", 39071), e("2008-10-01", 19623), e("2006-10-09", 14258)];
  const maxOf = (xs: { mileage: number }[]) => xs.reduce((m, x) => Math.max(m, x.mileage || 0), 0);
  const declared = 114000;
  const before = reconcileMileage(declared, maxOf(mot));
  const clean = discardOdometerOutliers(mot);
  const after = reconcileMileage(declared, maxOf(clean.entries));
  assertEquals([before.status, before.miles], ["clocking", 646622]);
  assertEquals([after.status, after.miles], ["ok", 114000]);
  assertEquals(clean.discarded.length, 1);
  const car = { make: "BMW", model: "Z4", variant: "2.5i", year: 2003, fuel: "Petrol", gearbox: "Manual", engine_cc: 2494, seller: "private" as const };
  const pBefore = pricePm({ ...car, mileage: before.miles }).price, pAfter = pricePm({ ...car, mileage: after.miles }).price;
  console.log("Z4 trained-model price: £" + pBefore + " at 646,622 mi -> £" + pAfter + " at 114,000 mi");
  assert(pAfter > pBefore * 1.3, "pricing on the real mileage is materially higher");
});

Deno.test("BK57FXZ 2007 Suzuki Jimny: reason names the real problem, not generic disagreement", () => {
  const none = unpricedReason({ nLive: 0, nOwn: 0 });
  assertEquals(none.code, "no_comparable_adverts"); assert(/any comparable adverts/.test(none.message)); assert(!/disagree too much/.test(none.message));
  const thin = unpricedReason({ nLive: 0, nOwn: 16 });                 // what was saved for the Jimny: no live adverts, 16 in our records
  assertEquals(thin.code, "thin_comparable_adverts"); assert(/no live adverts/.test(thin.message) && /16 comparable adverts/.test(thin.message)); assert(!/disagree too much/.test(thin.message));
  assertEquals(unpricedReason({ nLive: 0, nOwn: 1 }).message.includes("only 1 comparable advert in"), true);
  const rich = unpricedReason({ nLive: 0, nOwn: 318 });                // M16MTA had 318 own adverts: genuine disagreement keeps the old wording
  assertEquals(rich.code, "sources_disagree"); assert(/disagree too much/.test(rich.message));
  console.log("Jimny (0 live / 16 own):", thin.message);
  console.log("0 adverts:", none.message);
});
