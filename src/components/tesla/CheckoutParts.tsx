/** Small, Stripe-free pieces of the checkout sheet, shared by the homepage flow and the report page. */
import type { Intent } from "@/lib/intent";
import { IntentSwitch } from "@/components/IntentSwitch";
import { LOCKED_ROWS, MONEY_BACK, PREMIUM_CTA, PREMIUM_NAME, includesFor } from "./premium";

/** One compact line above the wallets: the car and the price. Kept short so Apple Pay / Google Pay sit on the first screen. */
export function CheckoutIntro({ car, carSrc }: { car?: { name: string; registration?: string | null }; carSrc?: string; intent?: Intent }) {
  if (!car) return null;
  return (
    <div className="t8-co-car t8-co-car-slim" style={carSrc ? undefined : { paddingLeft: 14 }} data-testid="checkout-car">
      {carSrc && <img src={carSrc} alt="" width={64} height={36} />}
      <div className="t8-co-tx">
        <div className="t8-co-n">{car.name}</div>
        {car.registration && <span className="t8-mp"><img src="/uk-flag.svg" alt="" /><span>{car.registration.toUpperCase()}</span></span>}
      </div>
      <div className="t8-co-pr">£2.99</div>
    </div>
  );
}

/** What's in the report, and who it is for: folded away below the payment form (the result card already listed it). */
export function CheckoutIncludes({ intent }: { intent: Intent }) {
  return (
    <details className="t8-wi t8-wi-fold" data-testid="premium-includes">
      <summary>What's in your {PREMIUM_NAME}<span aria-hidden>+</span></summary>
      <div className="v8-forl"><span>This report is for</span><IntentSwitch size="xs" where="checkout" /></div>
      <ul key={intent}>
        {includesFor(intent).map((i) => (
          <li key={i}><svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="8.25" fill="rgba(0,214,200,.14)" stroke="#00D6C8" strokeWidth="1.2" /><path d="M5.6 9.2l2.2 2.2 4.6-4.7" stroke="#1AFFF0" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{i}</span></li>
        ))}
      </ul>
    </details>
  );
}

/** Report page: the inline unlock under the price opens the page's checkout sheet (ReportCheckout listens). */
export const OPEN_CHECKOUT_EVENT = "v8:open-checkout";

/**
 * Phones only: "Unlock Premium Report · £2.99" straight under the price, with a few blurred teaser lines.
 * The blurred values are fixed placeholders (never this car's figures), so nothing paid-for is in the page.
 */
export function PriceUnlock({ intent, onUnlock, where, rows: count = 3 }: { intent: Intent; onUnlock: () => void; where: "home" | "report"; rows?: number }) {
  const rows = LOCKED_ROWS[intent].slice(0, count);
  return (
    <div className="v8-pu" data-testid="price-unlock" data-where={where}>
      <ul className="v8-pu-rows" aria-label={`In your ${PREMIUM_NAME}`}>
        {rows.map((r) => (
          <li key={r.label}>
            <span className="t">{r.label}</span>
            <span className="v" aria-hidden="true">{r.money ? "£0,000" : "Ready to copy"}</span>
            <span className="sr-only">Locked</span>
          </li>
        ))}
      </ul>
      <button type="button" className="t8-btn v8-pu-btn" data-testid="price-unlock-button" onClick={onUnlock}>{PREMIUM_CTA}</button>
      <p className="v8-pu-note">One-off payment. {MONEY_BACK}</p>
    </div>
  );
}
