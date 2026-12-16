import { describe, expect, it, vi } from "vitest";
import {
  tradeAccess, withinLimit, remaining, dayPassWindow, suggestMonthly, joinTrialDays, tradeKindOf, dayPassPaid,
  swapCreditsDue, swapProgress, creditWindow, extendedTrialEnd, proofDeleteDue, ukMonth,
  parseRegInput, parseDealCsv, parseUkDate, csvLine, csvCell, toCsv, DEAL_TEMPLATE_CSV,
  MONTHLY_FAIR_USE, DAY_PASS_VALUATIONS, MAX_SWAP_CREDITS,
} from "../../supabase/functions/_shared/tradePlan";
import { ownerHasTrade } from "../../supabase/functions/_shared/tradePlan";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() }, from: vi.fn(), storage: { from: vi.fn() } } }));

const NOW = new Date("2026-12-16T12:00:00Z");
const h = (n: number) => new Date(NOW.getTime() + n * 3_600_000).toISOString();

describe("Trade entitlements", () => {
  it("no plan means no access", () => {
    expect(tradeAccess({}, NOW)).toEqual({ active: false, plan: null });
    expect(withinLimit(tradeAccess({}, NOW), 0)).toBe(false);
  });

  it("monthly (active or trialing) gives 1,000 per rolling 30 days", () => {
    for (const st of ["active", "trialing"]) {
      const a = tradeAccess({ account: { subscription_status: st, current_period_end: h(24 * 20) } }, NOW);
      expect(a.active && a.plan).toBe("monthly");
      if (a.active) { expect(a.limit).toBe(MONTHLY_FAIR_USE); expect(a.windowStart).toBe(new Date(NOW.getTime() - 30 * 86_400_000).toISOString()); }
    }
  });

  it("cancelled or long-lapsed subscriptions give nothing; past_due keeps a 3-day grace", () => {
    expect(tradeAccess({ account: { subscription_status: "canceled", current_period_end: h(100) } }, NOW).active).toBe(false);
    expect(tradeAccess({ account: { subscription_status: "active", current_period_end: h(-48) } }, NOW).active).toBe(false);
    expect(tradeAccess({ account: { subscription_status: "past_due", current_period_end: h(-48) } }, NOW).active).toBe(true);
    expect(tradeAccess({ account: { subscription_status: "past_due", current_period_end: h(-24 * 4) } }, NOW).active).toBe(false);
    expect(tradeAccess({ account: { subscription_status: "incomplete", current_period_end: h(100) } }, NOW).active).toBe(false);
  });

  it("a day pass lasts 24 hours with 100 valuations counted from its start", () => {
    const pass = dayPassWindow(new Date(h(-2)));
    expect(pass.valuations_limit).toBe(DAY_PASS_VALUATIONS);
    expect(Date.parse(pass.ends_at) - Date.parse(pass.starts_at)).toBe(24 * 3_600_000);
    const a = tradeAccess({ passes: [pass] }, NOW);
    expect(a.active && a.plan).toBe("day_pass");
    if (a.active) { expect(a.limit).toBe(100); expect(a.windowStart).toBe(pass.starts_at); }
    expect(tradeAccess({ passes: [dayPassWindow(new Date(h(-25)))] }, NOW).active).toBe(false);
  });

  it("two live passes add up and count from the earliest", () => {
    const p1 = dayPassWindow(new Date(h(-5))), p2 = dayPassWindow(new Date(h(-1)));
    const a = tradeAccess({ passes: [p2, p1] }, NOW);
    expect(a.active && a.limit).toBe(200);
    if (a.active) { expect(a.windowStart).toBe(p1.starts_at); expect(a.endsAt).toBe(p2.ends_at); }
  });

  it("monthly beats a pass, a credit month counts as monthly limits, admin is unlimited", () => {
    const pass = dayPassWindow(new Date(h(-1)));
    expect(tradeAccess({ account: { subscription_status: "active", current_period_end: h(200) }, passes: [pass] }, NOW).plan).toBe("monthly");
    const c = tradeAccess({ credits: [{ starts_at: h(-24), ends_at: h(24 * 20) }] }, NOW);
    expect(c.active && c.plan).toBe("credit");
    expect(c.active && c.limit).toBe(MONTHLY_FAIR_USE);
    expect(tradeAccess({ credits: [{ starts_at: h(24), ends_at: h(24 * 30) }] }, NOW).active).toBe(false);
    expect(tradeAccess({ isAdmin: true }, NOW).plan).toBe("admin");
  });

  it("limits: the 100th day-pass valuation is allowed, the 101st is not", () => {
    const a = tradeAccess({ passes: [dayPassWindow(new Date(h(-1)))] }, NOW);
    expect(withinLimit(a, 99)).toBe(true);
    expect(withinLimit(a, 100)).toBe(false);
    expect(remaining(a, 37)).toBe(63);
    expect(remaining(a, 140)).toBe(0);
    const m = tradeAccess({ account: { subscription_status: "active", current_period_end: h(100) } }, NOW);
    expect(withinLimit(m, 999)).toBe(true);
    expect(withinLimit(m, 1000)).toBe(false);
  });

  it("first month free only once, and 4+ passes in 30 days suggests monthly", () => {
    expect(joinTrialDays(null)).toBe(30);
    expect(joinTrialDays({ trial_used: false })).toBe(30);
    expect(joinTrialDays({ trial_used: true })).toBe(0);
    const passes = [1, 5, 9, 20].map((d) => ({ starts_at: h(-24 * d) }));
    expect(suggestMonthly(passes, NOW)).toBe(true);
    expect(suggestMonthly(passes.slice(0, 3), NOW)).toBe(false);
    expect(suggestMonthly([...passes.slice(0, 3), { starts_at: h(-24 * 40) }], NOW)).toBe(false);
  });
});

describe("Trade Stripe routing", () => {
  const prices = { monthly: "price_trade_m", dayPass: "price_trade_d" };
  it("routes by our metadata, then by the Trade price ids", () => {
    expect(tradeKindOf({ metadata: { kind: "trade_monthly" } }, prices)).toBe("trade_monthly");
    expect(tradeKindOf({ metadata: { kind: "trade_daypass" } }, {})).toBe("trade_daypass");
    expect(tradeKindOf({ object: "subscription", items: { data: [{ price: { id: "price_trade_m" } }] }, metadata: {} }, prices)).toBe("trade_monthly");
    expect(tradeKindOf({ metadata: { price_id: "price_trade_d" } }, prices)).toBe("trade_daypass");
  });
  it("leaves the £2.99 report and Premium alone, even with Trade prices unset", () => {
    expect(tradeKindOf({ metadata: { kind: "full_report", price_id: "price_1UYCy92Eh7OGTq97k6YAUz9I" } }, prices)).toBeNull();
    expect(tradeKindOf({ items: { data: [{ price: { id: "price_premium" } }] } }, { monthly: null, dayPass: null })).toBeNull();
    expect(tradeKindOf({}, {})).toBeNull();
  });
  it("grants a day pass only when Stripe says paid", () => {
    expect(dayPassPaid({ object: "checkout.session", mode: "payment", payment_status: "paid" })).toBe(true);
    expect(dayPassPaid({ object: "checkout.session", mode: "payment", payment_status: "unpaid" })).toBe(false);
    expect(dayPassPaid({ object: "checkout.session", mode: "subscription", payment_status: "paid" })).toBe(false);
  });
});

describe("Data swap credit rule", () => {
  const deals = (month: string, n: number, status = "verified") => Array.from({ length: n }, (_, i) => ({ submitted_at: month + "-" + String(10 + (i % 15)).padStart(2, "0") + "T12:00:00Z", status }));

  it("10 verified deals sent in a month earn that month; 9 don't", () => {
    expect(swapCreditsDue(deals("2026-11", 10), [])).toEqual(["2026-11"]);
    expect(swapCreditsDue(deals("2026-11", 9), [])).toEqual([]);
  });
  it("pending and rejected deals don't count", () => {
    expect(swapCreditsDue([...deals("2026-11", 9), ...deals("2026-11", 5, "pending"), ...deals("2026-11", 5, "rejected")], [])).toEqual([]);
  });
  it("one credit per month, never twice", () => {
    expect(swapCreditsDue(deals("2026-11", 25), [])).toEqual(["2026-11"]);
    expect(swapCreditsDue(deals("2026-11", 25), [{ month: "2026-11", reason: "data_swap" }])).toEqual([]);
  });
  it("months are UK calendar months (a deal at 00:30 on 1 Dec UK time counts for December)", () => {
    expect(ukMonth("2026-11-30T23:59:00Z")).toBe("2026-11");
    expect(ukMonth("2026-06-30T23:30:00Z")).toBe("2026-07"); // BST
    const lateJune = Array.from({ length: 10 }, () => ({ submitted_at: "2026-06-30T23:30:00Z", status: "verified" }));
    expect(swapCreditsDue(lateJune, [])).toEqual(["2026-07"]);
  });
  it("max six free months in all, oldest first; admin grants don't use them up", () => {
    const many = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08"].flatMap((m) => deals(m, 10));
    expect(swapCreditsDue(many, [])).toEqual(["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"]);
    const had = [{ month: "2026-01", reason: "data_swap" }, { month: "2026-02", reason: "data_swap" }, { month: "admin-x", reason: "admin" }];
    expect(swapCreditsDue(many, had)).toEqual(["2026-03", "2026-04", "2026-05", "2026-06"]);
    const six = Array.from({ length: MAX_SWAP_CREDITS }, (_, i) => ({ month: "2025-0" + (i + 1), reason: "data_swap" }));
    expect(swapCreditsDue(many, six)).toEqual([]);
  });
  it("progress for this month", () => {
    const p = swapProgress([...deals("2026-12", 6), ...deals("2026-12", 3, "pending"), ...deals("2026-11", 10)], [], NOW);
    expect(p).toMatchObject({ month: "2026-12", verified: 6, pending: 3, needed: 4, earned: false, creditsLeft: 6 });
  });
  it("a free month: subscribers' next bill moves a month; others get a month from when access ends", () => {
    const pe = Date.UTC(2026, 11, 20) / 1000;
    expect(new Date(extendedTrialEnd(pe, null) * 1000).toISOString().slice(0, 10)).toBe("2027-01-20");
    expect(new Date(extendedTrialEnd(pe, Date.UTC(2027, 0, 20) / 1000) * 1000).toISOString().slice(0, 10)).toBe("2027-02-20");
    expect(creditWindow(null, NOW)).toEqual({ starts_at: NOW.toISOString(), ends_at: "2027-01-16T12:00:00.000Z" });
    expect(creditWindow("2026-12-20T12:00:00.000Z", NOW).starts_at).toBe("2026-12-20T12:00:00.000Z");
    expect(creditWindow("2026-12-01T00:00:00.000Z", NOW).starts_at).toBe(NOW.toISOString());
  });
  it("proof is deleted 30 days after review, not before", () => {
    expect(proofDeleteDue("2026-11-16T12:00:00Z", NOW)).toBe(true);
    expect(proofDeleteDue("2026-11-17T12:00:00Z", NOW)).toBe(false);
    expect(proofDeleteDue(null, NOW)).toBe(false);
  });
});

describe("Multi-reg input", () => {
  it("one per line, with or without spaces and mileages", () => {
    const r = parseRegInput("AB12 CDE, 112000\nld15xyz\nWV14 KLM 98k\nBD51 SMR 45,000 miles");
    expect(r.regs).toEqual([
      { registration: "AB12CDE", mileage: 112000 },
      { registration: "LD15XYZ", mileage: null },
      { registration: "WV14KLM", mileage: 98000 },
      { registration: "BD51SMR", mileage: 45000 },
    ]);
    expect(r.invalid).toEqual([]);
  });
  it("comma-separated list on one line, duplicates removed, rubbish reported", () => {
    const r = parseRegInput("AB12CDE, LD15XYZ, ab12 cde, hello");
    expect(r.regs.map((x) => x.registration)).toEqual(["AB12CDE", "LD15XYZ"]);
    expect(r.duplicates).toBe(1);
    expect(r.invalid).toEqual(["hello"]);
  });
  it("CSV with a registration column and a mileage column, any order", () => {
    const r = parseRegInput("\uFEFFMake,Reg,Mileage\nBMW,AB12 CDE,\"112,000\"\nAudi,LD15XYZ,\n");
    expect(r.regs).toEqual([{ registration: "AB12CDE", mileage: 112000 }, { registration: "LD15XYZ", mileage: null }]);
  });
  it("keeps the first 50 and says how many were left out", () => {
    const text = Array.from({ length: 60 }, (_, i) => "AB" + String(10 + i).padStart(2, "0") + "CDE").join("\n");
    const r = parseRegInput(text);
    expect(r.regs).toHaveLength(50);
    expect(r.overLimit).toBe(10);
  });
  it("empty input", () => {
    expect(parseRegInput("  \n ")).toEqual({ regs: [], invalid: [], duplicates: 0, overLimit: 0 });
  });
});

describe("Deal CSV", () => {
  const HEAD = "registration,mileage_bought,date_bought,price_paid,bought_from,buyer_fees,prep_costs,date_sold,price_sold,mileage_sold,sold_via,condition_note,proof_file";
  it("the template parses cleanly", () => {
    const p = parseDealCsv(DEAL_TEMPLATE_CSV, NOW);
    expect(p.errors).toEqual([]);
    expect(p.rows[0]).toMatchObject({ registration: "AB12CDE", price_paid: 2450, price_sold: 3495, date_bought: "2026-11-02", date_sold: "2026-11-20", bought_from: "auction", sold_via: "forecourt", buyer_fees: 180, proof_file: "ab12cde-invoices.pdf" });
  });
  it("accepts £ signs, commas, ISO dates, Motorway and part ex wording, blank optionals", () => {
    const p = parseDealCsv(HEAD + "\nLD15 XYZ,\"98,000\",2026-10-01,\"£3,100\",Motorway,,,15/10/26,£4295,98200,Private,,\nWV14KLM,80000,1/9/2026,2000,part ex,0,,2/9/2026,2600,80010,trade,,", NOW);
    expect(p.errors).toEqual([]);
    expect(p.rows[0]).toMatchObject({ registration: "LD15XYZ", mileage_bought: 98000, price_paid: 3100, bought_from: "motorway", date_sold: "2026-10-15", sold_via: "private", buyer_fees: null, prep_costs: null, condition_note: null, proof_file: null });
    expect(p.rows[1]).toMatchObject({ bought_from: "part-ex", buyer_fees: 0 });
  });
  it("reports bad rows by line without saving them", () => {
    const p = parseDealCsv(HEAD + "\nAB12CDE,100000,20/11/2026,2000,auction,,,10/11/2026,3000,99000,forecourt,,\nXX,abc,31/02/2026,0,ebay,,,01/12/2027,,,,,", NOW);
    expect(p.rows).toEqual([]);
    expect(p.errors[0].line).toBe(2);
    expect(p.errors[0].message).toMatch(/date_sold/);
    expect(p.errors[0].message).toMatch(/mileage_sold below/);
    expect(p.errors[1].message).toMatch(/registration.*mileage_bought.*price_paid.*price_sold.*date_bought.*date_sold.*bought_from.*sold_via/);
  });
  it("names missing columns", () => {
    const p = parseDealCsv("registration,price_paid\nAB12CDE,2000", NOW);
    expect(p.missingColumns).toContain("date_sold");
    expect(p.rows).toEqual([]);
  });
  it("UK date order and impossible dates", () => {
    expect(parseUkDate("03/04/2026")).toBe("2026-04-03");
    expect(parseUkDate("31/02/2026")).toBeNull();
    expect(parseUkDate("2026-13-01")).toBeNull();
  });
});

describe("CSV helpers", () => {
  it("splits quoted cells", () => {
    expect(csvLine('a,"b, c","d ""e"""')).toEqual(["a", "b, c", 'd "e"']);
  });
  it("quotes and defuses spreadsheet formulas on export", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(toCsv(["x"], [[null], [5]])).toBe("x\r\n\r\n5\r\n");
  });
});

describe("Premium Report via Trade (shared entitlement path)", () => {
  const fakeDb = (rows: Record<string, unknown>) => ({
    from: (table: string) => {
      const q: any = { select: () => q, eq: () => q, gte: () => q, maybeSingle: async () => ({ data: rows[table] ?? null }), then: (ok: any) => ok({ data: rows[table] ?? [] }) };
      return q;
    },
  }) as any;
  const future = new Date(Date.now() + 10 * 86_400_000).toISOString();
  it("unlocks a valuation whose owner has live Trade access", async () => {
    expect(await ownerHasTrade(fakeDb({ valuations: { user_id: "u1" }, trade_accounts: { subscription_status: "active", current_period_end: future } }), "x")).toBe(true);
    expect(await ownerHasTrade(fakeDb({ valuations: { user_id: "u1" }, trade_passes: [{ starts_at: new Date(Date.now() - 3600_000).toISOString(), ends_at: future }] }), "x")).toBe(true);
  });
  it("not for guests, lapsed members or read errors", async () => {
    expect(await ownerHasTrade(fakeDb({ valuations: { user_id: null } }), "x")).toBe(false);
    expect(await ownerHasTrade(fakeDb({ valuations: { user_id: "u1" }, trade_accounts: { subscription_status: "canceled", current_period_end: future } }), "x")).toBe(false);
    expect(await ownerHasTrade({ from: () => { throw new Error("db down"); } } as any, "x")).toBe(false);
  });
});
