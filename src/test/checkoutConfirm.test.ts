import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { needsReturnUrl } from "@/components/ReportCheckout";

const src = readFileSync("src/components/ReportCheckout.tsx", "utf8");
const server = readFileSync("supabase/functions/create-checkout-session/index.ts", "utf8");

describe("checkout confirm (12 Dec 2026: every Pay tap failed on every device)", () => {
  it("the session is created with return_url, so confirm() must not also pass returnUrl", () => {
    expect(server).toMatch(/return_url:/);
    // The first confirm() call carries only the express-checkout event, never a returnUrl.
    expect(src).toMatch(/await checkout\.confirm\(\{ \.\.\.\(opts as object\) \}\)/);
    expect(src).not.toMatch(/await checkout\.confirm\(\{ returnUrl: returnUrlFor\(valuationId\), \.\.\.\(opts as object\) \}\);\s*\n\s*if \(result\.type === "error"\) \{\s*\n\s*onError/);
  });
  it("only retries with our own returnUrl when Stripe says the session has none", () => {
    expect(needsReturnUrl("You cannot provide `returnUrl` to confirm() when `return_url` was already provided when creating the Checkout Session.")).toBe(false);
    expect(needsReturnUrl("A `returnUrl` is required to confirm() when the Checkout Session has no return_url.")).toBe(true);
    expect(needsReturnUrl("Your card number is incomplete.")).toBe(false);
    expect(needsReturnUrl(undefined)).toBe(false);
  });
  it("logs a non-personal reason with checkout_error", () => {
    expect(src).toMatch(/ev\("checkout_error", detail\)/);
  });
});
