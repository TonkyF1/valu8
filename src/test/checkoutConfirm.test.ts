import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { needsReturnUrl } from "@/components/ReportCheckout";
import { allowlistCheckoutErrorProps, checkoutErrorCategory, checkoutErrorProps, checkoutStartErrorProps, confirmCheckout } from "@/lib/checkoutConfirm";
import { cleanProps } from "@/lib/analytics";
import { stripeLogText } from "../../supabase/functions/_shared/checkoutReuse";

const src = readFileSync("src/components/ReportCheckout.tsx", "utf8");
const lib = readFileSync("src/lib/checkoutConfirm.ts", "utf8");
const server = readFileSync("supabase/functions/create-checkout-session/index.ts", "utf8");

// Exact wording thrown by Stripe.js (release "endive", custom-checkout chunk), read on 15 Dec 2026.
const CONFLICT = "You cannot provide `returnUrl` to confirm() when `return_url` was already provided when creating the Checkout Session.";
const MISSING = "You must provide a `returnUrl` on confirm() or `return_url` when initializing the Checkout Session.";
const INVALID = "Invalid `returnUrl`: /valuation/1. You must provide an absolute URL, such as one beginning with https.";
const RETURN_URL = "https://valu8.uk/valuation/abc?session_id={CHECKOUT_SESSION_ID}&intent=selling";
const returnUrl = () => RETURN_URL;
const CATEGORIES = ["return_url_conflict", "return_url_missing", "return_url_invalid", "declined", "card_expired", "authentication", "incomplete_form", "email", "session_closed", "network", "other"];
const WALLET_EVENT = { expressPaymentType: "apple_pay", paymentFailed: vi.fn() };

describe("checkout confirm (12 Dec 2026: every Pay tap failed on every device)", () => {
  it("the session is created with return_url, so the page never passes returnUrl on the first confirm()", () => {
    expect(server).toMatch(/return_url:/);
    // The only confirm() call site goes through confirmCheckout, whose first attempt has no returnUrl.
    expect(src).not.toMatch(/checkout\.confirm\(/);
    expect(src).toMatch(/await confirmCheckout\(checkout, /);
    expect(lib.match(/checkout\.confirm\(/g)).toHaveLength(1);
  });

  it("card: one confirm() with no returnUrl, and success is reported", async () => {
    const confirm = vi.fn().mockResolvedValue({ type: "success", session: {} });
    await expect(confirmCheckout({ confirm }, { returnUrl })).resolves.toEqual({ ok: true });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith({});
  });

  it.each(["apple_pay", "google_pay"])("%s: the wallet event is passed through, still with no returnUrl", async (expressPaymentType) => {
    const event = { expressPaymentType, paymentFailed: vi.fn() };
    const confirm = vi.fn().mockResolvedValue({ type: "success", session: {} });
    await expect(confirmCheckout({ confirm }, { expressCheckoutConfirmEvent: event, returnUrl })).resolves.toEqual({ ok: true });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith({ expressCheckoutConfirmEvent: event });
    expect(confirm.mock.calls[0][0].expressCheckoutConfirmEvent).toBe(event);
    // Stripe.js fails the wallet sheet itself when confirm errors; we must not also do it.
    expect(event.paymentFailed).not.toHaveBeenCalled();
  });

  it("a fake Stripe that enforces the real rule accepts our call for a session that has return_url", async () => {
    // Mirrors Stripe.js: session return_url + confirm returnUrl => throws; neither => throws.
    const stripeLike = (sessionReturnUrl: string | null) => ({
      confirm: vi.fn(async (args?: { returnUrl?: string }) => {
        if (sessionReturnUrl && args?.returnUrl) throw Object.assign(new Error(CONFLICT), { name: "IntegrationError" });
        if (!sessionReturnUrl && !args?.returnUrl) throw Object.assign(new Error(MISSING), { name: "IntegrationError" });
        return { type: "success", session: {} };
      }),
    });
    const withUrl = stripeLike(RETURN_URL);
    await expect(confirmCheckout(withUrl, { returnUrl })).resolves.toEqual({ ok: true });
    expect(withUrl.confirm).toHaveBeenCalledTimes(1);
    await expect(confirmCheckout(stripeLike(RETURN_URL), { expressCheckoutConfirmEvent: WALLET_EVENT, returnUrl })).resolves.toEqual({ ok: true });
    // The old call (returnUrl on a session that has one) is what failed every time.
    await expect(withUrl.confirm({ returnUrl: RETURN_URL })).rejects.toThrow(/cannot provide/i);
    // A session with no return_url: one retry, with ours.
    const without = stripeLike(null);
    await expect(confirmCheckout(without, { expressCheckoutConfirmEvent: WALLET_EVENT, returnUrl })).resolves.toEqual({ ok: true });
    expect(without.confirm.mock.calls).toEqual([[{ expressCheckoutConfirmEvent: WALLET_EVENT }], [{ expressCheckoutConfirmEvent: WALLET_EVENT, returnUrl: RETURN_URL }]]);
  });

  it("only retries with our own returnUrl when Stripe says the session has none", () => {
    expect(needsReturnUrl(MISSING)).toBe(true);
    expect(needsReturnUrl("A `returnUrl` is required to confirm() when the Checkout Session has no return_url.")).toBe(true);
    expect(needsReturnUrl(CONFLICT)).toBe(false);
    expect(needsReturnUrl(INVALID)).toBe(false);
    expect(needsReturnUrl("You cannot provide `return_url` when approving the attempt to pay for the Checkout Session if you already provided `returnUrl` in confirm() or `return_url` when initializing the Checkout Session.")).toBe(false);
    expect(needsReturnUrl("Your card number is incomplete.")).toBe(false);
    expect(needsReturnUrl(undefined)).toBe(false);
  });

  it("the missing-return-url retry works whether Stripe throws or returns the error, and happens once", async () => {
    const thrown = vi.fn().mockRejectedValueOnce(new Error(MISSING)).mockResolvedValue({ type: "success" });
    await expect(confirmCheckout({ confirm: thrown }, { returnUrl })).resolves.toEqual({ ok: true });
    expect(thrown.mock.calls).toEqual([[{}], [{ returnUrl: RETURN_URL }]]);

    const returned = vi.fn().mockResolvedValue({ type: "error", error: { message: MISSING, code: null } });
    const out = await confirmCheckout({ confirm: returned }, { returnUrl });
    expect(returned).toHaveBeenCalledTimes(2);
    expect(out).toMatchObject({ ok: false, props: { phase: "card_confirm", category: "return_url_missing", retried: true } });
  });

  it.each([
    ["the session already has a return address", () => Promise.reject(new Error(CONFLICT))],
    ["the return address is invalid", () => Promise.reject(new Error(INVALID))],
    ["the card is declined", () => Promise.resolve({ type: "error", error: { message: "Your card was declined.", code: "paymentFailed", paymentFailed: { declineCode: "insufficient_funds" } } })],
    ["the card number is incomplete", () => Promise.resolve({ type: "error", error: { message: "Your card number is incomplete.", code: null } })],
    ["the network drops", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("no retry when %s", async (_name, impl) => {
    const confirm = vi.fn(impl);
    const out = await confirmCheckout({ confirm }, { returnUrl });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith({});
    expect(out.ok).toBe(false);
    expect((out as { props: { retried?: boolean } }).props.retried).toBeUndefined();
  });
});

describe("checkout_error diagnostics are useful and never personal", () => {
  it("says which step failed and why, from fixed lists only", async () => {
    const declined = await confirmCheckout({ confirm: async () => ({ type: "error", error: { message: "Your card was declined.", code: "paymentFailed", paymentFailed: { declineCode: "insufficient_funds" } } }) }, { returnUrl });
    expect(declined).toMatchObject({ ok: false, kind: "result", message: "Your card was declined.", props: { phase: "card_confirm", kind: "result", category: "declined", code: "paymentFailed", decline: "insufficient_funds" } });

    const wallet = await confirmCheckout({ confirm: async () => { throw Object.assign(new Error(CONFLICT), { name: "IntegrationError" }); } }, { expressCheckoutConfirmEvent: WALLET_EVENT, returnUrl });
    expect(wallet).toMatchObject({ ok: false, kind: "exception", props: { phase: "express_confirm", kind: "exception", category: "return_url_conflict", type: "IntegrationError" } });

    expect(checkoutErrorProps("initialize", { message: "Failed to fetch" }, "result")).toEqual({ phase: "initialize", kind: "result", category: "network" });
    expect(checkoutStartErrorProps({ context: { status: 429 } })).toEqual({ phase: "start", kind: "http", category: "other", status: 429 });
    expect(checkoutStartErrorProps(new TypeError("Failed to fetch"))).toEqual({ phase: "start", kind: "network", category: "network" });
    expect(checkoutStartErrorProps(null)).toEqual({ phase: "start", kind: "http", category: "other" });

    expect(checkoutErrorCategory("Your card has expired.")).toBe("card_expired");
    expect(checkoutErrorCategory("We are unable to authenticate your payment method.")).toBe("authentication");
    expect(checkoutErrorCategory("Your email is incomplete.")).toBe("email");
    expect(checkoutErrorCategory("Your card number is incomplete.")).toBe("incomplete_form");
    expect(checkoutErrorCategory("Something odd about LL13 JRX and jo@example.com")).toBe("other");
    expect(checkoutErrorCategory(undefined)).toBe("other");
  });

  it("survives cleanProps unchanged, so the saved event is no longer empty", () => {
    const props = checkoutErrorProps("card_confirm", { message: "Your card was declined.", code: "paymentFailed", paymentFailed: { declineCode: "insufficient_funds" } }, "result", true);
    expect(cleanProps(props)).toEqual({ phase: "card_confirm", kind: "result", category: "declined", code: "paymentFailed", decline: "insufficient_funds", retried: true });
    expect(cleanProps(checkoutStartErrorProps({ context: { status: 503 } }))).toEqual({ phase: "start", kind: "http", category: "other", status: 503 });
  });

  it("drops every sensitive value, even when Stripe puts one in an error field", () => {
    const SECRET = "cs_live_a1B2c3D4e5F6g7H8i9J0k1L2m3N4_secret_fidwbEhqYWAnPydmcHZxamgneCUl";
    const hostile = {
      message: `Payment for jo.bloggs@example.com (LL13 JRX, Jo Bloggs, 4242 4242 4242 4242) failed on ${SECRET} / pi_3QabcDEF123456789012345a`,
      code: "pi_3QabcDEF123456789012345a",
      type: SECRET,
      name: "jo.bloggs@example.com",
      decline_code: "cs_live_a1B2c3D4e5F6g7H8i9J0k1L2",
      paymentFailed: { declineCode: "Jo Bloggs LL13 JRX" },
      email: "jo.bloggs@example.com", registration: "LL13 JRX", client_secret: SECRET, payment_intent: "pi_3QabcDEF123456789012345a",
    };
    for (const kind of ["result", "exception"] as const) {
      const props = checkoutErrorProps("express_confirm", hostile, kind);
      // Only the allowed keys, and nothing but the phase, kind and a fixed category survive.
      expect(Object.keys(props).sort()).toEqual(["category", "kind", "phase"]);
      expect(props).toMatchObject({ phase: "express_confirm", kind });
      expect(CATEGORIES).toContain(props.category);
      const saved = JSON.stringify(cleanProps(props));
      for (const bad of ["example.com", "@", "LL13", "Bloggs", "4242", "cs_live", "pi_3Q", "secret"]) expect(saved).not.toContain(bad);
    }
    // The start failure never reads the response body or message, only a numeric status.
    expect(checkoutStartErrorProps({ message: SECRET, context: { status: "cs_live_x", body: { email: "jo@example.com" } } })).toEqual({ phase: "start", kind: "network", category: "network" });
  });

  it("the saved checkout_error keeps only allowlisted fields, whatever is passed in", () => {
    const kept = allowlistCheckoutErrorProps({
      phase: "card_confirm", kind: "result", category: "declined", code: "card_declined", type: "card_error", decline: "insufficient_funds", status: 402, retried: true,
      message: "Your card was declined", email: "tony@example.com", name: "Tony F", reg: "AB12CDE", session_id: "cs_live_a1B2c3D4e5F6g7H8i9",
      client_secret: "cs_live_abc_secret_def", payment_intent: "pi_3Nabcdefghijklmn", last4: "4242",
    });
    expect(kept).toEqual({ phase: "card_confirm", kind: "result", category: "declined", code: "card_declined", type: "card_error", decline: "insufficient_funds", status: 402, retried: true });
    // Allowed keys with values outside their fixed lists are dropped too.
    expect(allowlistCheckoutErrorProps({ phase: "tony@example.com", kind: "AB12CDE", category: "free text", code: "pi_3Nabcdefghijklmn", type: "has spaces", status: "402", retried: "yes" })).toEqual({});
    expect(allowlistCheckoutErrorProps(null)).toEqual({});
    expect(readFileSync("src/lib/analytics.ts", "utf8")).toMatch(/event === "checkout_error" \? allowlistCheckoutErrorProps\(props\)/);
  });

  it("cleanProps is a second line of defence for Stripe ids and secrets", () => {
    const out = cleanProps({
      a: "cs_live_a1B2c3D4e5F6g7H8i9J0k1L2m3N4_secret_fidwbEhqYWAnPydmcHZxamgneCUl",
      b: "failed pi_3QabcDEF123456789012345a",
      c: "pm_1QabcDEF123456789012345a",
      d: "card_declined", e: "insufficient_funds", f: "paymentFailed", g: "card_confirm",
    });
    expect(out).toEqual({ a: "[x]", b: "failed [x]", c: "[x]", d: "card_declined", e: "insufficient_funds", f: "paymentFailed", g: "card_confirm" });
  });

  it("every checkout_error call logs built props, never a raw message", () => {
    const calls = src.match(/ev\("checkout_error",[^\n]*/g) ?? [];
    expect(calls).toHaveLength(3);
    expect(src).toMatch(/ev\("checkout_error", detail\)/);
    expect(src).toMatch(/ev\("checkout_error", checkoutErrorProps\("initialize", initError, "result"\)\)/);
    expect(src).toMatch(/ev\("checkout_error", checkoutStartErrorProps\(fnErr\)\)/);
    expect(src).not.toMatch(/msg: (er|e\?)\.|\.message \}/);
    // The props type has no free-text field.
    expect(lib).not.toMatch(/\b(msg|message)\??: string;\s*\n\s*(retried|status)/);
  });
});

describe("the checkout function's own log lines", () => {
  it("mask Stripe ids and secrets and never print a raw error object", () => {
    expect(stripeLogText(new Error("No such checkout.session: cs_live_a1B2c3D4e5F6g7H8i9"))).toBe("No such checkout.session: [id]");
    expect(stripeLogText(new Error("bad pi_3Nabcdefghijklmn and cs_test_abcdefghijkl_secret_zzz9"))).toBe("bad [id] and [id]");
    expect(stripeLogText(new Error("No such price"))).toBe("No such price");
    const src = readFileSync("supabase/functions/create-checkout-session/index.ts", "utf8");
    const logs = src.match(/console\.(log|error|warn)\([^\n]*/g) ?? [];
    expect(logs.length).toBeGreaterThan(0);
    for (const l of logs) expect(l).toMatch(/stripeLogText\(e\)\);$/);
  });
});
