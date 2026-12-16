import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const fn = readFileSync("supabase/functions/trade/index.ts", "utf8");

describe("Trade checkout payment methods", () => {
  it("tries allowed_payment_method_types first, then the old list, then automatic", () => {
    const a = fn.indexOf('"allowed_payment_method_types[0]": "card"');
    const b = fn.indexOf('"payment_method_types[0]": "card"');
    const c = fn.indexOf('["auto", {}]');
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });
  it("no longer sends payment_method_types on every session", () => {
    const common = fn.slice(fn.indexOf("const common"), fn.indexOf("const params"));
    expect(common).not.toMatch(/payment_method_types/);
  });
  it("keeps subscription mode with the joining trial for monthly and payment mode for the day pass", () => {
    expect(fn).toMatch(/mode: "subscription"/);
    expect(fn).toMatch(/"subscription_data\[trial_period_days\]"/);
    expect(fn).toMatch(/mode: "payment"/);
  });
});
