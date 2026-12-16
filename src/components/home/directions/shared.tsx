import { Link } from "react-router-dom";
import { FAQS, goToReg } from "@/components/home/BuyerSellerSections";
import { HOME_MAKES, homeMakeHref } from "@/data/homeHook";
import { POPULAR_MODELS_H2, popularModelLabel, popularValueModels } from "@/data/popularModels";
import { valueModelPath } from "@/data/valueModels";
import { AccuracyDisclaimer } from "@/components/AccuracyDisclaimer";

export { goToReg };
export const HOME_FAQS = FAQS.slice(0, 4);

/** What the free valuation and the £2.99 Premium Report really contain (see premium.ts and FreeVsPremium). */
export const FREE_ITEMS = ["Private-sale estimate from the registration", "Confidence level and the data behind it", "Official DVSA MOT history", "Vehicle details from DVLA records"];
export const PREMIUM_ITEMS = ["Part-exchange and dealer prices", "Opening offer and negotiation range, if you're buying", "Asking price, lowest offer and advert text, if you're selling", "The closest UK adverts we compared, plus a PDF to keep"];

export const Check = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.4l2.9 2.9 6.1-6.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const Chevron = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export function DirFaq({ cls, title = "Questions" }: { cls: string; title?: string }) {
  return (
    <section className={cls + "-faq"} aria-labelledby={cls + "-faq-h"}>
      <h2 id={cls + "-faq-h"}>{title}</h2>
      <div>
        {HOME_FAQS.map((f) => (
          <details key={f.q}><summary><span>{f.q}</span><Chevron /></summary><p>{f.a}</p></details>
        ))}
      </div>
      <p className={cls + "-more"}><Link to="/faq">All questions</Link></p>
    </section>
  );
}

/** Crawlable links to make hubs, popular models and Trade, plus the accuracy note. Styled per direction. */
export function SiteLinks({ cls }: { cls: string }) {
  return (
    <section className={cls + "-links"} aria-labelledby={cls + "-links-h"}>
      <h2 id={cls + "-links-h"}>Car values by make</h2>
      <ul>{HOME_MAKES.map((m) => <li key={m}><Link to={homeMakeHref(m)}>{m}</Link></li>)}</ul>
      <h2 className={cls + "-links-h2"}>{POPULAR_MODELS_H2}</h2>
      <ul>{popularValueModels().map((v) => <li key={v.slug}><Link to={valueModelPath(v)}>{popularModelLabel(v).replace(/^How much is (an? |my )/i, "").replace(/ worth\?$/i, "")}</Link></li>)}</ul>
      <p className={cls + "-links-foot"}><Link to="/value">All car values</Link><span aria-hidden> · </span><Link to="/trade">Valu8 Trade for dealers</Link><span aria-hidden> · </span><Link to="/check">Check an advert</Link></p>
      <div className={cls + "-disc"}><AccuracyDisclaimer /></div>
    </section>
  );
}
