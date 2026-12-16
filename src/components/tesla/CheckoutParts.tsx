/** Small, Stripe-free pieces of the checkout sheet, shared by the homepage flow and the report page. */
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Intent } from "@/lib/intent";
import { evidenceChips, isLowConfidence, type ResultEvidence } from "@/lib/resultEvidence";
import { IntentSwitch } from "@/components/IntentSwitch";
import { track } from "@/lib/funnel";
import { askPrefetch, prefetchOnIntent } from "@/lib/checkoutPrefetch";
import { LOCKED_ROWS, MONEY_BACK, PREMIUM_CTA, PREMIUM_NAME, advertsTick, includesFor, unlockLine } from "./premium";

/** offer_view once the offer itself is on screen (every placement, so a click is never counted without a view). It also asks the page to get the checkout ready (checkoutPrefetch). */
export function useOfferView(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([en]) => { if (en?.isIntersecting) { track("offer_view"); askPrefetch(); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
}

/** One compact line above the wallets: the car and the price. Kept short so Apple Pay / Google Pay sit on the first screen. */
export function CheckoutIntro({ car, carSrc, intent }: { car?: { name: string; registration?: string | null }; carSrc?: string; intent?: Intent }) {
  const unlocks = intent ? <p className="t8-co-unl" data-testid="checkout-unlocks">{unlockLine(intent)}</p> : null;
  if (!car) return unlocks;
  return (
    <>
    <div className="t8-co-car t8-co-car-slim" style={carSrc ? undefined : { paddingLeft: 14 }} data-testid="checkout-car">
      {carSrc && <img src={carSrc} alt="" width={64} height={36} />}
      <div className="t8-co-tx">
        <div className="t8-co-n">{car.name}</div>
        {car.registration && <span className="t8-mp"><img src="/uk-flag.svg" alt="" /><span>{car.registration.toUpperCase()}</span></span>}
      </div>
      <div className="t8-co-pr">£2.99</div>
    </div>
    {unlocks}
    </>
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
  const box = useRef<HTMLDivElement>(null);
  useOfferView(box);
  return (
    <div ref={box} className="v8-pu" data-testid="price-unlock" data-where={where}>
      <ul className="v8-pu-rows" aria-label={`In your ${PREMIUM_NAME}`}>
        {rows.map((r) => (
          <li key={r.label}>
            <span className="t">{r.label}</span>
            <span className="v" aria-hidden="true">{r.money ? "£0,000" : "Ready to copy"}</span>
            <span className="sr-only">Locked</span>
          </li>
        ))}
      </ul>
      <button type="button" className="t8-btn v8-pu-btn" data-testid="price-unlock-button" onClick={onUnlock} {...prefetchOnIntent}>{PREMIUM_CTA}</button>
      <p className="v8-pu-note">One-off payment. {MONEY_BACK}</p>
    </div>
  );
}

/** Under the headline price: what the figure is built from (adverts, MOT tests, confidence), and how to tighten a wide range. */
export function EvidenceChips({ evidence, onRefine }: { evidence: ResultEvidence | null; onRefine?: () => void }) {
  const chips = evidenceChips(evidence);
  if (chips.length === 0) return null;
  const low = isLowConfidence(evidence);
  return (
    <div className="v8-evw" data-testid="result-evidence">
      <ul className="v8-ev-chips" aria-label="What this price is based on">
        {chips.map((c) => <li key={c.key} data-tone={c.tone}>{c.tone && <i aria-hidden />}{c.text}</li>)}
      </ul>
      {low && (
        <p className="v8-ev-note">
          Cars like this vary a lot, so the range is wide. {onRefine && <button type="button" className="v8-ev-link" onClick={onRefine}>Add trim or photos to tighten it</button>}
        </p>
      )}
    </div>
  );
}

/** Fixed illustrations only: never this car's figures, so nothing paid-for is ever in the page. */
const PREVIEW: Record<Intent, { title: string; cells: [string, string]; ad: string; ticks: string[] }> = {
  selling: {
    title: "Know what to ask, and the lowest offer to accept.",
    cells: ["Suggested asking price", "Lowest offer to accept"],
    ad: "Ready-to-post advert",
    ticks: ["Repair cost bands for MOT advisories", "What a buyer will spot", "PDF report to keep"],
  },
  buying: {
    title: "Know what to pay, and where to open.",
    cells: ["Suggested opening offer", "Negotiation range"],
    ad: "Asking price check",
    ticks: ["Repair cost bands for the MOT advisories", "What to check, from the MOT record", "PDF report to keep"],
  },
};

const LockIcon = () => (
  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.8" stroke="currentColor" strokeWidth="1.4" /><path d="M5.2 7V5.2a2.8 2.8 0 015.6 0V7" stroke="currentColor" strokeWidth="1.4" /></svg>
);

/**
 * Phones only, under the headline price: what the £2.99 Premium Report holds, with locked fixed placeholders.
 * Replaces the plain blurred rows on the home result (the report page keeps PriceUnlock).
 */
export function PremiumPreview({ intent, onUnlock, adverts }: { intent: Intent; onUnlock: () => void; adverts?: number | null }) {
  const c = PREVIEW[intent];
  const ticks = [advertsTick(adverts), ...c.ticks];
  const box = useRef<HTMLDivElement>(null);
  useOfferView(box);
  return (
    <div ref={box} className="v8-pu v8-pp" data-testid="price-unlock" data-where="home">
      <div className="v8-pp-card">
        <div className="v8-pp-eb">Premium Report · £2.99</div>
        <h2 className="v8-pp-h">{c.title}</h2>
        <div className="v8-pp-grid">
          {c.cells.map((label) => (
            <div key={label} className="v8-pp-cell">
              <small>{label}</small>
              <b aria-hidden="true">£0,000</b>
              <span className="sr-only">Locked</span>
              <em><LockIcon />For this car</em>
            </div>
          ))}
        </div>
        <div className="v8-pp-ad">
          <small>{c.ad}</small>
          <p aria-hidden="true">Well kept, long MOT, full service history. Drives beautifully and ready to go.</p>
          <span className="sr-only">Locked</span>
        </div>
        <ul className="v8-pp-ticks" aria-label={`In your ${PREMIUM_NAME}`}>
          {ticks.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <button type="button" className="t8-btn v8-pu-btn" data-testid="price-unlock-button" onClick={onUnlock} {...prefetchOnIntent}>{PREMIUM_CTA}</button>
        <p className="v8-pu-note">One-off payment. {MONEY_BACK}</p>
        <p className="v8-pp-links"><a href="/example-report" target="_blank" rel="noopener">See an example report →</a><span>Secure payment by Stripe</span></p>
      </div>
    </div>
  );
}

/**
 * Phones only: a slim unlock bar once the offer on the page has scrolled out of view (and gone again at the card further down).
 * Watches the in-page unlock buttons so it never doubles one that is on screen.
 */
export function StickyUnlockBar({ priceText, onUnlock }: { priceText: string; onUnlock: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="price-unlock-button"], [data-testid="offer-button"]'));
    if (targets.length === 0 || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<Element>();
    // Not near the footer: the bar would only cover the links there.
    const update = () => setShow(visible.size === 0 && window.scrollY > 240 && window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 360);
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) { if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target); }
      update();
    }, { rootMargin: "-56px 0px -72px 0px" });
    targets.forEach((t) => io.observe(t));
    window.addEventListener("scroll", update, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", update); };
  }, []);
  return (
    <div className="v8-sb" data-show={show ? "1" : "0"} data-testid="sticky-unlock" aria-hidden={!show}>
      <div className="v8-sb-tx"><small>Private sale</small><strong>{priceText}</strong></div>
      <button type="button" className="v8-sb-btn" tabIndex={show ? 0 : -1} onClick={onUnlock} {...prefetchOnIntent}>Unlock · £2.99</button>
    </div>
  );
}
