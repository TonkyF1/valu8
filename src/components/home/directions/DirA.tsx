import "@/styles/dirA.css";
import { HOME_FIGURES, HOME_REFUND_LINE, PRICED_MAKES, PRICED_MODELS, SAMPLE } from "@/data/homeHook";
import { HistoryCheckButton } from "@/components/report/HistoryCheckButton";
import { Check, DirFaq, FREE_ITEMS, PREMIUM_ITEMS, SiteLinks, goToReg } from "./shared";

/** A · Cinematic: one statement, the car lit like a studio shot, the plate as a floating glass control. */
export function LeadA() {
  return <p className="hda-statement">Know the number.</p>;
}
export const AsideA = () => null;

export function BelowA() {
  const [px, priv, dealer] = SAMPLE.rows;
  return (
    <div className="hda">
      <section className="hk-rv hda-sec hda-sample" aria-labelledby="hda-s1">
        <p className="hda-kick">Sample valuation</p>
        <h2 id="hda-s1" className="hda-h2">Three prices.<br />One plate.</h2>
        <div className="hda-car"><img src={SAMPLE.image} alt="" width={960} height={540} loading="lazy" decoding="async" /></div>
        <p className="hda-ex"><span>Example</span>2016 Ford Focus · 62,000 miles</p>
        <p className="hda-big">{priv.text}</p>
        <p className="hda-cap">Private sale · Free</p>
        <div className="hda-pair">
          <div><p className="hda-mid">{px.text}</p><p className="hda-cap">Part-exchange · Premium</p></div>
          <div><p className="hda-mid">{dealer.text}</p><p className="hda-cap">Dealer forecourt · Premium</p></div>
        </div>
        <p className="hda-note">{SAMPLE.note}</p>
      </section>

      <section className="hk-rv hda-sec hda-figure" aria-labelledby="hda-s2">
        <p className="hda-giant">{HOME_FIGURES[0].value}</p>
        <h2 id="hda-s2" className="hda-h2s">UK car adverts behind every valuation.</h2>
        <p className="hda-sub">{PRICED_MODELS} models and {PRICED_MAKES} makes with typical prices.</p>
      </section>

      <section className="hk-rv hda-sec" aria-labelledby="hda-s3">
        <h2 id="hda-s3" className="hda-h2">We don't<br />buy cars.</h2>
        <p className="hda-lead">So we've no reason to lowball you. Just the number, from the market, with the official DVSA MOT history behind it.</p>
        <p className="hda-ico">ICO registered · ZC283979</p>
      </section>

      <section className="hk-rv hda-sec hda-plans" aria-labelledby="hda-s4">
        <h2 id="hda-s4" className="hda-h2">Free to value.<br /><span>£2.99 to make the deal.</span></h2>
        <div className="hda-cols">
          <div className="hda-col">
            <p className="hda-col-h">Free valuation</p>
            <p className="hda-price">£0</p>
            <ul>{FREE_ITEMS.map((t) => <li key={t}><Check />{t}</li>)}</ul>
            <button type="button" className="hda-ghost" onClick={() => goToReg(false)}>Value a car free</button>
          </div>
          <div className="hda-col p">
            <p className="hda-col-h">Premium Report</p>
            <p className="hda-price">£2.99</p>
            <ul>{PREMIUM_ITEMS.map((t) => <li key={t}><Check />{t}</li>)}</ul>
            <button type="button" className="hda-solid" onClick={() => goToReg(true)}>Get the Premium Report</button>
            <p className="hda-refund">One-off payment. {HOME_REFUND_LINE}</p>
          </div>
        </div>
      </section>

      <div className="hda-hc"><HistoryCheckButton variant="line" placement="home" className="py-2" /></div>
      <DirFaq cls="hda" />

      <section className="hk-rv hda-sec hda-end" aria-labelledby="hda-s6">
        <h2 id="hda-s6" className="hda-h2">Before you deal,<br />know the number.</h2>
        <button type="button" className="hda-solid lg" onClick={() => goToReg(false)}>Value your car</button>
        <p className="hda-cap">Free · No email needed</p>
      </section>
      <SiteLinks cls="hda" />
    </div>
  );
}
