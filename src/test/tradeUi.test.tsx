import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() }, from: vi.fn(), storage: { from: vi.fn() }, auth: { onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })), getSession: vi.fn(async () => ({ data: { session: null } })) } } }));
import { runBatch, TradeError, watchChange, proofObjectName, type TradeResult } from "@/lib/trade/api";
import { resultsCsv } from "@/lib/trade/results";
import { buyerSheet, buyerPdfFilename } from "@/lib/trade/buyerPdf";

const car: TradeResult = { registration: "AB12CDE", state: "done", year: 2014, make: "BMW", model: "3 Series", fuelType: "Diesel", mileage: 112000, mileageSource: "mot", privateSale: 4950, privateLow: 4600, privateHigh: 5300, dealerRetail: 6450, tradeValue: 3700 };

describe("Trade multi-reg batch", () => {
  it("values every reg and reports each row", async () => {
    const seen: string[] = [];
    await runBatch([{ registration: "A1AAA", mileage: null }, { registration: "B2BBB", mileage: 5 }], (i, r) => { if (r.state === "done") seen.push(r.registration); }, 2, async (reg) => ({ registration: reg, state: "done", privateSale: 1 }));
    expect(seen.sort()).toEqual(["A1AAA", "B2BBB"]);
  });
  it("stops the batch when the plan says no", async () => {
    let calls = 0;
    const items = Array.from({ length: 10 }, (_, i) => ({ registration: "AB" + (10 + i) + "CDE", mileage: null }));
    await expect(runBatch(items, () => undefined, 1, async () => { calls++; throw new TradeError("limit", "trade_limit", 429); })).rejects.toMatchObject({ code: "trade_limit" });
    expect(calls).toBe(1);
  });
  it("a single failed car doesn't stop the rest", async () => {
    const states: string[] = [];
    await runBatch([{ registration: "A1AAA", mileage: null }, { registration: "B2BBB", mileage: null }], (i, r) => { if (r.state !== "working") states.push(r.state); }, 1, async (reg) => { if (reg === "A1AAA") throw new Error("x"); return { registration: reg, state: "done" }; });
    expect(states).toEqual(["error", "done"]);
  });
});

describe("Trade exports", () => {
  it("results CSV has every figure and the mileage source", () => {
    const csv = resultsCsv([car, { registration: "XX99XXX", state: "unpriced", error: "Needs a full valuation" }]);
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toBe("registration,year,make,model,mileage,mileage_source,private_sale,private_low,private_high,dealer_retail,trade_part_ex,status");
    expect(lines[1]).toBe("AB12CDE,2014,BMW,3 Series,112000,last MOT,4950,4600,5300,6450,3700,priced");
    expect(lines[2]).toContain("Needs a full valuation");
  });
  it("the buyer PDF shows market figures and never the trade figure", () => {
    const s = buyerSheet(car, 5995, new Date("2026-12-16T12:00:00Z"));
    expect(s.title).toBe("2014 BMW 3 Series");
    expect(s.reg).toBe("AB12 CDE");
    expect(s.headline).toBe("£4,950");
    expect(s.range).toBe("£4,600 to £5,300");
    expect(s.retail).toBe("£6,450");
    expect(s.asking).toBe("£5,995");
    expect(s.askingNote).toMatch(/£455 under/);
    expect(JSON.stringify(s)).not.toContain("3,700");
    expect(buyerSheet(car).asking).toBeNull();
    expect(buyerPdfFilename(car)).toBe("valu8-ab12cde-bmw-3-series.pdf");
  });
  it("watchlist change since last look", () => {
    expect(watchChange({ private_value: 5100, prev_private_value: 4950 })).toEqual({ diff: 150, pct: 3 });
    expect(watchChange({ private_value: 4800, prev_private_value: null })).toBeNull();
  });
  it("proof files get safe storage names", () => {
    expect(proofObjectName("AB12 CDE Invoice (1).PDF")).toBe("ab12-cde-invoice-1.pdf");
    expect(proofObjectName("../../x")).not.toMatch(/\/|\.\./);
  });
});
