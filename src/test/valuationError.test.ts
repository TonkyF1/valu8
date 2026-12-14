import { describe, expect, it } from "vitest";
import { ValuationError, invokeFailKind, valuationErrorProps } from "@/lib/valuationError";
import { cleanProps } from "@/lib/analytics";
import { lessCertainPriceRange, reportPriceRange, rangeReasonCopy, RANGE_COPY, LESS_CERTAIN, cheapPriceRange } from "../../supabase/functions/_shared/cheapRange";

describe("valuation_error analytics props", () => {
  it("records the stage, a reason code and the HTTP status", () => {
    expect(valuationErrorProps(new ValuationError("x", "analyse_exception", 500), "first")).toEqual({ stage: "first", reason: "analyse_exception", status: 500 });
    expect(valuationErrorProps(new ValuationError("x", "http_403", 403), "refine")).toEqual({ stage: "refine", reason: "http_403", status: 403 });
    expect(valuationErrorProps(new ValuationError("x", "network"), "first")).toEqual({ stage: "first", reason: "network", status: 0 });
  });
  it("never throws on odd errors and keeps a safe, short code", () => {
    expect(valuationErrorProps(new Error("boom"), "first")).toEqual({ stage: "first", reason: "client_error", status: 0 });
    expect(valuationErrorProps(null, "first")).toEqual({ stage: "first", reason: "unknown", status: 0 });
    expect(valuationErrorProps({ status: 502 }, "first").status).toBe(502);
    expect(valuationErrorProps(new ValuationError("x", "Bad Reason! AB12 CDE ".repeat(5), 500), "first").reason).toMatch(/^[a-z0-9_]{1,40}$/);
  });
  it("survives the analytics cleaner (no plate/email, numbers and short strings kept)", () => {
    const p = cleanProps(valuationErrorProps(new ValuationError("x", "http_500", 500), "first"));
    expect(p).toEqual({ stage: "first", reason: "http_500", status: 500 });
  });
  it("classifies invoke failures with no response", () => {
    expect(invokeFailKind({ name: "FunctionsFetchError" })).toBe("network");
    expect(invokeFailKind({ name: "FunctionsRelayError" })).toBe("relay");
    expect(invokeFailKind({ name: "Other" })).toBe("invoke_error");
  });
});

describe("less-certain headline range", () => {
  it("is clearly wider than the normal cheap band and never narrower, for cheap and older cars", () => {
    const r = lessCertainPriceRange(900, 14)!;
    const base = cheapPriceRange(900, 14)!;
    expect(r.rule).toBe(LESS_CERTAIN.RULE);
    expect([base.low, base.high, r.low, r.high]).toEqual([600, 1350, 450, 1750]);
    for (const [p, age] of [[1500, 15], [3000, 12], [4000, 20], [900, 30]] as const) {
      const a = lessCertainPriceRange(p, age)!, b = cheapPriceRange(p, age)!;
      expect(a.low).toBeLessThanOrEqual(b.low); expect(a.high).toBeGreaterThanOrEqual(b.high); expect(a.low).toBeLessThan(p); expect(a.high).toBeGreaterThan(p);
    }
  });
  it("is kept by the report range reader even on a £5,000+ figure, and has its own explanation", () => {
    const r = lessCertainPriceRange(6000, 13)!;
    expect(reportPriceRange({ values: { privateSale: 6000 }, priceRange: r }, 6000)).toMatchObject({ rule: LESS_CERTAIN.RULE, low: r.low, high: r.high });
    expect(rangeReasonCopy(r)).toBe(RANGE_COPY.lessCertain);
  });
});
