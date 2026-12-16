import "@/styles/r1.css";
import type { IdleApi } from "@/components/tesla/TeslaFlow";
import { HistoryCheckButton } from "@/components/report/HistoryCheckButton";
import { DirFaq, SiteLinks } from "@/components/home/directions/shared";
import { AdvertsBlock, DealBlock, FREE_FEATURES, FlowNotes, HOME_REFUND_LINE, MotBlock, PREMIUM_FEATURES, PRICE, PROOF, Plate, PricesBlock, ReportPreview, Spin, StickyBuy, Tick, goToReg } from "./common";

/** R1 · The Report: the product is the hero. Plate first, Premium is the default action, free is a quiet link. */
export function R1Hero(api: IdleApi) {
  return (
    <div className="r1-hero">
      <div className="r1-copy">
        <h1 id="t8-h" className="r1-kicker">Free car valuation by registration</h1>
        <p className="r1-display">Every price.<br /><span>One report.</span></p>
        <p className="r1-sub">Dealer, part-exchange and private prices, your negotiation numbers and the MOT decoded. <span className="nw">{PRICE}, one-off.</span></p>
        <form className="r1-form" onSubmit={(e) => { e.preventDefault(); api.startPremium(); }}>
          <label htmlFor="home-reg" className="sr-only">Registration</label>
          <Plate api={api} cls="r1-plate" />
          <button type="submit" className="r1-buy" data-testid="premium-landing" disabled={api.busy}>
            {api.busy && api.premiumBusy ? <><Spin />Checking the car</> : <>Get the Premium Report <span className="r1-buy-p">{PRICE}</span></>}
          </button>
          <div className="r1-alt">
            <span className="r1-refund">{HOME_REFUND_LINE}</span>
          </div>
          <button type="button" className="r1-free" data-testid="free-valuation" disabled={api.busy} onClick={api.startFree}>
            {api.busy && !api.premiumBusy ? <><Spin />Checking</> : <>Or get a free valuation<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5L10.5 8L6 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></>}
          </button>
          <FlowNotes api={api} />
          {!api.signedIn && !api.guestLimit && <p className="r1-cap">Free guest valuations are limited each day. No email needed.</p>}
        </form>
      </div>
      <div className="r1-visual"><ReportPreview cls="rp-paper r1-report" /></div>
    </div>
  );
}

const EXCERPT: Record<string, () => JSX.Element> = { prices: PricesBlock, deal: DealBlock, adverts: () => <AdvertsBlock n={3} />, mot: MotBlock };

export function R1Below() {
  return (
    <div className="r1">
      <section className="hk-rv r1-sec r1-inside" aria-labelledby="r1-in">
        <p className="r1-eyebrow">Inside the Premium Report</p>
        <h2 id="r1-in" className="r1-h2">Everything you need<br /><span>to make the deal.</span></h2>
        <ol className="r1-chapters">
          {PREMIUM_FEATURES.map((f, i) => {
            const X = EXCERPT[f.k];
            return (
              <li key={f.k} className={X ? "has-x" : ""}>
                <div className="r1-ch-t"><span>{String(i + 1).padStart(2, "0")}</span><h3>{f.t}</h3><p>{f.b}</p></div>
                {X && <div className="r1-ch-x rp"><X /></div>}
              </li>
            );
          })}
        </ol>
        <p className="r1-ex-note">Figures shown are an example for a 2016 Ford Focus with 62,000 miles. Adverts are real UK asking prices.</p>
      </section>

      <section className="hk-rv r1-sec r1-plans" aria-labelledby="r1-pl">
        <h2 id="r1-pl" className="r1-h2 c">Pick your report.</h2>
        <div className="r1-cards">
          <div className="r1-card p">
            <div className="r1-card-hd"><span className="r1-tag">Recommended</span></div>
            <h3>Premium Report</h3>
            <p className="r1-price">{PRICE}<small>one-off</small></p>
            <ul>{PREMIUM_FEATURES.map((f) => <li key={f.k}><Tick />{f.t}</li>)}<li><Tick />Everything in the free valuation</li></ul>
            <button type="button" className="r1-buy" onClick={() => goToReg(true)}>Get the Premium Report</button>
            <p className="r1-card-note">{HOME_REFUND_LINE}</p>
          </div>
          <div className="r1-card">
            <div className="r1-card-hd" />
            <h3>Free valuation</h3>
            <p className="r1-price">£0<small>no email needed</small></p>
            <ul>{FREE_FEATURES.map((f) => <li key={f}><Tick />{f}</li>)}</ul>
            <button type="button" className="r1-ghost" onClick={() => goToReg(false)}>Get a free valuation</button>
          </div>
        </div>
      </section>

      <section className="hk-rv r1-sec r1-proof" aria-labelledby="r1-pr">
        <h2 id="r1-pr" className="r1-h2 c">Built on the market.<br /><span>Not on a sales pitch.</span></h2>
        <dl className="r1-figs">{PROOF.map((p) => <div key={p.l}><dd>{p.v}</dd><dt>{p.l}</dt></div>)}</dl>
        <ul className="r1-trust">
          <li><b>We don't buy cars.</b> So there's no reason to lowball you.</li>
          <li><b>Official records.</b> DVSA MOT history and DVLA vehicle details.</li>
          <li><b>ICO registered.</b> Reference ZC283979.</li>
        </ul>
      </section>
      <div className="r1-hc"><HistoryCheckButton variant="line" placement="home" className="py-2" /></div>
      <DirFaq cls="r1" />
      <SiteLinks cls="r1" />
      <StickyBuy />
    </div>
  );
}
