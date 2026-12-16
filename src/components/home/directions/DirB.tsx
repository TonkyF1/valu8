import "@/styles/dirB.css";
import { HOME_FIGURES, HOME_REFUND_LINE, SAMPLE, TRUST_POINTS } from "@/data/homeHook";
import { HistoryCheckButton } from "@/components/report/HistoryCheckButton";
import { Check, DirFaq, SiteLinks, goToReg } from "./shared";

const gbpK = (n: number) => "£" + (n / 1000).toLocaleString("en-GB") + "k";

/** B · Editorial precision: crisp type, one valuation instrument as the centrepiece, data told plainly. */
export function LeadB() {
  return <p className="hdb-lead">Priced from {HOME_FIGURES[0].value} real UK car adverts. Free, no email needed.</p>;
}

export function AsideB() {
  const lo = Math.floor(Math.min(...SAMPLE.rows.map((r) => r.lo)) / 1000) * 1000;
  const hi = Math.ceil(Math.max(...SAMPLE.rows.map((r) => r.hi)) / 1000) * 1000;
  const pct = (n: number) => ((n - lo) / (hi - lo)) * 100;
  const ticks: number[] = [];
  for (let t = lo; t <= hi; t += 500) ticks.push(t);
  return (
    <section className="hdb-inst" aria-labelledby="hdb-inst-h">
      <div className="hdb-inst-hd">
        <div>
          <h2 id="hdb-inst-h" className="hdb-eyebrow">Sample valuation</h2>
          <p className="hdb-inst-t">Example: 2016 Ford Focus</p>
          <p className="hdb-inst-s">{SAMPLE.facts}</p>
        </div>
        <img src={SAMPLE.image} alt="" width={960} height={540} loading="lazy" decoding="async" />
      </div>
      <div className="hdb-lanes">
        {SAMPLE.rows.map((r) => (
          <div key={r.key} className={`hdb-lane ${r.key}`}>
            <div className="hdb-lane-hd"><span>{r.label}<em>{r.tier}</em></span><b>{r.text}</b></div>
            <div className="hdb-track" aria-hidden="true">
              {ticks.map((t) => <i key={t} className={t % 1000 === 0 ? "k" : ""} style={{ left: `${pct(t)}%` }} />)}
              <s style={{ left: `${pct(r.lo)}%`, width: `${pct(r.hi) - pct(r.lo)}%` }} />
            </div>
          </div>
        ))}
        <div className="hdb-axis" aria-hidden="true">
          {ticks.filter((t) => t % 1000 === 0).map((t) => <span key={t} style={{ left: `${pct(t)}%` }}>{gbpK(t)}</span>)}
        </div>
      </div>
      <p className="hdb-inst-foot">Based on {SAMPLE.comps} similar UK adverts, adjusted for age and mileage. Example only, not your car.</p>
    </section>
  );
}

const ROWS: [string, boolean][] = [
  ["Private-sale estimate", true], ["Confidence level and the data behind it", true], ["Official DVSA MOT history", true], ["Vehicle details from DVLA records", true],
  ["Part-exchange and dealer prices", false], ["Opening offer and negotiation range", false], ["Asking price, lowest offer and advert text", false], ["Closest UK adverts compared, plus a PDF", false],
];

export function BelowB() {
  return (
    <div className="hdb">
      <section className="hk-rv hdb-sec" aria-labelledby="hdb-how">
        <h2 id="hdb-how" className="hdb-h2">How we got there.</h2>
        <p className="hdb-sub">Every valuation follows the same three steps. Here is the example above.</p>
        <ol className="hdb-story">
          <li><span className="n">{SAMPLE.comps}</span><h3>Similar adverts</h3><p>2016 Focus adverts with 40,000 to 80,000 miles, from across the UK.</p></li>
          <li><span className="n">62k</span><h3>Adjusted to the car</h3><p>Each advert is weighed for age and adjusted to this car's 62,000 miles, then checked against the MOT record.</p></li>
          <li><span className="n">3</span><h3>Prices that matter</h3><p>Private sale for free. Part-exchange and dealer in the Premium Report.</p></li>
        </ol>
      </section>

      <section className="hk-rv hdb-sec" aria-labelledby="hdb-figs">
        <h2 id="hdb-figs" className="hdb-h2">Built on the market.<br /><span>Not on guesswork.</span></h2>
        <dl className="hdb-figs">
          {HOME_FIGURES.map((f) => <div key={f.label}><dd>{f.value}</dd><dt>{f.label}</dt></div>)}
        </dl>
      </section>

      <section className="hk-rv hdb-sec" aria-labelledby="hdb-cmp">
        <h2 id="hdb-cmp" className="hdb-h2">Free to value.<br /><span>£2.99 to make the deal.</span></h2>
        <div className="hdb-table" role="table" aria-label="Free valuation compared with the Premium Report">
          <div className="hdb-tr hdb-th" role="row">
            <span role="columnheader" />
            <span role="columnheader"><b>Free</b><small>£0</small></span>
            <span role="columnheader" className="p"><b>Premium</b><small>£2.99</small></span>
          </div>
          {ROWS.map(([t, free]) => (
            <div key={t} className="hdb-tr" role="row">
              <span role="cell">{t}</span>
              <span role="cell">{free ? <Check /> : <i className="dash" aria-label="Not included" />}</span>
              <span role="cell" className="p"><Check /></span>
            </div>
          ))}
        </div>
        <div className="hdb-cta2">
          <button type="button" className="hdb-ghost" onClick={() => goToReg(false)}>Value a car free</button>
          <button type="button" className="hdb-solid" onClick={() => goToReg(true)}>Get Premium · £2.99</button>
        </div>
        <p className="hdb-refund">One-off payment. {HOME_REFUND_LINE}</p>
      </section>

      <section className="hk-rv hdb-sec" aria-labelledby="hdb-trust">
        <h2 id="hdb-trust" className="hdb-h2">Why trust Valu8</h2>
        <ol className="hdb-princ">
          {TRUST_POINTS.slice(0, 4).map((t, i) => <li key={t.title}><span>{String(i + 1).padStart(2, "0")}</span><div><h3>{t.title}</h3><p>{t.body}</p></div></li>)}
        </ol>
      </section>
      <div className="hdb-hc"><HistoryCheckButton variant="line" placement="home" className="py-2" /></div>
      <DirFaq cls="hdb" />
      <SiteLinks cls="hdb" />
    </div>
  );
}
