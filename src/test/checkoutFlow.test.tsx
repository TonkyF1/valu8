import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

// Stripe is replaced by a stand-in: no script is loaded and no payment can be made from this test.
const confirm = vi.fn();
const ev = vi.fn();
const invoke = vi.fn();
let checkoutState: unknown;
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
  PaymentElement: () => <div data-testid="card-form" />,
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
vi.mock("@/lib/metaPixel", () => ({ metaPixelLoaded: () => false }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null }) }));

import { CHECKOUT_CONFIRM_ERROR, CHECKOUT_START_ERROR, ElementsCheckout } from "@/components/ReportCheckout";

const VALUATION = "0e772a7c-7dab-4a8a-bfd6-04c0c56d294c";
const show = () => render(<ElementsCheckout valuationId={VALUATION} onClose={() => {}} />);
const errorEvents = () => ev.mock.calls.filter((c) => c[0] === "checkout_error").map((c) => c[1]);

beforeEach(() => {
  confirm.mockReset(); ev.mockReset(); invoke.mockReset(); WALLET_EVENT.paymentFailed.mockReset();
  sessionStorage.clear();
  invoke.mockResolvedValue({ data: { clientSecret: "test_secret_not_real", sessionId: null }, error: null });
  checkoutState = { type: "success", checkout: { confirm } };
});

describe("£2.99 checkout sheet, with Stripe stood in", () => {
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
