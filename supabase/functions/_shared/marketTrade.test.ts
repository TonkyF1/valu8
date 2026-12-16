import { assert, assertEquals, assertAlmostEquals } from "jsr:@std/assert@1";
import { marketTradeAdjustment, applyTradeFactor, interpolate, freshnessOf, fuelKey, tradeMarketLabel, MAX_EFFECT_PCT, type MarketData } from "./marketTrade.ts";
import { MARKET_DATA } from "./marketData.ts";
import { coherentPricing } from "./coherentPricing.ts";
import { tradeFrom } from "./pricing.ts";
import { pricePmBoth } from "./priceModel.ts";

const TODAY = new Date("2026-12-16T12:00:00Z");
const data = (over: Partial<MarketData> = {}): MarketData => ({ ...MARKET_DATA, ...over });

Deno.test("seed data: 3yr car gets Cap HPI's −3.5% against a usual −2%, i.e. −1.5%", () => {
  const r = marketTradeAdjustment({ age: 3, fuel: "Petrol", today: TODAY }, MARKET_DATA);
  assertEquals(r.pct, -1.5); assertEquals(r.factor, 0.985); assert(r.applied); assertEquals(r.freshness, 1);
  assertEquals(marketTradeAdjustment({ age: 1, today: TODAY }, MARKET_DATA).pct, -0.6);
  assertEquals(marketTradeAdjustment({ age: 5, today: TODAY }, MARKET_DATA).pct, -2.6);
  assertEquals(marketTradeAdjustment({ age: 10, today: TODAY }, MARKET_DATA).pct, -3);
});

Deno.test("interpolates between age bands and holds flat outside them", () => {
  assertAlmostEquals(marketTradeAdjustment({ age: 2, today: TODAY }, MARKET_DATA).pct, -1.05, 0.06); // halfway 1y −0.6 and 3y −1.5
  assertAlmostEquals(marketTradeAdjustment({ age: 4, today: TODAY }, MARKET_DATA).pct, -2.05, 0.06); // halfway 3y −1.5 and 5y −2.6
  assertEquals(marketTradeAdjustment({ age: 0, today: TODAY }, MARKET_DATA).pct, -0.6);   // below 1y: 1y figure
  assertEquals(marketTradeAdjustment({ age: 25, today: TODAY }, MARKET_DATA).pct, -3);    // beyond 10y: 10y figure
  assertEquals(interpolate([], 3), null);
  assertAlmostEquals(interpolate([[1, 0], [3, -2]], 2)!, -1);
});

Deno.test("total effect is hard-capped at ±5%, both ways", () => {
  const crash = data({ trade_index_change_mom_pct: { "1y": -20, "3y": -20, "5y": -20, "10y": -20 } });
  const r = marketTradeAdjustment({ age: 3, today: TODAY }, crash);
  assertEquals(r.pct, -MAX_EFFECT_PCT); assert(r.capped); assertEquals(r.factor, 0.95);
  const boom = data({ trade_index_change_mom_pct: { "3y": 15 } });
  assertEquals(marketTradeAdjustment({ age: 3, today: TODAY }, boom).pct, MAX_EFFECT_PCT);
  // the fuel tilt cannot push past the cap either
  const tilt = data({ trade_index_change_mom_pct: { "3y": -6.5 }, trade_index_change_mom_pct_by_fuel: { all: -3.5, diesel: -9 } });
  const d = marketTradeAdjustment({ age: 3, fuel: "Diesel", today: TODAY }, tilt);
  assertEquals(d.fuelPct, -1.5); assertEquals(d.pct, -5);
});

Deno.test("fuel is neutral in the seed data (no fuel-specific trade figures were given)", () => {
  const p = marketTradeAdjustment({ age: 3, fuel: "Petrol", today: TODAY }, MARKET_DATA);
  const d = marketTradeAdjustment({ age: 3, fuel: "Diesel", today: TODAY }, MARKET_DATA);
  const e = marketTradeAdjustment({ age: 3, fuel: "Electric", today: TODAY }, MARKET_DATA);
  assertEquals([p.pct, d.pct, e.pct], [-1.5, -1.5, -1.5]); assertEquals(d.fuelPct, 0);
});

Deno.test("fuel tilt works when fuel-specific trade figures arrive, relative to all fuels, capped ±1.5%", () => {
  const f = data({ trade_index_change_mom_pct_by_fuel: { all: -3.5, diesel: -4.5, ev: -2.5 } });
  assertEquals(marketTradeAdjustment({ age: 3, fuel: "Diesel", today: TODAY }, f).pct, -2.5);
  assertEquals(marketTradeAdjustment({ age: 3, fuel: "Electric", today: TODAY }, f).pct, -0.5);
  assertEquals(marketTradeAdjustment({ age: 3, fuel: "Petrol", today: TODAY }, f).pct, -1.5); // no petrol figure: neutral
});

Deno.test("fades to neutral as the data ages: full to 30 days, nothing at 45", () => {
  assertEquals(freshnessOf("2026-12-16", TODAY), 1);
  assertEquals(freshnessOf("2026-11-17", TODAY), 1);                    // under 30 days
  assertAlmostEquals(freshnessOf("2026-11-09", TODAY), 0.5, 0.05);     // 37.5 days
  assertEquals(freshnessOf("2026-10-31", TODAY), 0);                    // 46 days
  const half = marketTradeAdjustment({ age: 3, today: TODAY }, data({ as_of: "2026-11-09" }));
  assert(half.pct < 0 && half.pct > -1.5, String(half.pct));
  const stale = marketTradeAdjustment({ age: 3, today: TODAY }, data({ as_of: "2026-10-01" }));
  assertEquals([stale.factor, stale.applied], [1, false]);
  assertEquals(marketTradeAdjustment({ age: 3, today: TODAY }, data({ as_of: "not a date" })).factor, 1);
  assertEquals(marketTradeAdjustment({ age: 3, today: TODAY }, data({ as_of: "2027-03-01" })).factor, 1); // future-dated
});

Deno.test("missing or partial data is a no-op", () => {
  assertEquals(marketTradeAdjustment({ age: 3, today: TODAY }, null).factor, 1);
  assertEquals(marketTradeAdjustment({ age: 3, today: TODAY }, undefined).factor, 1);
  assertEquals(marketTradeAdjustment({ age: 3, today: TODAY }, { ...MARKET_DATA, schema: 2 as unknown as 1 }).factor, 1);
  assertEquals(marketTradeAdjustment({ age: 3, today: TODAY }, data({ trade_index_change_mom_pct: {} })).factor, 1);
  assertEquals(marketTradeAdjustment({ age: 3, today: TODAY }, data({ trade_index_typical_mom_pct: {} })).factor, 1);
  assertEquals(marketTradeAdjustment({ age: NaN, today: TODAY }, MARKET_DATA).factor, 1);
});

Deno.test("model movers and risk flags are notes only", () => {
  const y = marketTradeAdjustment({ age: 3, make: "Toyota", model: "Yaris", fuel: "Petrol", today: TODAY }, MARKET_DATA);
  assertEquals(y.pct, -1.5); assert(y.reasons.some((s) => s.includes("Yaris") && s.includes("not applied")));
  const yh = marketTradeAdjustment({ age: 3, make: "Toyota", model: "Yaris", fuel: "Hybrid", today: TODAY }, MARKET_DATA);
  assert(!yh.reasons.some((s) => s.includes("Yaris")), "petrol mover does not match a hybrid");
  const byd = marketTradeAdjustment({ age: 1, make: "BYD", model: "Seal U DM-i", fuel: "Petrol Plug-in Hybrid", today: TODAY }, MARKET_DATA);
  assertEquals(byd.pct, -0.6); assert(byd.reasons.some((s) => s.includes("Chinese-brand")));
  const ev = marketTradeAdjustment({ age: 3, make: "Nissan", model: "Leaf", fuel: "Electric", today: TODAY }, MARKET_DATA);
  assert(ev.reasons.some((s) => s.includes("EV residual risk"))); assertEquals(ev.pct, -1.5);
});

Deno.test("applyTradeFactor keeps trade below the private range and only moves trade", () => {
  assertEquals(applyTradeFactor(10000, 0.985, 11000, 12000), 9850);
  assertEquals(applyTradeFactor(10000, 1, 11000, 12000), 10000);
  assertEquals(applyTradeFactor(10000, 1.05, 10200, 12000), 10150);  // rise limited to privateLow − £50
  assertEquals(applyTradeFactor(10000, 1.05, 10000, 12000), 10000);  // no room: unchanged, never above
  assertEquals(applyTradeFactor(10000, 0.5, 11000, 12000), 9500);    // factor itself clamped to ±5%
  assertEquals(applyTradeFactor(0, 0.98, 1000, 1100), 0);
  assertEquals(applyTradeFactor(850, 0.97, 900, 1000), 800);
});

Deno.test("fuelKey and the user-facing line", () => {
  assertEquals([fuelKey("PETROL"), fuelKey("Diesel"), fuelKey("Electric"), fuelKey("Hybrid Electric"), fuelKey("Petrol Plug-in Hybrid"), fuelKey("")], ["petrol", "diesel", "ev", "hybrid", "hybrid", null]);
  const r = marketTradeAdjustment({ age: 3, today: TODAY }, MARKET_DATA);
  assertEquals(tradeMarketLabel(r, MARKET_DATA), "Part-ex adjusted for December trade prices (Cap HPI)");
  assertEquals(tradeMarketLabel(marketTradeAdjustment({ age: 3, today: TODAY }, null), MARKET_DATA), null);
});

// ---- Replay: before/after part-exchange for real cars, with the server's own pricing steps.
// Saved valuations (registrations left out on purpose) and October harvest replays; the two 3-year-olds have no saved
// valuation on the box, so they are priced with Valu8's own price model (pm path: trade = tradeFrom(retail, private)).
type Case = { label: string; make: string; model: string; year: number; miles: number; fuel: string; P: number; R: number; T: number; L: number; H?: number };
const pm = (make: string, model: string, variant: string, year: number, mileage: number, fuel: string, gearbox: string) => {
  const b = pricePmBoth({ make, model, variant, year, mileage, fuel, gearbox });
  return { P: b.private.price, R: b.dealer.price, T: Math.round(tradeFrom(b.dealer.price, b.private.price) / 50) * 50, L: b.private.low, H: b.private.high };
};
const CASES: Case[] = [
  { label: "3yr petrol (price model)", make: "Ford", model: "Puma", year: 2023, miles: 24000, fuel: "Petrol", ...pm("Ford", "Puma", "1.0 EcoBoost ST-Line", 2023, 24000, "Petrol", "Manual") },
  { label: "3yr diesel (price model)", make: "Volkswagen", model: "Tiguan", year: 2023, miles: 30000, fuel: "Diesel", ...pm("Volkswagen", "Tiguan", "2.0 TDI Life", 2023, 30000, "Diesel", "Automatic") },
  { label: "EV, saved valuation", make: "Nissan", model: "Leaf", year: 2017, miles: 42500, fuel: "Electric", P: 4650, R: 5800, T: 4200, L: 4350 },
  { label: "10yr+ petrol, harvest replay", make: "Audi", model: "RS3", year: 2015, miles: 47000, fuel: "Petrol", P: 23350, R: 30500, T: 21000, L: 20800 },
  { label: "10yr+ diesel, harvest replay", make: "Land Rover", model: "Discovery Sport", year: 2016, miles: 118000, fuel: "Diesel", P: 5550, R: 7600, T: 5000, L: 4850 },
  { label: "cheap old car, saved valuation", make: "Kia", model: "Picanto", year: 2009, miles: 98300, fuel: "Petrol", P: 1000, R: 1500, T: 900, L: 900 },
];

Deno.test("replay: example cars before/after (only trade moves, ordering holds)", () => {
  const rows: string[] = ["| Car | Age | Fuel | Private | Part-ex before | Part-ex after | Change |", "|---|---|---|---|---|---|---|"];
  for (const c of CASES) {
    const before = coherentPricing({ privateSale: c.P, tradeIn: c.T, retail: c.R, privateLow: c.L, privateHigh: c.H ?? null });
    const age = 2026 - c.year;
    const mt = marketTradeAdjustment({ age, fuel: c.fuel, make: c.make, model: c.model, today: TODAY }, MARKET_DATA);
    const after = applyTradeFactor(before.tradeIn, mt.factor, before.privateLow, before.privateSale);
    assert(after <= before.tradeIn, c.label);
    assert(after < before.privateLow, c.label + ": trade stays below the private range");
    assert(after >= Math.round(before.tradeIn * 0.95 / 50) * 50 - 50, c.label + ": within the cap");
    const d = after - before.tradeIn;
    rows.push("| " + c.year + " " + c.make + " " + c.model + " (" + c.label + ") | " + age + "y | " + c.fuel + " | £" + before.privateSale.toLocaleString("en-GB") + " | £" + before.tradeIn.toLocaleString("en-GB") + " | £" + after.toLocaleString("en-GB") + " | " + (d === 0 ? "£0" : "−£" + Math.abs(d).toLocaleString("en-GB")) + " (" + mt.pct + "%) |");
  }
  console.log("\n" + rows.join("\n"));
});
