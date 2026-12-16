import "@/styles/r3.css";
import type { IdleApi } from "@/components/tesla/TeslaFlow";
import { HistoryCheckButton } from "@/components/report/HistoryCheckButton";
import { DirFaq, SiteLinks } from "@/components/home/directions/shared";
import { FlowNotes, HOME_REFUND_LINE, PREMIUM_FEATURES, PRICE, PROOF, Plate, ReportPreview, Spin, StickyBuy, Tick, goToReg } from "./common";

/** R3 · Plans: Linear/Revolut-style tiers. One plate, two plans, Premium highlighted and recommended. */
const ROWS: [string, boolean, boolean][] = [
  ["Private-sale estimate", true, true],
  ["Confidence level and data behind it", true, true],
  ["Official DVSA MOT history", true, true],
  ["DVLA vehicle details", true, true],
  ["Dealer and part-exchange prices", false, true],
  ["Negotiation numbers for buying or selling", false, true],
  ["The closest real UK adverts", false, true],
  ["MOT advisory repair costs", false, true],
  ["Advert text, ready to post", false, true],
  ["PDF to keep", false, true],
];

export function R3Hero(api: IdleApi) {
  return (
    <div className="r3-hero">
      <div className="r3-head">
        <h1 id="t8-h" className="r3-kicker">Free car valuation by registration</h1>
        <p className="r3-display">Know exactly<br />what it's worth.</p>
      </div>
      <form className="r3-form" onSubmit={(e) => { e.preventDefault(); api.startPremium(); }}>
        <label htmlFor="home-reg" className="r3-label">Enter a registration</label>
        <Plate api={api} cls="r3-plate" />
        <div className="r3-plans">
          <div className="r3-plan p">
            <div className="r3-plan-hd"><b>Premium Report</b><span className="r3-tag">Recommended</span></div>
            <p className="r3-price">{PRICE}<small>one-off</small></p>
            <ul className="r3-pts"><li><Tick />Dealer, part-exchange and private prices</li><li><Tick />Your negotiation numbers</li><li><Tick />MOT repair costs and a PDF</li></ul>
            <button type="submit" className="r3-buy" data-testid="premium-landing" disabled={api.busy}>{api.busy && api.premiumBusy ? <><Spin />Checking the car</> : <>Get Premium Report</>}</button>
            <p className="r3-fine">{HOME_REFUND_LINE}</p>
          </div>
          <div className="r3-plan f">
            <div className="r3-plan-hd"><b>Free valuation</b><span className="r3-pricef">£0</span></div>
            <p className="r3-fdesc">Private-sale estimate and MOT history. No email needed.</p>
            <ul className="r3-pts f"><li><Tick />Private-sale estimate</li><li><Tick />Confidence level and data behind it</li><li><Tick />Official DVSA MOT history</li></ul>
            <button type="button" className="r3-ghost" data-testid="free-valuation" disabled={api.busy} onClick={api.startFree}>{api.busy && !api.premiumBusy ? <><Spin />Checking</> : <>Get free valuation</>}</button>
          </div>
        </div>
        <FlowNotes api={api} />
      </form>
    </div>
  );
}

export function R3Below() {
  return (
    <div className="r3">
      <section className="hk-rv r3-sec r3-preview" aria-labelledby="r3-pv">
        <div className="r3-pv-t">
          <p className="r3-eyebrow">The Premium Report</p>
          <h2 id="r3-pv" className="r3-h2">This is what<br />{PRICE} gets you.</h2>
          <p className="r3-body">Not a single number. Every price for the exact car, the adverts behind them, what to offer or accept, and what the MOT will cost you.</p>
          <ol className="r3-feat">{PREMIUM_FEATURES.map((f, i) => <li key={f.k}><span>{String(i + 1).padStart(2, "0")}</span><div><b>{f.t}</b><p>{f.b}</p></div></li>)}</ol>
        </div>
        <ReportPreview cls="r3-rp" />
      </section>

      <section className="hk-rv r3-sec" aria-labelledby="r3-cmp">
        <h2 id="r3-cmp" className="r3-h2 c">Compare.</h2>
        <div className="r3-table" role="table" aria-label="Free valuation compared with the Premium Report">
          <div className="r3-tr r3-th" role="row"><span role="columnheader" /><span role="columnheader">Free<small>£0</small></span><span role="columnheader" className="p">Premium<small>{PRICE}</small></span></div>
          {ROWS.map(([l, f, p]) => (
            <div className="r3-tr" role="row" key={l}><span role="cell">{l}</span><span role="cell">{f ? <Tick /> : <i aria-label="Not included">–</i>}</span><span role="cell" className="p">{p && <Tick />}</span></div>
          ))}
          <div className="r3-tr r3-tf" role="row"><span role="cell" /><span role="cell"><button type="button" className="r3-ghost s" onClick={() => goToReg(false)}>Free</button></span><span role="cell" className="p"><button type="button" className="r3-buy s" onClick={() => goToReg(true)}>Get Premium</button></span></div>
        </div>
        <p className="r3-fine c">{HOME_REFUND_LINE}</p>
      </section>

      <section className="hk-rv r3-sec r3-proof" aria-labelledby="r3-pr">
        <h2 id="r3-pr" className="sr-only">Why trust Valu8</h2>
        <dl>{PROOF.map((p) => <div key={p.l}><dd>{p.v}</dd><dt>{p.l}</dt></div>)}<div><dd>0</dd><dt>cars we buy, so no reason to lowball you</dt></div></dl>
        <p className="r3-src">Prices from real UK adverts. MOT history from DVSA, vehicle details from DVLA. ICO registered, ZC283979.</p>
      </section>
      <div className="r3-hc"><HistoryCheckButton variant="line" placement="home" className="py-2" /></div>
      <DirFaq cls="r3" />
      <SiteLinks cls="r3" />
      <StickyBuy />
    </div>
  );
}
