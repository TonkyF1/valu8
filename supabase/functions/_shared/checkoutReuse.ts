// Valu8 — reuse an open Stripe Checkout Session for the same valuation (create-checkout-session).
// Pure helpers, no Deno APIs, so the site's tests can import them.

export const CHECKOUT_SESSION_ID_RE = /^cs_(live|test)_[A-Za-z0-9]{10,200}$/;
/** Reuse only with at least this long left before Stripe expires the session. */
const REUSE_MIN_LEFT_S = 15 * 60;

/** An earlier session for this valuation that can still be paid: open, same valuation and view, not about to expire. */
export function reusableSession(s: any, valuationId: string, intent: string | undefined, nowS = Date.now() / 1000): boolean {
  return !!s && s.object === "checkout.session" && s.status === "open" && !!s.client_secret
    && s.client_reference_id === valuationId && s.metadata?.kind === "full_report"
    && (s.metadata?.intent ?? undefined) === intent
    && Number(s.expires_at) - nowS > REUSE_MIN_LEFT_S;
}
