/**
 * Valu8 — £2.99 Full Valuation Report via Stripe Checkout Elements (ui_mode=elements).
 * Dark Appearance API (theme night) + own teal Pay button. Unlock comes from the
 * webhook-written report_purchases row (report-entitlement), never from the return URL.
 */
import { FormEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Appearance, StripeCheckoutExpressCheckoutElementOptions } from "@stripe/stripe-js";
import {
  CheckoutElementsProvider,
  ContactDetailsElement,
  ExpressCheckoutElement,
  PaymentElement,
  useCheckoutElements,
} from "@stripe/react-stripe-js/checkout";
import { Lock, ShieldCheck, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { track } from "@/lib/funnel";
// Stripe.js ("/pure": js.stripe.com only loads once loadStripe() is called) and the checkout session are prepared ahead of the tap: see checkoutPrefetch.ts.
import { STRIPE_PK as PK, createCheckoutSession, getStripe, prefetchCheckout, prefetchOnIntent, PREFETCH_CHECKOUT_EVENT, rememberCheckoutSession, rememberedCheckoutSession, takePreparedSession, warmStripe } from "@/lib/checkoutPrefetch";
import { ev } from "@/lib/analytics";
import { getIntent, useIntent, type Intent } from "@/lib/intent";
import { AFTER_PAY, DIGITAL_CONSENT, MONEY_BACK, PREMIUM_CTA, PREMIUM_INCLUDES, PREMIUM_INCLUDES_BUYING, PREMIUM_NAME, PREMIUM_TITLE, includesFor } from "@/components/tesla/premium";
import { CheckoutSheet } from "@/components/tesla/CheckoutSheet";
import { CheckoutIncludes, CheckoutIntro, OPEN_CHECKOUT_EVENT } from "@/components/tesla/CheckoutParts";
import { IntentSwitch } from "@/components/IntentSwitch";
import { FreeCreditOffer } from "@/components/FreeCreditOffer";
import { checkoutErrorProps, checkoutStartErrorProps, confirmCheckout, needsReturnUrl, type CheckoutErrorProps } from "@/lib/checkoutConfirm";

export { needsReturnUrl, rememberedCheckoutSession, rememberCheckoutSession };

const INTER_CSS = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap";

const APPEARANCE: Appearance = {
  theme: "night",
  variables: {
    colorBackground: "#111111",
    colorText: "#F7F5F3",
    colorPrimary: "#00D6C8",
    colorDanger: "#F87171",
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
    borderRadius: "12px",
  },
  rules: {
    ".Input": {
      backgroundColor: "#1a1a1a",
      border: "1px solid rgba(255, 255, 255, 0.1)",
    },
    ".Tab": {
      backgroundColor: "#1a1a1a",
      border: "1px solid rgba(255, 255, 255, 0.1)",
    },
  },
};

/**
 * Apple Pay / Google Pay options. No "layout" on purpose: Stripe's published types require it, but its runtime rejects
 * every shape ({ overflow: "auto" } was logged as "Invalid value for elements.create('expressCheckout' ...)", and
 * "auto" or { type } are refused by createExpressCheckoutElement), while leaving it out uses the default and logs nothing.
 * So the options are typed through a cast.
 */
const EXPRESS_OPTIONS = {
  buttonType: { applePay: "buy", googlePay: "pay" },
  buttonTheme: { applePay: "white-outline", googlePay: "white" },
  buttonHeight: 48,
  paymentMethodOrder: ["apple_pay", "google_pay"],
  // Apple Pay / Google Pay only. "always" shows the button on a supported device even before a
  // card is saved in the wallet; Link, Klarna, Amazon Pay and PayPal never show here.
  paymentMethods: { applePay: "always", googlePay: "always", link: "never", klarna: "never", amazonPay: "never", paypal: "never" },
} as unknown as StripeCheckoutExpressCheckoutElementOptions;

/** Already on the free result. */
export const FREE_INCLUDES = ["Private sale estimate for your car", "Confidence level and the data behind it"];
export const FREE_SUMMARY = "Already free: your private sale estimate, its confidence level and the data behind it. The report adds:";
/** Exactly what the £2.99 report adds on top: the one list every placement uses (premium.ts), so no card promises more than another. */
export const REPORT_ADDS = PREMIUM_INCLUDES;
/** Buying view of the same report (src/lib/buyerGuide.ts). */
export const REPORT_ADDS_BUYING = PREMIUM_INCLUDES_BUYING;
export const reportAddsFor = (i: Intent) => (i === "buying" ? REPORT_ADDS_BUYING : REPORT_ADDS);
/** Offer button. */
export const REPORT_CTA = PREMIUM_CTA;

/** One honest line under the free price: what the £2.99 report actually adds to this figure. */
export function reportOfferLine({ isRange, intent = "selling" }: { isRange: boolean; intent?: Intent }): string {
  if (intent === "buying") return "The £2.99 report turns this into a suggested opening offer and a negotiation range, and compares the asking price if you add it.";
  const lead = isRange ? "The £2.99 report narrows this range to one suggested asking price" : "The £2.99 report turns this into one suggested asking price";
  return `${lead} and the lowest offer worth accepting, plus advert text ready to post.`;
}

/** Report preview. Every figure is an example, never the visitor's car, and is labelled as such. Nothing here is shown before paying. */
const PREVIEW: Record<Intent, { label: string; value: string; blur?: boolean }[]> = {
  selling: [
    { label: "Suggested asking price", value: "£4,950", blur: true },
    { label: "Lowest offer to accept", value: "£4,600", blur: true },
    { label: "Closest UK adverts", value: "Listed with asking prices" },
    { label: "MOT advisories", value: "Repair cost band for each" },
    { label: "Advert text", value: "Ready to copy" },
  ],
  buying: [
    { label: "Suggested opening offer", value: "£4,300", blur: true },
    { label: "Negotiation range", value: "£4,300 – £4,750", blur: true },
    { label: "Closest UK adverts", value: "Listed with asking prices" },
    { label: "MOT advisories", value: "Repair cost band for each" },
    { label: "Asking price check", value: "Add the advert price to compare" },
  ],
};

function ReportPreview({ intent }: { intent: Intent }) {
  return (
    <div className="rounded-xl border border-white/10 p-3 sm:p-4" style={{ background: "#1a1a1a" }} aria-label="Report preview with example figures">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider opacity-70">Report preview</p>
        <span className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider" style={{ background: "#FDE047", color: "#111111" }}>Example</span>
      </div>
      <dl className="divide-y divide-white/10 text-sm">
        {PREVIEW[intent].map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-3 py-2">
            <dt className="opacity-80">{row.label}</dt>
            <dd className="text-right font-semibold tabular-nums">
              <span className={row.blur ? "select-none blur-[5px]" : "opacity-90"} aria-hidden={row.blur ? true : undefined}>{row.value}</span>
              {row.blur && <span className="sr-only">hidden until unlocked</span>}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[11px] opacity-70">Example figures only, not your car. Your own figures appear when you unlock. If we have no close adverts or the latest MOT has no advisories, the report says so.</p>
      <p className="mt-2 text-xs"><a href="/example-report" target="_blank" rel="noopener" className="underline underline-offset-2" style={{ color: "#00D6C8" }}>See an example report</a></p>
    </div>
  );
}

function returnUrlFor(valuationId: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://valu8.uk";
  return `${origin}/valuation/${valuationId}?session_id={CHECKOUT_SESSION_ID}&intent=${getIntent()}`;
}

/** How long Stripe's form may take to get ready. After this Pay is switched on anyway (confirm() shows a calm error if the form really is not there) and Try again is offered, so nobody is stuck on a dead button. */
export const PAYMENT_SLOW_MS = 20_000;

/** Shown when confirm() throws: those messages are written for developers, never for a customer. */
export const CHECKOUT_CONFIRM_ERROR = "We couldn't take the payment. You haven't been charged. Please try again.";
/** Our own fetchClientSecret outcomes (already handled above the form), not a Stripe failure to log. */
const OWN_START_STOP = /^(already paid|no client secret)$/;

function CheckoutForm({ valuationId, onError, onRetry, startFailed = false }: { valuationId: string; onError: (msg: string, detail?: CheckoutErrorProps) => void; onRetry?: () => void; startFailed?: boolean }) {
  const checkoutState = useCheckoutElements();
  const [submitting, setSubmitting] = useState(false);
  const [expressReady, setExpressReady] = useState(false);

  // Stripe could not initialise the checkout (after we handed it a session): log the category once, never the message.
  const initError = checkoutState.type === "error" ? checkoutState.error : null;
  const initLogged = useRef(false);
  // Pay stays off until Stripe's PaymentElement says it is mounted and usable (separate from "a session was created").
  // Pressing it earlier makes confirm() throw "Payment Element is mounted and the ready event has been emitted".
  const [paymentReady, setPaymentReady] = useState(false);
  const readyLogged = useRef(false);
  // Safety net: some runs never get Stripe's ready event. After PAYMENT_SLOW_MS Pay is switched on anyway and a calm
  // "taking longer" note with Try again (a fresh Stripe session) appears; checkout_ready_timeout is logged once.
  const [slowLoad, setSlowLoad] = useState(false);
  useEffect(() => {
    if (paymentReady) { setSlowLoad(false); return; }
    const t = setTimeout(() => { setSlowLoad(true); ev("checkout_ready_timeout"); }, PAYMENT_SLOW_MS);
    return () => clearTimeout(t);
  }, [paymentReady]);
  const canPay = paymentReady || slowLoad;
  const onPaymentReady = () => {
    setPaymentReady(true);
    if (!readyLogged.current) { readyLogged.current = true; ev("checkout_ready"); }
  };
  useEffect(() => {
    if (!initError || startFailed || initLogged.current || OWN_START_STOP.test(initError.message || "")) return;
    initLogged.current = true;
    ev("checkout_error", checkoutErrorProps("initialize", initError, "result"));
  }, [initError, startFailed]);

  if (checkoutState.type === "loading") {
    return (
      <div className="flex items-center gap-3 py-6" role="status">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#00D6C8] border-t-transparent" />
        <p className="text-sm opacity-80">Loading secure checkout…</p>
      </div>
    );
  }
  if (checkoutState.type === "error") {
    // Our own start failure is explained (with Try again) above the box; never show raw error text here.
    if (startFailed) return null;
    return (
      <div className="flex items-center justify-between gap-3 py-4 text-sm" role="alert">
        <p>The secure checkout didn't load. You haven't been charged.</p>
        {onRetry && <button type="button" className="shrink-0 font-semibold underline underline-offset-2" style={{ color: "#00D6C8" }} onClick={onRetry}>Try again</button>}
      </div>
    );
  }

  const checkout = checkoutState.checkout;

  const confirm = async (opts?: { expressCheckoutConfirmEvent?: unknown }) => {
    setSubmitting(true);
    onError("");
    // A pay attempt (the customer pressed Pay or approved a wallet), not a payment: purchases come only from the webhook.
    ev("checkout_submit", { method: opts?.expressCheckoutConfirmEvent ? "wallet" : "card" });
    // The session is created with return_url (create-checkout-session), so confirm() must not send a returnUrl:
    // Stripe throws if both are set. confirmCheckout only adds ours if Stripe says the session has none.
    const outcome = await confirmCheckout(checkout, { expressCheckoutConfirmEvent: opts?.expressCheckoutConfirmEvent, returnUrl: () => returnUrlFor(valuationId) });
    if (outcome.ok === false) {
      // A returned error is Stripe's own customer wording (declined card, incomplete number); a thrown one is not.
      onError(outcome.kind === "result" && outcome.message ? outcome.message : CHECKOUT_CONFIRM_ERROR, outcome.props);
      setSubmitting(false);
    }
    // success / redirect handled by Stripe (return_url or same-page completion)
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || !canPay) return;
    await confirm();
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {/* Apple Pay / Google Pay first: on a phone with a wallet this is the first thing in the sheet. Card is the fallback below. */}
      <div className={expressReady ? "" : "hidden"}>
        <ExpressCheckoutElement
          onReady={(e) => {
            const methods = (e as { availablePaymentMethods?: Record<string, boolean> | null })?.availablePaymentMethods;
            setExpressReady(!!methods && Object.values(methods).some(Boolean));
          }}
          onConfirm={(event) => { void confirm({ expressCheckoutConfirmEvent: event }); }}
          options={EXPRESS_OPTIONS}
        />
        <div className="relative my-3 text-center text-xs uppercase tracking-wider opacity-50">
          <span className="relative z-10 bg-[#111111] px-3">Or pay with card</span>
          <span className="absolute inset-x-0 top-1/2 h-px bg-white/10" aria-hidden />
        </div>
      </div>

      <ContactDetailsElement />
      {/* Card form only: wallets are the buttons above, Link is off (session is card-only too). */}
      <PaymentElement onReady={onPaymentReady} options={{ layout: "tabs", wallets: { applePay: "never", googlePay: "never", link: "never" } }} />

      <button
        type="submit"
        disabled={submitting || !canPay}
        aria-busy={!canPay}
        data-ready={paymentReady ? "true" : "false"}
        className="flex w-full min-h-[48px] items-center justify-center gap-2.5 rounded-xl px-6 text-base font-semibold transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE047] disabled:opacity-60 disabled:hover:brightness-100"
        style={{ background: "#00D6C8", color: "#111111" }}
      >
        {submitting ? "Processing…" : !canPay ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#111111]/70 border-t-transparent" aria-hidden />
            Loading secure checkout…
          </>
        ) : "Pay £2.99"}
      </button>
      {slowLoad && !paymentReady && (
        <p role="status" data-testid="checkout-slow" className="text-center text-[13px] leading-snug text-[#CFCFCF]">
          Taking longer than usual{onRetry ? <>. <button type="button" className="font-semibold underline underline-offset-2" style={{ color: "#00D6C8" }} onClick={onRetry}>Try again</button></> : ""}. Check your connection. You haven't been charged.
        </p>
      )}
      <p data-testid="money-back" className="flex items-start gap-2 rounded-xl border border-[#00D6C8]/25 bg-[#00D6C8]/[0.06] px-3 py-2.5 text-[13px] leading-snug text-[#F7F5F3]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#00D6C8]" aria-hidden /> <span><b className="font-semibold">Money-back promise.</b> {MONEY_BACK}</span>
      </p>
      <p data-testid="after-pay" className="text-center text-[13px] leading-snug text-[#F7F5F3]">{AFTER_PAY}</p>
      <p data-testid="digital-consent" className="text-center text-[12px] leading-snug text-[#CFCFCF]">
        {DIGITAL_CONSENT} <a href="/terms#refunds" target="_blank" rel="noopener" className="underline underline-offset-2 text-[#F7F5F3]">Refunds and cancellation</a>
      </p>
      <p className="flex items-center justify-center gap-1 text-xs opacity-70">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Secure payment by Stripe · Apple Pay · Google Pay · Card
      </p>
    </form>
  );
}

export const CHECKOUT_START_ERROR = "We couldn't open the secure checkout. Check your connection and try again. You haven't been charged.";

export function ElementsCheckout({ valuationId, email, onPaid, onClose, title = PREMIUM_TITLE, intro, after, hideHeader = false }: { valuationId: string; email?: string; onPaid?: () => void; onClose: () => void; title?: string; /** One short line above the payment buttons (keep it small: wallets must stay on the first screen). */ intro?: ReactNode; /** Detail below the payment form, e.g. what's in the report. */ after?: ReactNode; /** The sheet draws its own sticky header with the close X. */ hideHeader?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  /** Set when the checkout itself could not start; shows Try again, which remounts Stripe with a fresh session. */
  const [startFailed, setStartFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Parents pass onPaid inline; keep it in a ref so a re-render doesn't start a new Stripe session.
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;

  const fetchClientSecret = useCallback(async () => {
    // Email is collected by ContactDetailsElement (pre-filled via defaultValues when
    // signed in). Do NOT send it here — create-checkout-session must not set
    // customer_email, or Elements throws "You cannot update the email…".
    track("checkout_start");
    track("report_checkout");
    const intent = getIntent();
    // The session may already have been created while the offer was on screen (checkoutPrefetch): use it once, with no second request.
    // If that failed, or this is "Try again" (attempt > 0, always fresh), ask now. Reopening the sheet gets the same open session back.
    const ahead = attempt === 0 ? await takePreparedSession(valuationId, intent) : null;
    const { data, fnErr } = ahead ?? await createCheckoutSession(valuationId, intent, attempt === 0);
    const d = data as any;
    rememberCheckoutSession(valuationId, intent, d?.clientSecret ? d?.sessionId : null);
    if (d?.alreadyPaid) { onPaidRef.current?.(); throw new Error("already paid"); }
    if (fnErr || !d?.clientSecret) {
      ev("checkout_error", checkoutStartErrorProps(fnErr));
      setError(CHECKOUT_START_ERROR);
      setStartFailed(true);
      throw new Error("no client secret");
    }
    // A session exists on Stripe (new or the reused open one). Still not a purchase.
    ev("checkout_session_created", { reused: d?.reused === true, intent, prefetched: !!ahead });
    return d.clientSecret as string;
  }, [valuationId, attempt]);

  const options = useMemo(
    () => ({
      clientSecret: fetchClientSecret(),
      elementsOptions: {
        appearance: APPEARANCE,
        fonts: [{ cssSrc: INTER_CSS }],
        loader: "auto" as const,
      },
      defaultValues: email ? { email } : undefined,
    }),
    [fetchClientSecret, email],
  );

  return (
    <div>
      {!hideHeader && (
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" aria-label="Close checkout" onClick={onClose} className="rounded-lg p-2 hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
      {intro ? <div className="mb-3">{intro}</div> : null}
      {error ? (
        <div className="mb-3 flex items-start justify-between gap-3 rounded-xl border px-3 py-2.5 text-sm" role="alert" data-testid="checkout-error" style={{ borderColor: "rgba(253,224,71,.35)", background: "rgba(253,224,71,.06)" }}>
          <p style={{ color: "#F7F5F3" }}>{error}</p>
          {startFailed && (
            <button type="button" className="shrink-0 font-semibold underline underline-offset-2" style={{ color: "#00D6C8" }}
              onClick={() => { setError(null); setStartFailed(false); setAttempt((a) => a + 1); }}>Try again</button>
          )}
        </div>
      ) : null}
      <div className="overflow-hidden rounded-xl border border-white/10 p-3 sm:p-4" style={{ background: "#111111" }}>
        <CheckoutElementsProvider key={attempt} stripe={getStripe()} options={options}>
          <CheckoutForm valuationId={valuationId} onError={(msg, detail) => { if (msg) ev("checkout_error", detail); setError(msg || null); }} startFailed={startFailed}
            onRetry={() => { setError(null); setStartFailed(false); setAttempt((a) => a + 1); }} />
        </CheckoutElementsProvider>
      </div>
      {after ? <div className="mt-3">{after}</div> : null}
    </div>
  );
}

export function ReportCheckout({ valuationId, verifying, onPaid, locked = false, car }: { valuationId: string; verifying?: boolean; onPaid?: () => void; locked?: boolean; car?: { name: string; registration?: string | null } }) {
  const { user } = useAuth();
  const [intent] = useIntent();
  const [open, setOpen] = useState(false);
  const email = user?.email || undefined;
  const sectionRef = useRef<HTMLElement>(null);

  // Anonymous funnel: fire offer_view once when the £2.99 offer first scrolls into view.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) { track("offer_view"); prefetchCheckout(valuationId); io.disconnect(); }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [valuationId]);

  // Get ready before the tap: Stripe.js now, the checkout session when the offer is seen or an Unlock button is hovered / touched.
  useEffect(() => {
    if (verifying) return;
    warmStripe();
    const ask = () => prefetchCheckout(valuationId);
    window.addEventListener(PREFETCH_CHECKOUT_EVENT, ask);
    return () => window.removeEventListener(PREFETCH_CHECKOUT_EVENT, ask);
  }, [valuationId, verifying]);

  // The phone-only unlock under the headline price (PriceUnlock) opens this same sheet.
  useEffect(() => {
    const openSheet = () => { track("offer_click", "price_unlock"); setOpen(true); };
    window.addEventListener(OPEN_CHECKOUT_EVENT, openSheet);
    return () => window.removeEventListener(OPEN_CHECKOUT_EVENT, openSheet);
  }, []);

  if (!PK) return null;

  return (
    <section
      ref={sectionRef}
      id="report-checkout"
      aria-label="Premium Report"
      className="mb-6 rounded-2xl border border-white/10 p-5 md:p-6"
      style={{ background: "#111111", color: "#F7F5F3", fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" }}
    >
      {verifying ? (
        <div className="flex items-center gap-3" role="status">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#00D6C8] border-t-transparent" />
          <p className="text-sm">Unlocking your report…</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <FreeCreditOffer valuationId={valuationId} onUnlocked={onPaid} />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "#FDE047" }}>
              <Lock className="mr-1 inline h-3.5 w-3.5" aria-hidden /> Premium Report · £2.99
            </p>
            <h2 className="mt-1 text-xl font-bold md:text-2xl">{locked ? "Your valuation and the plan to go with it." : "Know what to do with that valuation."}</h2>
            <p className="mt-2 text-sm opacity-90">{intent === "buying"
              ? locked ? "The report gives you the valuation and turns it into buying guidance: a fair price, an opening offer, a negotiation range and how the asking price compares." : "Your free valuation shows what the car could be worth. The report turns it into buying guidance: a fair price, an opening offer, a negotiation range and how the asking price compares."
              : locked ? "The report gives you the valuation, what to ask, the lowest offer to accept and what a buyer will spot." : "Your free valuation shows what the car could be worth. The report shows what to ask, the lowest offer to accept and what a buyer will spot."}</p>
          </div>
          <div className="flex flex-col items-stretch gap-2 sm:max-w-sm">
            <button
              type="button"
              onClick={() => { track("offer_click"); setOpen(true); }}
              {...prefetchOnIntent}
              className="min-h-[48px] rounded-xl px-6 text-base font-semibold transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE047]"
              style={{ background: "#00D6C8", color: "#111111" }}
              data-testid="offer-button"
            >
              {REPORT_CTA}
            </button>
            <p className="text-center text-xs opacity-80">One-off payment. {MONEY_BACK}</p>
            <p className="flex items-center justify-center gap-1 text-xs opacity-70"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Secure payment by Stripe · Apple Pay · Google Pay · Card</p>
          </div>
          <details className="group rounded-xl border border-white/10" data-testid="whats-in-report">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold">
              <span>What's in the report</span>
              <span aria-hidden className="text-lg leading-none transition-transform group-open:rotate-45" style={{ color: "#00D6C8" }}>+</span>
            </summary>
            <div className="grid gap-3 px-4 pb-4">
              <p className="text-xs opacity-70">{FREE_SUMMARY}</p>
              <ul className="grid gap-1 text-sm opacity-90">
                {reportAddsFor(intent).map((b) => (<li key={b} className="flex gap-2"><span style={{ color: "#00D6C8" }}>✓</span>{b}</li>))}
              </ul>
              <ReportPreview intent={intent} />
            </div>
          </details>
          <a href="#share-valuation" className="text-center text-xs font-medium underline underline-offset-2" style={{ color: "#00D6C8" }}>Or share with a friend. When they value their car, your Premium Report is free.</a>
        </div>
      )}
      {open && !verifying && (
        <CheckoutSheet title={PREMIUM_TITLE} label={`${PREMIUM_NAME} checkout`} onClose={() => setOpen(false)}>
          {(close) => (
            <ElementsCheckout valuationId={valuationId} email={email} onPaid={() => { close(); onPaid?.(); }} onClose={close}
              title={PREMIUM_TITLE} hideHeader intro={<CheckoutIntro car={car} intent={intent} />} after={<CheckoutIncludes intent={intent} />} />
          )}
        </CheckoutSheet>
      )}
    </section>
  );
}

export type ReportEntitlement = { paid: boolean; via?: "purchase" | "referral" | "credit" | "trade" };
/** Server entitlement: a webhook-written purchase (report_purchases) or a redeemed referral. Never the return URL. */
export async function fetchReportEntitlement(valuationId: string): Promise<ReportEntitlement> {
  const { data } = await supabase.functions.invoke("report-entitlement", { body: { valuationId } });
  const d = data as any;
  return d?.paid ? { paid: true, via: d.via === "referral" || d.via === "credit" || d.via === "trade" ? d.via : "purchase" } : { paid: false };
}
export async function fetchReportPaid(valuationId: string): Promise<boolean> {
  return (await fetchReportEntitlement(valuationId)).paid;
}
