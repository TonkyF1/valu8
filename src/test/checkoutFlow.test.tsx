import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { readFileSync } from "node:fs";

// Stripe is replaced by a stand-in: no script is loaded and no payment can be made from this test.
const confirm = vi.fn();
const ev = vi.fn();
const invoke = vi.fn();
let checkoutState: unknown;
let holdPaymentElement = false;
const WALLET_EVENT = { expressPaymentType: "apple_pay", paymentFailed: vi.fn() };
const CONFLICT = "You cannot provide `returnUrl` to confirm() when `return_url` was already provided when creating the Checkout Session.";

vi.mock("@stripe/stripe-js/pure", () => ({ loadStripe: () => Promise.resolve(null) }));
vi.mock("@stripe/react-stripe-js/checkout", () => ({
  // The real provider consumes the client-secret promise (and its rejection); the stand-in does the same.
  CheckoutElementsProvider: ({ children, options }: { children: ReactNode; options: { clientSecret: Promise<string> } }) => {
    options.clientSecret.catch(() => {});
    return <>{children}</>;
  },
  useCheckoutElements: () => checkoutState,
  ContactDetailsElement: () => null,
  // Stripe's PaymentElement tells the page when it is mounted; the stand-in does so on mount unless a test holds it back.
  PaymentElement: ({ onReady }: { onReady?: () => void }) => {
    useEffect(() => { if (!holdPaymentElement) onReady?.(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return <div data-testid="card-form"><button type="button" onClick={() => onReady?.()}>card form ready</button></div>;
  },
  ExpressCheckoutElement: ({ onReady, onConfirm }: { onReady: (e: unknown) => void; onConfirm: (e: unknown) => void }) => (
    <>
      <button type="button" onClick={() => onReady({ availablePaymentMethods: { applePay: true, googlePay: false } })}>wallet ready</button>
      <button type="button" onClick={() => onConfirm(WALLET_EVENT)}>Apple Pay</button>
    </>
  ),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) } } }));
vi.mock("@/lib/analytics", () => ({ ev: (...a: unknown[]) => ev(...a) }));
vi.mock("@/lib/funnel", () => ({ track: vi.fn(), funnelSessionId: () => "00000000-0000-4000-8000-000000000000", funnelDevice: () => "mobile" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null }) }));

import { prefetchCheckout, resetPreparedSessions } from "@/lib/checkoutPrefetch";
import { CHECKOUT_CONFIRM_ERROR, CHECKOUT_START_ERROR, ElementsCheckout, PAYMENT_SLOW_MS } from "@/components/ReportCheckout";

const VALUATION = "0e772a7c-7dab-4a8a-bfd6-04c0c56d294c";
const show = () => render(<ElementsCheckout valuationId={VALUATION} onClose={() => {}} />);
const errorEvents = () => ev.mock.calls.filter((c) => c[0] === "checkout_error").map((c) => c[1]);

beforeEach(() => {
  holdPaymentElement = false;
  resetPreparedSessions();
  // jsdom announces itself as a robot (rightly, for the funnel); the prepare-ahead tests need a real visitor's browser.
  Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1", configurable: true });
  confirm.mockReset(); ev.mockReset(); invoke.mockReset(); WALLET_EVENT.paymentFailed.mockReset();
  sessionStorage.clear();
  invoke.mockResolvedValue({ data: { clientSecret: "test_secret_not_real", sessionId: null }, error: null });
  checkoutState = { type: "success", checkout: { confirm } };
});

describe("£2.99 checkout sheet, with Stripe stood in", () => {
  it("uses a session created ahead of the tap: no second request, and it says so in the log", async () => {
    prefetchCheckout(VALUATION, "selling");
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    show();
    await waitFor(() => expect(ev).toHaveBeenCalledWith("checkout_session_created", { reused: false, intent: "selling", prefetched: true }));
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("without a prepared session the sheet asks for one itself, as before", async () => {
    show();
    await waitFor(() => expect(ev).toHaveBeenCalledWith("checkout_session_created", { reused: false, intent: "selling", prefetched: false }));
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("if the session prepared ahead failed, the sheet asks again instead of showing an error", async () => {
    invoke.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    prefetchCheckout(VALUATION, "selling");
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    show();
    await waitFor(() => expect(ev).toHaveBeenCalledWith("checkout_session_created", { reused: false, intent: "selling", prefetched: false }));
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(errorEvents()).toEqual([]);
  });

  it("Pay is off, with a calm loading label, until Stripe's PaymentElement is ready; then it logs checkout_ready once", async () => {
    holdPaymentElement = true;
    show();
    const loading = screen.getByRole("button", { name: /Loading secure checkout/ });
    expect((loading as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Pay £2.99" })).toBeNull();
    // Pressing it (or Enter in the form) before the form is ready never reaches Stripe.
    fireEvent.click(loading);
    fireEvent.submit(loading.closest("form")!);
    expect(confirm).not.toHaveBeenCalled();
    expect(ev.mock.calls.filter((c) => c[0] === "checkout_ready")).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "card form ready" }));
    const pay = await screen.findByRole("button", { name: "Pay £2.99" });
    expect((pay as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "card form ready" }));
    expect(ev.mock.calls.filter((c) => c[0] === "checkout_ready")).toHaveLength(1);
    confirm.mockResolvedValue({ type: "success", session: {} });
    fireEvent.click(pay);
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
  });

  it("safety net: if Stripe's form never reports ready, after the timeout Pay switches on, a calm note offers Try again, and checkout_ready_timeout is logged once", async () => {
    vi.useFakeTimers();
    try {
      holdPaymentElement = true;
      show();
      expect(screen.queryByTestId("checkout-slow")).toBeNull();
      expect((screen.getByRole("button", { name: /Loading secure checkout/ }) as HTMLButtonElement).disabled).toBe(true);
      act(() => { vi.advanceTimersByTime(PAYMENT_SLOW_MS - 500); });
      expect(ev.mock.calls.filter((c) => c[0] === "checkout_ready_timeout")).toHaveLength(0);
      act(() => { vi.advanceTimersByTime(600); });
      expect(screen.getByTestId("checkout-slow").textContent).toMatch(/Taking longer than usual.*Try again.*haven't been charged/);
      expect(ev.mock.calls.filter((c) => c[0] === "checkout_ready_timeout")).toHaveLength(1);
      expect(ev.mock.calls.filter((c) => c[0] === "checkout_ready")).toHaveLength(0);
      const pay = screen.getByRole("button", { name: "Pay £2.99" }) as HTMLButtonElement;
      expect(pay.disabled).toBe(false);
      // Pressing it goes through the tested helper: a form that is not really mounted gives Stripe's throw, shown calmly.
      confirm.mockRejectedValue(new Error("Please ensure that the Payment Element is mounted and the ready event has been emitted before calling confirm()."));
      fireEvent.click(pay);
      await vi.waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
      await vi.waitFor(() => expect(screen.getByTestId("checkout-error").textContent).toBe(CHECKOUT_CONFIRM_ERROR));
      // If the form does report ready later, the note goes and checkout_ready is logged.
      fireEvent.click(screen.getByRole("button", { name: "card form ready" }));
      expect(screen.queryByTestId("checkout-slow")).toBeNull();
      expect(ev.mock.calls.filter((c) => c[0] === "checkout_ready")).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });

  it("the Apple Pay / Google Pay button passes no layout, which Stripe's checkout elements reject in every shape", () => {
    // Live, { overflow: "auto" } made Stripe.js log "Invalid value for elements.create('expressCheckout'): layout should be
    // one of auto, horizontal, vertical"; "auto" and { type } are refused by createExpressCheckoutElement. Omitting it is clean.
    const src = readFileSync("src/components/ReportCheckout.tsx", "utf8");
    expect(src).toContain("options={EXPRESS_OPTIONS}");
    const opts = src.slice(src.indexOf("const EXPRESS_OPTIONS"), src.indexOf("as unknown as StripeCheckoutExpressCheckoutElementOptions"));
    expect(opts).not.toMatch(/layout|overflow/);
    expect(opts).toContain('paymentMethodOrder: ["apple_pay", "google_pay"]');
  });

  it("card: Pay £2.99 confirms once with no returnUrl and shows no error", async () => {
    confirm.mockResolvedValue({ type: "success", session: {} });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Pay £2.99" }));
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(confirm).toHaveBeenCalledWith({});
    expect(screen.queryByTestId("checkout-error")).toBeNull();
    expect(errorEvents()).toEqual([]);
  });

  it("Apple Pay / Google Pay: the wallet's confirm event goes to Stripe, with no returnUrl", async () => {
    confirm.mockResolvedValue({ type: "success", session: {} });
    show();
    fireEvent.click(screen.getByRole("button", { name: "wallet ready" }));
    fireEvent.click(screen.getByRole("button", { name: "Apple Pay" }));
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(confirm).toHaveBeenCalledWith({ expressCheckoutConfirmEvent: WALLET_EVENT });
    expect(WALLET_EVENT.paymentFailed).not.toHaveBeenCalled();
    expect(errorEvents()).toEqual([]);
  });

  it("a declined card shows Stripe's wording, logs only safe fields, and Pay works again", async () => {
    confirm.mockResolvedValue({ type: "error", error: { message: "Your card was declined.", code: "paymentFailed", paymentFailed: { declineCode: "generic_decline" } } });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Pay £2.99" }));
    expect(await screen.findByTestId("checkout-error")).toHaveTextContent("Your card was declined.");
    expect(errorEvents()).toEqual([{ phase: "card_confirm", kind: "result", category: "declined", code: "paymentFailed", decline: "generic_decline" }]);
    expect(screen.getByRole("button", { name: "Pay £2.99" })).toBeEnabled();
  });

  it("a thrown Stripe error never shows developer text to the customer, and is logged by category", async () => {
    confirm.mockRejectedValue(Object.assign(new Error(CONFLICT), { name: "IntegrationError" }));
    show();
    fireEvent.click(screen.getByRole("button", { name: "Apple Pay" }));
    expect(await screen.findByTestId("checkout-error")).toHaveTextContent(CHECKOUT_CONFIRM_ERROR);
    expect(screen.queryByText(/returnUrl/)).toBeNull();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(errorEvents()).toEqual([{ phase: "express_confirm", kind: "exception", category: "return_url_conflict", type: "IntegrationError" }]);
  });

  it("a checkout that cannot start is logged as the start step with the status only", async () => {
    invoke.mockResolvedValue({ data: null, error: { message: "Edge Function returned a non-2xx status code", context: { status: 429 } } });
    checkoutState = { type: "error", error: { message: "no client secret" } };
    show();
    expect(await screen.findByTestId("checkout-error")).toHaveTextContent(CHECKOUT_START_ERROR);
    expect(errorEvents()).toEqual([{ phase: "start", kind: "http", category: "other", status: 429 }]);
  });

  it("a checkout Stripe cannot initialise is logged once as the initialize step, without the message", async () => {
    checkoutState = { type: "error", error: { message: "Failed to fetch https://api.stripe.com/v1/payment_pages/cs_test_a1B2c3D4e5F6g7H8i9J0" } };
    const view = show();
    await waitFor(() => expect(errorEvents()).toHaveLength(1));
    view.rerender(<ElementsCheckout valuationId={VALUATION} onClose={() => {}} />);
    expect(errorEvents()).toEqual([{ phase: "initialize", kind: "result", category: "network" }]);
    expect(screen.getByRole("alert")).toHaveTextContent("The secure checkout didn't load. You haven't been charged.");
  });

  it("an already-paid report is not logged as an error", async () => {
    invoke.mockResolvedValue({ data: { alreadyPaid: true }, error: null });
    checkoutState = { type: "error", error: { message: "already paid" } };
    const onPaid = vi.fn();
    render(<ElementsCheckout valuationId={VALUATION} onPaid={onPaid} onClose={() => {}} />);
    await waitFor(() => expect(onPaid).toHaveBeenCalled());
    expect(errorEvents()).toEqual([]);
  });
});
