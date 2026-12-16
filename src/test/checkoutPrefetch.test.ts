import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const invoke = vi.fn();
const loadStripe = vi.fn(() => Promise.resolve(null));
vi.mock("@stripe/stripe-js/pure", () => ({ loadStripe: (...a: unknown[]) => (loadStripe as (...x: unknown[]) => unknown)(...a) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) } } }));
vi.mock("@/lib/funnel", () => ({ funnelSessionId: () => "00000000-0000-4000-8000-000000000000", funnelDevice: () => "mobile" }));

import { PREFETCH_CHECKOUT_EVENT, PREPARED_MAX_AGE_MS, askPrefetch, prefetchAllowed, prefetchCheckout, rememberCheckoutSession, rememberedCheckoutSession, resetPreparedSessions, takePreparedSession, warmStripe } from "@/lib/checkoutPrefetch";

const V = "0e772a7c-7dab-4a8a-bfd6-04c0c56d294c";
const SESSION = "cs_live_a1B2c3D4e5F6g7H8i9J0";
const ok = { data: { clientSecret: "secret_not_real", sessionId: SESSION, reused: false }, error: null };
const setUa = (ua: string) => Object.defineProperty(navigator, "userAgent", { value: ua, configurable: true });
const REAL_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

beforeEach(() => {
  vi.useRealTimers();
  invoke.mockReset(); loadStripe.mockClear(); resetPreparedSessions(); sessionStorage.clear();
  invoke.mockResolvedValue(ok);
  setUa(REAL_UA);
  Object.defineProperty(navigator, "webdriver", { value: false, configurable: true });
  window.history.replaceState({}, "", "/");
});

describe("checkout prepared ahead of the tap", () => {
  it("creates one session per valuation and view, however often it is asked", async () => {
    prefetchCheckout(V, "selling"); prefetchCheckout(V, "selling"); prefetchCheckout(V, "selling");
    await takePreparedSession(V, "selling");
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke.mock.calls[0][0]).toBe("create-checkout-session");
    expect(invoke.mock.calls[0][1].body).toMatchObject({ valuationId: V, intent: "selling" });
  });

  it("buying and selling are separate sessions", async () => {
    prefetchCheckout(V, "selling"); prefetchCheckout(V, "buying");
    await Promise.all([takePreparedSession(V, "selling"), takePreparedSession(V, "buying")]);
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("hands the prepared session over once, and remembers its id for reuse on reload", async () => {
    prefetchCheckout(V, "selling");
    const first = await takePreparedSession(V, "selling");
    expect((first?.data as { clientSecret: string }).clientSecret).toBe("secret_not_real");
    expect(takePreparedSession(V, "selling")).toBeNull();
    expect(rememberedCheckoutSession(V, "selling")).toBe(SESSION);
  });

  it("sends the remembered open session back, so the server returns the same one rather than a new one", async () => {
    rememberCheckoutSession(V, "selling", SESSION);
    prefetchCheckout(V, "selling");
    await takePreparedSession(V, "selling");
    expect(invoke.mock.calls[0][1].body.reuseSessionId).toBe(SESSION);
  });

  it("drops a failed or already-paid answer, so the sheet asks for itself", async () => {
    invoke.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    prefetchCheckout(V, "selling");
    expect(await takePreparedSession(V, "selling")).toBeNull();
    invoke.mockResolvedValueOnce({ data: { alreadyPaid: true }, error: null });
    prefetchCheckout(V, "buying");
    expect(await takePreparedSession(V, "buying")).toBeNull();
    expect(rememberedCheckoutSession(V, "buying")).toBeNull();
    // After a failure a later ask may try again.
    prefetchCheckout(V, "selling");
    expect(await takePreparedSession(V, "selling")).not.toBeNull();
  });

  it("a rejected request never throws into the page", async () => {
    invoke.mockRejectedValueOnce(new Error("offline"));
    prefetchCheckout(V, "selling");
    expect(await takePreparedSession(V, "selling")).toBeNull();
  });

  it("an old prepared session is not used", async () => {
    vi.useFakeTimers();
    prefetchCheckout(V, "selling");
    await vi.advanceTimersByTimeAsync(PREPARED_MAX_AGE_MS + 1000);
    expect(takePreparedSession(V, "selling")).toBeNull();
  });

  it("no session id, no request", () => {
    prefetchCheckout("", "selling");
    expect(invoke).not.toHaveBeenCalled();
  });
});

describe("who gets the checkout prepared", () => {
  it("real visitors do", () => { expect(prefetchAllowed()).toBe(true); });

  it("bots and automated browsers do not (no session, no Stripe.js)", () => {
    setUa("Mozilla/5.0 (compatible; Googlebot/2.1)");
    expect(prefetchAllowed()).toBe(false);
    prefetchCheckout(V, "selling"); warmStripe();
    expect(invoke).not.toHaveBeenCalled();
    expect(loadStripe).not.toHaveBeenCalled();
    setUa(REAL_UA);
    Object.defineProperty(navigator, "webdriver", { value: true, configurable: true });
    expect(prefetchAllowed()).toBe(false);
  });

  it("our own v8qa / qa_test traffic does not, from the link or the saved source", () => {
    window.history.replaceState({}, "", "/?utm_source=v8qa");
    expect(prefetchAllowed()).toBe(false);
    window.history.replaceState({}, "", "/");
    sessionStorage.setItem("valu8_utm", JSON.stringify({ utm_source: "qa_test" }));
    expect(prefetchAllowed()).toBe(false);
    prefetchCheckout(V, "selling");
    expect(invoke).not.toHaveBeenCalled();
    sessionStorage.setItem("valu8_utm", JSON.stringify({ utm_source: "newsletter" }));
    expect(prefetchAllowed()).toBe(true);
  });

  it("?v8_prefetch=1 lets QA measure the speed in an automated browser", () => {
    Object.defineProperty(navigator, "webdriver", { value: true, configurable: true });
    window.history.replaceState({}, "", "/?v8_prefetch=1");
    expect(prefetchAllowed()).toBe(true);
  });

  it("warmStripe loads Stripe.js once for a real visitor", () => {
    warmStripe(); warmStripe();
    expect(loadStripe).toHaveBeenCalledTimes(1);
  });
});

describe("the prepared session is not a purchase or a funnel step", () => {
  it("askPrefetch is an event, and checkoutPrefetch logs nothing", () => {
    const heard = vi.fn();
    window.addEventListener(PREFETCH_CHECKOUT_EVENT, heard);
    askPrefetch();
    window.removeEventListener(PREFETCH_CHECKOUT_EVENT, heard);
    expect(heard).toHaveBeenCalledTimes(1);
    const src = readFileSync("src/lib/checkoutPrefetch.ts", "utf8");
    expect(src).not.toMatch(/\b(track|ev)\(|"checkout_start"|"report_checkout"|"offer_view"/);
  });
});
