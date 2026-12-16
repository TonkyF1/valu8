import "@/styles/buyerSeller.css";
import "@/styles/homeHook.css";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { goToReg } from "@/components/home/BuyerSellerSections";
import { HOME_FIGURES, HOME_HOOK_H2, HOME_MAKES, HOME_SAMPLE_LEAD, HOME_TRADE_LINE, HOME_TRUST_LEAD, SAMPLE, TRUST_POINTS, homeMakeHref } from "@/data/homeHook";

const Tick = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** Example result directly under the hero: shows a visitor what they get before they type a reg. */
export function SampleValuation() {
  const min = Math.min(...SAMPLE.rows.map((r) => r.lo));
  const max = Math.max(...SAMPLE.rows.map((r) => r.hi));
  const pct = (n: number) => ((n - min) / (max - min)) * 100;
  return (
    <section className="bs-sec hk-sample hk-rv" aria-labelledby="hk-sample-h">
      <div className="bs-ctr"><span className="bs-pill"><i />Example result</span></div>
      <h2 id="hk-sample-h" className="bs-h2">{HOME_HOOK_H2.sample}<br /><em>Three prices, one reg.</em></h2>
      <p className="bs-lead">{HOME_SAMPLE_LEAD}</p>
      <article className="hk-card" aria-label={SAMPLE.title}>
        <span className="hk-ex">Example</span>
        <div className="hk-car">
          <img src={SAMPLE.image} alt="" width={960} height={540} loading="lazy" decoding="async" />
        </div>
        <h3 className="hk-title">{SAMPLE.title}</h3>
        <p className="hk-facts">{SAMPLE.facts}</p>
        <ul className="hk-rows">
          {SAMPLE.rows.map((r) => (
            <li key={r.key} className={`hk-row${r.key === "private" ? " is-free" : ""}`}>
              <div className="hk-row-hd">
                <span className="hk-lbl">{r.label}<em className={r.tier === "Free" ? "f" : "p"}>{r.tier}</em></span>
                <b className="hk-amt">{r.text}</b>
              </div>
              <div className="hk-trk" aria-hidden="true"><i style={{ left: `${pct(r.lo)}%`, width: `${Math.max(6, pct(r.hi) - pct(r.lo))}%` }} /></div>
            </li>
          ))}
        </ul>
        <ul className="hk-chips">
          {SAMPLE.comps > 0 && <li><Tick />{SAMPLE.comps} similar UK adverts</li>}
          <li><Tick />DVSA MOT history</li>
          <li><Tick />Mileage check</li>
        </ul>
      </article>
      <p className="bs-disc hk-note">{SAMPLE.note}</p>
      <button type="button" className="bs-cta" onClick={() => goToReg(false)}>Value my car · Free</button>
      <p className="bs-reass"><b>No email needed.</b> Takes a registration and your mileage.</p>
    </section>
  );
}

/** Live market figures plus the reasons to believe them. */
export function WhyTrust() {
  return (
    <section className="bs-sec wide hk-trust hk-rv" aria-labelledby="hk-trust-h">
      <h2 id="hk-trust-h" className="bs-h2">{HOME_HOOK_H2.trust}</h2>
      <p className="bs-lead">{HOME_TRUST_LEAD}</p>
      <dl className="hk-figs">
        {HOME_FIGURES.map((f) => (
          <div key={f.label} className="hk-fig">
            <dt>{f.href ? <Link to={f.href}>{f.label}</Link> : f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
      <ul className="hk-points">
        {TRUST_POINTS.map((t) => (
          <li key={t.title}><span className="bs-ic"><Tick /></span><div><h3>{t.title}</h3><p>{t.body}</p></div></li>
        ))}
      </ul>
    </section>
  );
}

/** Links to the main make hubs and to Trade (crawlable, real pages only). */
export function MakeLinks() {
  return (
    <section className="container max-w-3xl pt-2 pb-6 hk-rv" aria-labelledby="hk-makes-h">
      <h2 id="hk-makes-h" className="text-base font-semibold text-center mb-4">{HOME_HOOK_H2.makes}</h2>
      <ul className="flex flex-wrap justify-center gap-1.5 text-[13px]">
        {HOME_MAKES.map((m) => (
          <li key={m}><Link to={homeMakeHref(m)} className="inline-flex min-h-[36px] items-center rounded-full border border-border px-3 hover:border-primary/50">{m}</Link></li>
        ))}
      </ul>
      <p className="mt-5 text-center text-sm"><Link to={HOME_TRADE_LINE.href} className="hk-trade">{HOME_TRADE_LINE.text}<span aria-hidden> →</span></Link></p>
    </section>
  );
}

/** Gentle fade-up as sections scroll in. Content is visible by default; motion is only added when the browser
 *  supports IntersectionObserver and the visitor hasn't asked for reduced motion. */
export function useReveal(active: boolean) {
  useEffect(() => {
    if (!active || typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>(".hk-rv"));
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    for (const el of els) {
      // Already on screen: leave it alone (no flash).
      if (el.getBoundingClientRect().top < window.innerHeight) continue;
      el.classList.add("hk-hide");
      io.observe(el);
    }
    return () => io.disconnect();
  }, [active]);
}
