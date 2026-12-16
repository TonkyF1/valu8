import "@/styles/r2.css";
import { useEffect, useState } from "react";
import type { IdleApi } from "@/components/tesla/TeslaFlow";
import { HistoryCheckButton } from "@/components/report/HistoryCheckButton";
import { DirFaq, SiteLinks } from "@/components/home/directions/shared";
import { AdvertsBlock, DealBlock, FlowNotes, HOME_REFUND_LINE, MotBlock, NEG, PREMIUM_FEATURES, PRICE, PROOF, Plate, PricesBlock, ReportPreview, Spin, StickyBuy, Tick, goToReg } from "./common";

/** R2 · Cinematic default choice: a studio hero, then Premium pre-selected (Apple/AppleCare style), Free one tap away. */
function Chooser({ api }: { api: IdleApi }) {
  const [premium, setPremium] = useState(true);
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent).detail; if (typeof d?.premium === "boolean") setPremium(d.premium); };
    window.addEventListener("valu8:reg", on);
    return () => window.removeEventListener("valu8:reg", on);
  }, []);
  const go = () => (premium ? api.startPremium() : api.startFree());
  return (
    <form className="r2-panel" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <label htmlFor="home-reg" className="sr-only">Registration</label>
      <Plate api={api} cls="r2-plate" />
      <div className="r2-opts" role="radiogroup" aria-label="Choose your report">
        <button type="button" role="radio" aria-checked={premium} className={"r2-opt" + (premium ? " on" : "")} onClick={() => setPremium(true)}>
          <span className="r2-radio" aria-hidden />
          <span className="r2-opt-t"><b>Premium Report</b><small>Every price, your deal numbers, MOT costs, PDF</small></span>
          <span className="r2-opt-p">{PRICE}</span>
          <span className="r2-rec">Recommended</span>
        </button>
        <button type="button" role="radio" aria-checked={!premium} className={"r2-opt" + (!premium ? " on" : "")} onClick={() => setPremium(false)}>
          <span className="r2-radio" aria-hidden />
          <span className="r2-opt-t"><b>Free valuation</b><small>Private-sale estimate and MOT history</small></span>
          <span className="r2-opt-p">£0</span>
        </button>
      </div>
      {premium
        ? <button type="submit" className="r2-go" data-testid="premium-landing" disabled={api.busy}>{api.busy ? <><Spin />Checking the car</> : <>Continue · {PRICE}</>}</button>
        : <button type="submit" className="r2-go free" data-testid="free-valuation" disabled={api.busy}>{api.busy ? <><Spin />Checking the car</> : <>Get free valuation</>}</button>}
      <p className="r2-fine">{premium ? HOME_REFUND_LINE : "No email needed. Upgrade any time from your result."}</p>
      <FlowNotes api={api} />
    </form>
  );
}

export function R2Hero(api: IdleApi) {
  return (
    <div className="r2-hero">
      <div className="r2-stage" aria-hidden><img src="/cars/m/rangerover-l405.svg" alt="" width="1200" height="520" /></div>
      <div className="r2-copy">
        <h1 id="t8-h" className="r2-kicker">Free car valuation by registration</h1>
        <p className="r2-display">Don't guess.<br />Know.</p>
        <p className="r2-sub">The price of any UK car, from {PROOF[0].v} real adverts.</p>
      </div>
      <Chooser api={api} />
    </div>
  );
}

function Story({ id, eyebrow, title, body, children, flip }: { id: string; eyebrow: string; title: JSX.Element; body: string; children: JSX.Element; flip?: boolean }) {
  return (
    <section className={"hk-rv r2-story" + (flip ? " flip" : "")} aria-labelledby={id}>
      <div className="r2-story-t">
        <p className="r2-eyebrow">{eyebrow}</p>
        <h2 id={id} className="r2-h2">{title}</h2>
        <p className="r2-body">{body}</p>
      </div>
      <div className="r2-story-x rp">{children}</div>
    </section>
  );
}

export function R2Below() {
  return (
    <div className="r2">
      <Story id="r2-a" eyebrow="Every price" title={<>Three prices.<br /><span>One car.</span></>} body="A dealer will sell it for one number, buy it for another, and a private buyer will pay something in between. The Premium Report shows all three for the exact car.">
        <PricesBlock />
      </Story>
      <Story flip id="r2-b" eyebrow="Your deal numbers" title={<>Walk in<br /><span>with your numbers.</span></>} body={`Buying? Open at ${NEG.opening} and know where to settle. Selling? Know the lowest offer worth taking. No haggling in the dark.`}>
        <DealBlock />
      </Story>
      <Story id="r2-c" eyebrow="Real adverts" title={<>See the market<br /><span>for yourself.</span></>} body="Every price is built from real UK adverts for the same make, model, year and mileage. The report lists the closest ones, with their asking prices.">
        <AdvertsBlock n={4} />
      </Story>
      <Story flip id="r2-d" eyebrow="MOT decoded" title={<>The MOT,<br /><span>in pounds.</span></>} body="Repair cost bands for every advisory on the latest MOT, and the mileage checked across every test. Know what a buyer will spot before they do.">
        <MotBlock />
      </Story>

      <section className="hk-rv r2-offer" aria-labelledby="r2-o">
        <div className="r2-offer-in">
          <ReportPreview cls="r2-offer-rp" />
          <div className="r2-offer-t">
            <h2 id="r2-o" className="r2-h2">One report.<br /><span className="t">{PRICE}.</span></h2>
            <p className="r2-body">One-off. No subscription, no account needed to look.</p>
            <ul>{PREMIUM_FEATURES.map((f) => <li key={f.k}><Tick />{f.t}</li>)}</ul>
            <button type="button" className="r2-go" onClick={() => goToReg(true)}>Get the Premium Report</button>
            <p className="r2-fine l">{HOME_REFUND_LINE}</p>
            <button type="button" className="r2-freelink" onClick={() => goToReg(false)}>Just want the free valuation? Start here</button>
          </div>
        </div>
      </section>

      <section className="hk-rv r2-proof" aria-labelledby="r2-p">
        <h2 id="r2-p" className="sr-only">Why trust Valu8</h2>
        <dl>{PROOF.map((p) => <div key={p.l}><dd>{p.v}</dd><dt>{p.l}</dt></div>)}</dl>
        <p>We don't buy cars, so there's no reason to lowball you. Official DVSA and DVLA records. ICO registered, ZC283979.</p>
      </section>
      <div className="r2-hc"><HistoryCheckButton variant="line" placement="home" className="py-2" /></div>
      <DirFaq cls="r2" />
      <SiteLinks cls="r2" />
      <StickyBuy />
    </div>
  );
}
