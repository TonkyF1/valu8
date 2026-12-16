import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  accuracyPct, creditBlock, creditExpiry, dvlaShowsSale, estimateFor, initialStatus, normReg, proofDue, proofPath, publicStatus,
  saleFlags, validateSale, withinDvlaWindow, MAX_CREDITS_PER_YEAR, TRADER_VALUATIONS_30D,
} from "./soldIt.ts";
import { dvlaCheckEnabled } from "./dvlaKeeper.ts";
import { buildCreditEmail, buildSoldItEmail, SOLD_IT_TERMS } from "./emailTemplates.ts";
import { FROM, REPLY_TO } from "./email.ts";

const NOW = Date.parse("2026-12-16T12:00:00Z");
const VALUED = "2026-11-20T09:30:00Z";

Deno.test("validateSale: cleans price, takes a month or a day, needs a buyer type", () => {
  assertEquals(validateSale({ salePrice: "£8,250.40", soldOn: "2026-12", soldTo: "private" }, VALUED, NOW),
    { ok: true, value: { salePrice: 8250, soldOn: "2026-12-01", soldTo: "private" } });
  assertEquals(validateSale({ salePrice: 5000, soldOn: "2026-11-25", soldTo: "buying_service" }, VALUED, NOW).ok, true);
  assertEquals(validateSale({ salePrice: 5000, soldTo: "dealer" }, VALUED, NOW).ok, true); // month optional
  for (const p of ["", "0", "-5", "abc", "5000000"]) assertEquals(validateSale({ salePrice: p, soldTo: "private" }, VALUED, NOW).ok, false);
  assertEquals(validateSale({ salePrice: 5000, soldTo: "auction" }, VALUED, NOW).ok, false);
  assertEquals(validateSale({ salePrice: 5000 }, VALUED, NOW).ok, false);
});

Deno.test("validateSale: never before the valuation, never in the future", () => {
  assertEquals(validateSale({ salePrice: 5000, soldOn: "2026-10", soldTo: "private" }, VALUED, NOW).ok, false);
  assertEquals(validateSale({ salePrice: 5000, soldOn: "2026-11-19", soldTo: "private" }, VALUED, NOW).ok, false);
  assertEquals(validateSale({ salePrice: 5000, soldOn: "2026-11", soldTo: "private" }, VALUED, NOW).ok, true); // same month is fine
  assertEquals(validateSale({ salePrice: 5000, soldOn: "2027-01", soldTo: "private" }, VALUED, NOW).ok, false);
  assertEquals(validateSale({ salePrice: 5000, soldOn: "01/12/2026", soldTo: "private" }, VALUED, NOW).ok, false);
});

Deno.test("estimateFor: private vs private estimate, trade-type sales vs part-ex", () => {
  assertEquals(estimateFor("private", { privateSale: 9000, tradeIn: 7000 }), { estimate: 9000, basis: "private" });
  for (const s of ["dealer", "part_ex", "buying_service"] as const) assertEquals(estimateFor(s, { privateSale: 9000, tradeIn: 7000 }), { estimate: 7000, basis: "trade" });
  assertEquals(estimateFor("dealer", { privateSale: 9000, tradeIn: null }).estimate, null);
});

Deno.test("saleFlags + accuracy: outliers beyond 40%-160% need proof", () => {
  const s = (p: number) => ({ salePrice: p, soldOn: "2026-12-01", soldTo: "private" as const });
  assertEquals(saleFlags(s(9000), 10000), []);
  assertEquals(saleFlags(s(3900), 10000), ["price_outlier"]);
  assertEquals(saleFlags(s(16100), 10000), ["price_outlier"]);
  assertEquals(saleFlags({ ...s(9000), soldOn: null }, null), ["no_estimate", "no_date"]);
  assertEquals(accuracyPct(8250, 8600), -4.1);
  assertEquals(accuracyPct(8250, null), null);
});

Deno.test("creditBlock: owner, trader volume, one per car, yearly cap", () => {
  const ok = { hasOwner: true, carAlreadyRewarded: false, creditsLast365: 0, valuationsLast30: 2 };
  assertEquals(creditBlock(ok), null);
  assertEquals(creditBlock({ ...ok, hasOwner: false }), "no_owner");
  assertEquals(creditBlock({ ...ok, valuationsLast30: TRADER_VALUATIONS_30D + 1 }), "trader");
  assertEquals(creditBlock({ ...ok, valuationsLast30: TRADER_VALUATIONS_30D }), null);
  assertEquals(creditBlock({ ...ok, carAlreadyRewarded: true }), "car_already_rewarded");
  assertEquals(creditBlock({ ...ok, creditsLast365: MAX_CREDITS_PER_YEAR }), "yearly_cap");
});

Deno.test("initialStatus: credits only after verification; DVLA path only when switched on and not an outlier", () => {
  assertEquals(initialStatus({ block: null, dvlaOn: false, flags: [], proofComing: false }), "needs_proof");
  assertEquals(initialStatus({ block: null, dvlaOn: true, flags: [], proofComing: false }), "pending_dvla");
  assertEquals(initialStatus({ block: null, dvlaOn: true, flags: ["price_outlier"], proofComing: false }), "needs_proof");
  assertEquals(initialStatus({ block: null, dvlaOn: false, flags: [], proofComing: true }), "needs_proof");
  assertEquals(initialStatus({ block: "trader", dvlaOn: true, flags: [], proofComing: true }), "not_eligible");
  assertEquals(publicStatus("pending_review"), "checking");
  assertEquals(publicStatus("pending_dvla"), "checking");
});

Deno.test("dvlaShowsSale: a V5C issued after the valuation day means a keeper change", () => {
  assert(dvlaShowsSale("2026-12-02", VALUED));
  assert(!dvlaShowsSale("2026-11-20", VALUED)); // same day is not proof
  assert(!dvlaShowsSale("2019-03-01", VALUED));
  assert(!dvlaShowsSale(null, VALUED));
  assert(!dvlaShowsSale("garbage", VALUED));
  assert(withinDvlaWindow("2026-11-01T00:00:00Z", NOW));
  assert(!withinDvlaWindow("2026-09-01T00:00:00Z", NOW));
});

Deno.test("DVLA check is off unless flag AND key are set", () => {
  assert(!dvlaCheckEnabled(() => undefined));
  assert(!dvlaCheckEnabled((k) => (k === "SOLD_IT_DVLA_CHECK" ? "on" : undefined)));
  assert(!dvlaCheckEnabled((k) => (k === "DVLA_VES_API_KEY" ? "x" : undefined)));
  assert(dvlaCheckEnabled((k) => (k === "SOLD_IT_DVLA_CHECK" ? "on" : "x")));
});

Deno.test("proofs: allowed types only, 30-day deletion, 12-month credit", () => {
  assertEquals(proofPath("v1", "image/jpeg", "r"), "v1/r.jpg");
  assertEquals(proofPath("v1", "application/pdf", "r"), "v1/r.pdf");
  assertEquals(proofPath("v1", "text/html", "r"), null);
  assert(proofDue("2026-11-10T00:00:00Z", NOW));
  assert(!proofDue("2026-12-10T00:00:00Z", NOW));
  assertEquals(creditExpiry(NOW).slice(0, 10), "2027-12-16");
  assertEquals(normReg(" bd67 usj "), "BD67USJ");
});

Deno.test("emails: Sold it? asks carry the conditions, unsubscribe and the right sender", async () => {
  if (!Deno.env.get("EMAIL_UNSUB_SECRET")) Deno.env.set("EMAIL_UNSUB_SECRET", "test-only-secret");
  assertEquals(FROM, "Valu8 <reports@notify.valu8.uk>");
  assertEquals(REPLY_TO, "hello@valu8.uk");
  const item = { id: "abc", make: "Volkswagen", model: "Golf", year: 2018, mileage: 52000, report: { values: { privateSale: 11250, dealerTradeIn: 9000 } } };
  const e1 = await buildSoldItEmail(item, "https://valu8.uk/unsubscribe?token=x", 1);
  assertEquals(e1.subject, "Sold your Volkswagen Golf? Your next Premium is on us");
  assert(e1.text.includes("Three weeks ago you valued your 2018 Volkswagen Golf at £11,250."));
  assert(e1.text.includes(SOLD_IT_TERMS) && e1.html.includes("unsubscribe"));
  assert(!/more accurate/i.test(e1.text));
  const e2 = await buildSoldItEmail(item, "https://u", 2);
  assertEquals(e2.subject, "Any luck with the Golf?");
  assert(e2.text.includes(SOLD_IT_TERMS));
  const c = buildCreditEmail({ expiresAt: "2027-12-16T12:00:00Z", unsubscribe: "https://u" });
  assert(c.text.includes("until 16/12/2027") && c.subject === "Your free Premium Report is ready");
});
