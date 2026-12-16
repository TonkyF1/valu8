import "@/styles/rcommon.css";
import { useEffect, useState } from "react";
import { goToReg } from "@/components/home/BuyerSellerSections";
import { HOME_FIGURES, HOME_REFUND_LINE, SAMPLE } from "@/data/homeHook";
import type { IdleApi } from "@/components/tesla/TeslaFlow";
import { GuestLimit } from "@/components/tesla/TeslaFlow";
import { Link } from "react-router-dom";

export { goToReg, HOME_REFUND_LINE };
const gbp = (n: number) => "£" + n.toLocaleString("en-GB");
const r50 = (n: number) => Math.floor(n / 50) * 50;
export const [PX, PRIV, DEALER] = SAMPLE.rows;
const P = (PRIV.lo + PRIV.hi) / 2;
/** Example negotiation numbers, worked out the way the report does (buyerGuide OPENING_FACTOR 0.93; seller lowest = private low). */
export const NEG = { opening: gbp(r50(P * 0.93)), settle: gbp(r50(P)), ask: gbp(PRIV.hi), lowest: gbp(PRIV.lo) };
/** Real UK adverts for 2016 Ford Focus cars near 62,000 miles (Supabase market_listings, seen Nov 2026). Asking prices, not sold prices. */
export const REAL_ADVERTS = [
  { trim: "Zetec", miles: 59933, price: 5995, seller: "Dealer" },
  { trim: "Zetec S", miles: 58124, price: 5795, seller: "Dealer" },
  { trim: "Titanium", miles: 57805, price: 5495, seller: "Dealer" },
  { trim: "Titanium", miles: 56000, price: 4800, seller: "Private" },
];
export const PRICE = "£2.99";

/** Only what the paid report really contains (premium.ts PREMIUM_INCLUDES / _BUYING and the part-ex and dealer figures). */
export const PREMIUM_FEATURES = [
  { k: "prices", t: "Dealer and part-exchange prices", b: "Private, part-exchange and dealer figures for the exact car, so you know every number in the room." },
  { k: "deal", t: "Your negotiation numbers", b: "Buying: an opening offer, a negotiation range and how the asking price compares. Selling: an asking price and the lowest offer to accept." },
  { k: "adverts", t: "The closest real adverts", b: "The UK adverts we compared the car with, and their asking prices." },
  { k: "mot", t: "MOT insight with repair costs", b: "Repair cost bands for advisories on the latest MOT, and what a buyer will spot from the record." },
  { k: "advert", t: "Advert text, ready to post", b: "Selling? Get advert copy written from the car's own details, plus where to sell and what to have ready." },
  { k: "pdf", t: "A PDF to keep", b: "The whole report as a PDF, to save, print or show at the deal." },
];
export const FREE_FEATURES = ["Private-sale estimate", "Confidence level and the data behind it", "Official DVSA MOT history", "Vehicle details from DVLA records"];
export const PROOF = [
  { v: HOME_FIGURES[0].value, l: "UK car adverts analysed" },
  { v: HOME_FIGURES[1].value, l: "models with typical prices" },
  { v: HOME_FIGURES[2].value, l: "makes covered" },
];

export function Plate({ api, cls = "" }: { api: IdleApi; cls?: string }) {
  return (
    <div className={"reg-plate " + cls}><div className="reg-plate-inner">
      <div className="reg-plate-badge" aria-hidden><img src="/uk-flag.svg" alt="" /><b>UK</b></div>
      <input {...api.inputProps} />
    </div></div>
  );
}
export const Spin = () => <span className="rc-spin" aria-hidden />;

/** Errors and the daily guest cap, straight from the flow. */
export function FlowNotes({ api }: { api: IdleApi }) {
  return (<>
    {api.err && <p className="rc-err" role="alert">{api.err} <Link to="/valuation/new?manual=1">Enter details by hand</Link></p>}
    {api.guestLimit && <GuestLimit message={api.guestLimit} premium={false} />}
  </>);
}

const Tick = () => <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.4l2.9 2.9 6.1-6.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export { Tick };

export function PricesBlock() {
  return (
    <div className="rp-prices">
      {[DEALER, PRIV, PX].map((r) => (
        <div key={r.key} className={"rp-price " + r.key}>
          <span className="l">{r.label}</span>
          <b>{r.text}</b>
          <em>{r.tier === "Free" ? "Free" : "Premium"}</em>
        </div>
      ))}
    </div>
  );
}
export function DealBlock() {
  return (
    <div className="rp-deal">
      <div><span className="l">Buying · opening offer</span><b>{NEG.opening}</b><small>Aim to settle by {NEG.settle}</small></div>
      <div><span className="l">Selling · advertise at</span><b>{NEG.ask}</b><small>Lowest offer to accept {NEG.lowest}</small></div>
    </div>
  );
}
export function AdvertsBlock({ n = 4 }: { n?: number }) {
  return (
    <div className="rp-ads">
      {REAL_ADVERTS.slice(0, n).map((a, i) => (
        <div key={i} className="rp-ad"><span>2016 Focus {a.trim}</span><span className="m">{a.miles.toLocaleString("en-GB")} mi · {a.seller}</span><b>{gbp(a.price)}</b></div>
      ))}
      <p className="rp-fine">Asking prices from real UK adverts, not sold prices.</p>
    </div>
  );
}
export function MotBlock() {
  return (
    <div className="rp-mot">
      <div className="rp-mot-row"><span className="dot a" /> <span>Advisory: front tyres wearing close to the limit</span><b>£110–£190</b></div>
      <div className="rp-mot-row"><span className="dot a" /> <span>Advisory: rear brake discs lightly corroded</span><b>£150–£260</b></div>
      <div className="rp-mot-row"><span className="dot ok" /> <span>Mileage consistent across every MOT</span><b>Checked</b></div>
    </div>
  );
}

/** A faithful-looking page of the Premium Report for the labelled example car. */
export function ReportPreview({ compact = false, cls = "" }: { compact?: boolean; cls?: string }) {
  return (
    <figure className={"rp " + cls} aria-label="Example Premium Report for a 2016 Ford Focus">
      <div className="rp-top">
        <span className="rp-brand">Valu<b>8</b> <i>Premium Report</i></span>
        <span className="rp-ex">Example</span>
      </div>
      <div className="rp-car">
        <div>
          <p className="rp-name">2016 Ford Focus</p>
          <p className="rp-facts">{SAMPLE.facts}</p>
        </div>
        <img src={SAMPLE.image} alt="" width={960} height={540} loading="lazy" decoding="async" />
      </div>
      <p className="rp-h">Value</p>
      <PricesBlock />
      <p className="rp-h">Your numbers</p>
      <DealBlock />
      {!compact && (<>
        <p className="rp-h">Closest adverts</p>
        <AdvertsBlock n={3} />
        <p className="rp-h">MOT insight</p>
        <MotBlock />
      </>)}
      <div className="rp-foot"><span>Based on {SAMPLE.comps} similar UK adverts</span><span>PDF included</span></div>
    </figure>
  );
}

/** Mobile only: a slim purchase bar once the hero has scrolled away. Free stays one tap away. */
export function StickyBuy({ cls = "" }: { cls?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = document.getElementById("home-reg");
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setOn(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div className={"rc-sticky " + cls + (on ? " on" : "")} aria-hidden={!on}>
      <div className="rc-sticky-t"><b>Premium Report</b><span>{PRICE} one-off · 14-day refund</span></div>
      <button type="button" className="rc-sticky-free" tabIndex={on ? 0 : -1} onClick={() => goToReg(false)}>Free</button>
      <button type="button" className="rc-sticky-go" tabIndex={on ? 0 : -1} onClick={() => goToReg(true)}>Get report</button>
    </div>
  );
}
