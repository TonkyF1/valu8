import "@/styles/dirC.css";
import { HOME_FIGURES, HOME_REFUND_LINE, SAMPLE, TRUST_POINTS } from "@/data/homeHook";
import { HistoryCheckButton } from "@/components/report/HistoryCheckButton";
import { Check, DirFaq, FREE_ITEMS, PREMIUM_ITEMS, SiteLinks, goToReg } from "./shared";

/** C · Future interface: a calm instrument cluster. The example result sits beside the plate as the hero object. */
export function LeadC() {
  return <p className="hdc-status"><i aria-hidden="true" />UK market data · {HOME_FIGURES[0].value} adverts analysed</p>;
}

const CX = 170, CY = 170, R = 146;
const pt = (t: number, r = R) => { const a = Math.PI * (1 - t); return [CX + r * Math.cos(a), CY - r * Math.sin(a)]; };
const arc = (t1: number, t2: number, r = R) => { const [x1, y1] = pt(t1, r), [x2, y2] = pt(t2, r); return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };

export function AsideC() {
  const lo = Math.floor(Math.min(...SAMPLE.rows.map((r) => r.lo)) / 1000) * 1000 - 500;
  const hi = Math.ceil(Math.max(...SAMPLE.rows.map((r) => r.hi)) / 1000) * 1000;
  const t = (n: number) => (n - lo) / (hi - lo);
  const ticks: number[] = []; for (let v = lo; v <= hi; v += 250) ticks.push(v);
  const priv = SAMPLE.rows[1];
  return (
    <section className="hdc-cluster" aria-labelledby="hdc-cl-h">
      <header className="hdc-cl-hd">
        <h2 id="hdc-cl-h">Sample valuation</h2>
        <span className="hdc-tag">Example</span>
      </header>
      <p className="hdc-cl-car">Example: 2016 Ford Focus<span>{SAMPLE.facts}</span></p>
      <div className="hdc-gauge">
        <svg viewBox="0 0 340 186" aria-hidden="true">
          <defs><filter id="hdcGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
          <path d={arc(0, 1)} className="g-bg" />
          {ticks.map((v) => { const k = v % 1000 === 0; const [x1, y1] = pt(t(v), R + 12); const [x2, y2] = pt(t(v), R + (k ? 20 : 16)); return <line key={v} x1={x1} y1={y1} x2={x2} y2={y2} className={k ? "g-tk k" : "g-tk"} />; })}
          {ticks.filter((v) => v % 1000 === 0).map((v) => { const [x, y] = pt(t(v), R - 18); return <text key={v} x={x} y={y + 3} className="g-lb">{v / 1000}k</text>; })}
          <path d={arc(t(SAMPLE.rows[0].lo), t(SAMPLE.rows[0].hi))} className="g-px" />
          <path d={arc(t(SAMPLE.rows[2].lo), t(SAMPLE.rows[2].hi))} className="g-dl" />
          <path d={arc(t(priv.lo), t(priv.hi))} className="g-pv" filter="url(#hdcGlow)" />
        </svg>
        <img src={SAMPLE.image} alt="" width={960} height={540} loading="lazy" decoding="async" />
      </div>
      <div className="hdc-read">
        <p className="v">{priv.text}</p>
        <p className="l">Private sale · Free</p>
      </div>
      <dl className="hdc-cells">
        <div><dt>Part-ex</dt><dd>{compact(SAMPLE.rows[0])}</dd><small>Premium</small></div>
        <div className="on"><dt>Private</dt><dd>{compact(priv)}</dd><small>Free</small></div>
        <div><dt>Dealer</dt><dd>{compact(SAMPLE.rows[2])}</dd><small>Premium</small></div>
      </dl>
      <p className="hdc-cl-ft"><span>{SAMPLE.comps} comparable adverts</span><span>DVSA MOT</span><span>Mileage check</span></p>
    </section>
  );
}

const compact = (r: { lo: number; hi: number }) => "£" + r.lo.toLocaleString("en-GB") + "–" + r.hi.toLocaleString("en-GB");
const KEYS = ["Independent", "Market data", "Official records", "Data protection", "Promise"];

export function BelowC() {
  return (
    <div className="hdc">
      <section className="hk-rv hdc-sec" aria-labelledby="hdc-tel">
        <p className="hdc-k">01 · Market</p>
        <h2 id="hdc-tel" className="hdc-h2">Market data, <span>not opinions.</span></h2>
        <dl className="hdc-tiles">
          {HOME_FIGURES.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
        </dl>
      </section>

      <section className="hk-rv hdc-sec" aria-labelledby="hdc-how">
        <p className="hdc-k">02 · Sequence</p>
        <h2 id="hdc-how" className="hdc-h2">How it works</h2>
        <ol className="hdc-seq">
          <li><span>01</span><h3>Enter the registration</h3><p>We pull the DVLA details and the full DVSA MOT history.</p></li>
          <li><span>02</span><h3>Confirm the details</h3><p>Mileage and trim, plus photos for a condition score if you like.</p></li>
          <li><span>03</span><h3>Read the number</h3><p>A private-sale estimate, free. Part-ex and dealer prices with Premium.</p></li>
        </ol>
      </section>

      <section className="hk-rv hdc-sec" aria-labelledby="hdc-mod">
        <p className="hdc-k">03 · Access</p>
        <h2 id="hdc-mod" className="hdc-h2">Free to value. <span>£2.99 to make the deal.</span></h2>
        <div className="hdc-mods">
          <div className="hdc-mod">
            <div className="hd"><span>Free valuation</span><b>£0</b></div>
            <ul>{FREE_ITEMS.map((x) => <li key={x}><Check />{x}</li>)}</ul>
            <button type="button" className="hdc-ghost" onClick={() => goToReg(false)}>Value a car free</button>
          </div>
          <div className="hdc-mod p">
            <div className="hd"><span>Premium Report</span><b>£2.99</b></div>
            <ul>{PREMIUM_ITEMS.map((x) => <li key={x}><Check />{x}</li>)}</ul>
            <button type="button" className="hdc-solid" onClick={() => goToReg(true)}>Get the Premium Report</button>
            <p className="hdc-refund">One-off payment. {HOME_REFUND_LINE}</p>
          </div>
        </div>
      </section>

      <section className="hk-rv hdc-sec" aria-labelledby="hdc-trust">
        <p className="hdc-k">04 · Status</p>
        <h2 id="hdc-trust" className="hdc-h2">Why trust Valu8</h2>
        <ul className="hdc-status-list">
          {TRUST_POINTS.map((p, i) => <li key={p.title}><span className="key"><i aria-hidden="true" />{KEYS[i]}</span><div><h3>{p.title}</h3><p>{p.body}</p></div></li>)}
        </ul>
      </section>
      <div className="hdc-hc"><HistoryCheckButton variant="line" placement="home" className="py-2" /></div>
      <DirFaq cls="hdc" />
      <SiteLinks cls="hdc" />
    </div>
  );
}
