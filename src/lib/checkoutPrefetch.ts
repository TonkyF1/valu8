/**
 * Faster £2.99 checkout. Two things are prepared before the customer taps Unlock, so Stripe's form appears almost at once:
 *  1. Stripe.js is loaded as soon as a priced result or offer is on screen (warmStripe), not when the sheet opens.
 *  2. The checkout session is created ahead of time (prefetchCheckout) when the offer scrolls into view or on
 *     hover / touch / focus of an Unlock button. The sheet then takes that session (takePreparedSession) instead of asking again.
 * No pile-up: one request per valuation and view per page load; the session id is remembered per tab and sent back as
 * reuseSessionId, so create-checkout-session returns the same open session (checkoutReuse.reusableSession) on reloads and reopening.
 * Bots, automated browsers and our own v8qa / qa_test traffic never prepare anything (the sheet still works, just not ahead of time).
 * Pure browser code: no React. Nothing here is a purchase, and no funnel step is logged (the sheet logs those when it opens).
 */
import { loadStripe } from "@stripe/stripe-js/pure";
import { supabase } from "@/integrations/supabase/client";
import { STRIPE_PUBLISHABLE_KEY } from "@/config/stripePublic";
import { funnelDevice, funnelSessionId } from "@/lib/funnel";
import { getIntent } from "@/lib/intent";

export const STRIPE_PK = (import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined) || STRIPE_PUBLISHABLE_KEY;

let stripePromise: ReturnType<typeof loadStripe> | null = null;
export const getStripe = () => (stripePromise ??= STRIPE_PK ? loadStripe(STRIPE_PK) : Promise.resolve(null));

/** Last checkout session per valuation and view (this tab only), so reopening the sheet reuses it while it is still open. */
const SESSION_KEY = (valuationId: string, intent: string) => `v8_co_${valuationId}_${intent}`;
export function rememberedCheckoutSession(valuationId: string, intent: string): string | null {
  try { const v = sessionStorage.getItem(SESSION_KEY(valuationId, intent)); return v && /^cs_(live|test)_[A-Za-z0-9]{10,200}$/.test(v) ? v : null; } catch { return null; }
}
export function rememberCheckoutSession(valuationId: string, intent: string, sessionId: unknown) {
  try {
    if (typeof sessionId === "string" && sessionId) sessionStorage.setItem(SESSION_KEY(valuationId, intent), sessionId);
    else sessionStorage.removeItem(SESSION_KEY(valuationId, intent));
  } catch { /* private mode: just make a new session */ }
}

/** Same bot test as the analytics (src/lib/analytics.ts). */
const BOT_UA = /bot|crawl|spider|headless|lighthouse|prerender|slurp|facebookexternalhit|preview/i;
const QA_SOURCES = ["v8qa", "qa_test"];
/** QA only: ?v8_prefetch=1 switches the preparing on for an automated browser so its speed can be measured. */
const FORCE_PARAM = "v8_prefetch";

/** True for real visitors only. */
export function prefetchAllowed(): boolean {
  try {
    if (typeof window === "undefined" || !STRIPE_PK) return false;
    if (new URLSearchParams(window.location.search).get(FORCE_PARAM) === "1") return true;
    if (BOT_UA.test(navigator.userAgent || "") || (navigator as Navigator & { webdriver?: boolean }).webdriver === true) return false;
    const fromUrl = new URLSearchParams(window.location.search).get("utm_source");
    let stored: string | null = null;
    try { stored = (JSON.parse(sessionStorage.getItem("valu8_utm") || "null") as { utm_source?: string | null } | null)?.utm_source ?? null; } catch { /* none */ }
    return ![fromUrl, stored].some((s) => !!s && QA_SOURCES.includes(s.toLowerCase()));
  } catch { return false; }
}

/** Start loading Stripe.js now (priced result or offer on screen). Safe to call as often as you like. */
export function warmStripe(): void {
  if (prefetchAllowed()) void getStripe();
}

export type CheckoutSessionResult = { data: unknown; fnErr: unknown };

/** Ask create-checkout-session for a session. `reuse`: send back the remembered open session of this tab, if any. */
export async function createCheckoutSession(valuationId: string, intent: string, reuse: boolean): Promise<CheckoutSessionResult> {
  const reuseSessionId = reuse ? rememberedCheckoutSession(valuationId, intent) ?? undefined : undefined;
  let data: unknown = null; let fnErr: unknown = null;
  try {
    ({ data, error: fnErr } = await supabase.functions.invoke("create-checkout-session", {
      // Anonymous funnel id + device class so the webhook can log report_purchased.
      body: { valuationId, funnelSession: funnelSessionId(), funnelDevice: funnelDevice(), intent, reuseSessionId },
    }));
  } catch (e) { fnErr = e; }
  return { data, fnErr };
}

/** A prepared session is used within this long; after that the sheet asks again (the server reuses it while still open). */
export const PREPARED_MAX_AGE_MS = 10 * 60 * 1000;
const prepared = new Map<string, { at: number; p: Promise<CheckoutSessionResult | null> }>();
const keyOf = (valuationId: string, intent: string) => `${valuationId}:${intent}`;

/**
 * Create the session ahead of time for this valuation and the current Buying / Selling view. One request per valuation
 * and view per page load; failures and already-paid answers are dropped so the sheet simply asks for itself.
 */
export function prefetchCheckout(valuationId: string, intent: string = getIntent()): void {
  if (!valuationId || !prefetchAllowed()) return;
  const key = keyOf(valuationId, intent);
  const have = prepared.get(key);
  if (have && Date.now() - have.at < PREPARED_MAX_AGE_MS) return;
  const p = createCheckoutSession(valuationId, intent, true).then((res) => {
    const d = res.data as { clientSecret?: unknown; sessionId?: unknown; alreadyPaid?: unknown } | null;
    if (res.fnErr || !d?.clientSecret || d.alreadyPaid) { if (prepared.get(key)?.p === p) prepared.delete(key); return null; }
    rememberCheckoutSession(valuationId, intent, d.sessionId);
    return res;
  });
  prepared.set(key, { at: Date.now(), p });
}

/** The sheet takes the prepared session once (resolves to null when it failed or was never prepared). */
export function takePreparedSession(valuationId: string, intent: string): Promise<CheckoutSessionResult | null> | null {
  const key = keyOf(valuationId, intent);
  const have = prepared.get(key);
  if (!have) return null;
  prepared.delete(key);
  return Date.now() - have.at < PREPARED_MAX_AGE_MS ? have.p : null;
}

/** Test helper. */
export function resetPreparedSessions(): void { prepared.clear(); }

/** An Unlock button or the offer asks the page that knows the valuation to prepare the checkout. */
export const PREFETCH_CHECKOUT_EVENT = "v8:prefetch-checkout";
export const askPrefetch = () => { try { window.dispatchEvent(new Event(PREFETCH_CHECKOUT_EVENT)); } catch { /* ignore */ } };
/** Spread onto an Unlock button: hover, touch or keyboard focus start preparing the session. */
export const prefetchOnIntent = { onPointerEnter: askPrefetch, onTouchStart: askPrefetch, onFocus: askPrefetch } as const;
