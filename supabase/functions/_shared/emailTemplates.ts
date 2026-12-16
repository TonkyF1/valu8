// Valu8 — email content builders (report-ready + follow-ups). Pure apart from token signing, so previews and
// email-dispatch render exactly the same thing. Prices are read-only: the report email shows the same coherent
// figures the report page shows (normaliseReportPricing mirror); nothing here changes pricing.
import { renderEmail, makeAnswerToken, answerUrl, gbp, miles, ukDate, SITE } from "./email.ts";
import { coherentPricing } from "./coherentPricing.ts";
import { cheapPriceRange, reportPriceRange, formatPriceRange, rangeReasonCopy } from "./cheapRange.ts";

/** £2.99 Full Report link for valuation emails, tagged so sales from email show up in the funnel. */
export const reportOfferUrl = (id: string, campaign: "report_ready" | "followup") =>
  `${SITE}/valuation/${id}?utm_source=email&utm_medium=email&utm_campaign=${campaign}#report-checkout`;
export const REPORT_OFFER_LABEL = "Get the Premium Report · £2.99";

export const carTitle = (v: { registration?: string | null; make: string; model: string }) =>
  v.registration?.trim() ? v.registration.trim().toUpperCase() : `${v.make} ${v.model}`;
const carName = (v: { year?: number | null; make: string; model: string; variant?: string | null }) =>
  [v.year, v.make, v.model, v.variant].filter((x) => x !== null && x !== undefined && String(x).trim() !== "").join(" ");
const carLine = (v: any, extra?: string | null) =>
  [carName(v), Number(v.mileage) > 0 ? miles(Number(v.mileage)) : null, extra].filter(Boolean).join(" · ");

/** Same as src/lib/askingPrice.ts normaliseReportPricing, so the email never disagrees with the report page. */
export function reportPricing(r: any) {
  const cp = coherentPricing({
    privateSale: Number(r?.values?.privateSale) || 0,
    tradeIn: Number(r?.values?.dealerTradeIn) || null,
    retail: Number(r?.values?.dealerRetail) || null,
    privateLow: r?.valueRange?.privateSaleLow ?? null,
    privateHigh: r?.valueRange?.privateSaleHigh ?? null,
    buffer: r?.negotiationBuffer || r?.recommendations?.negotiationBuffer || null,
  });
  const privateLow = Math.min(cp.privateLow, cp.privateSale);
  const privateHigh = Math.max(cp.privateHigh, cp.privateSale);
  const tradeIn = cp.tradeIn >= privateLow ? Math.max(0, privateLow - 50) : cp.tradeIn;
  return { ...cp, privateLow, privateHigh, tradeIn };
}

export function motFact(report: any, motExpiry?: string | null, now = Date.now()): string | null {
  const latest = Array.isArray(report?.motHistory) ? report.motHistory[0] : null;
  const expiry = latest?.expiryDate ?? motExpiry ?? null;
  const d = expiry ? ukDate(expiry) : null;
  const parts: string[] = [];
  if (d) parts.push(new Date(expiry).getTime() < now ? `MOT expired ${d}` : `MOT valid to ${d}`);
  if (latest && Array.isArray(latest.advisories)) {
    const n = latest.advisories.length;
    parts.push(n === 0 ? "no advisories at last test" : `${n} advisor${n === 1 ? "y" : "ies"} at last test`);
  }
  if (!parts.length) return null;
  const s = parts.join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function conditionFact(report: any, photoUrls: unknown): string | null {
  const hasPhotos = Array.isArray(photoUrls) && photoUrls.length > 0;
  const score = Number(report?.conditionScore);
  if (!hasPhotos || !(score > 0 && score <= 10)) return null;
  return `Photo condition ${Math.round(score * 10) / 10}/10`;
}

/** Free-email line pointing at the £2.99 offer button (the plain-text part prints that button's URL too). */
export const FULL_REPORT_PRICES_LINE = "Part-exchange and dealer prices come with the full £2.99 report. Use the button below to get it.";

/** `entitled` = the £2.99 Full Report is unlocked for this valuation (paid or redeemed referral). Part-ex and dealer
 *  figures are paid-only, so they appear only when entitled. */
/** carVertical affiliate link (same format as the site: sub2 = placement, sub3 = reg). Keep in step with HistoryCheckButton.tsx. */
export const HISTORY_CHECK_URL = "https://www.carvertical.deal/4BZC6ZM/5DKLH2/?uid=22&source_id=AFF&sub1=valu8";
export function historyCheckEmailUrl(registration?: string | null): string {
  const reg = String(registration ?? "").toUpperCase().replace(/\s+/g, "");
  return `${HISTORY_CHECK_URL}&sub2=email${reg ? `&sub3=${encodeURIComponent(reg)}` : ""}`;
}
export function historyCheckAside(registration?: string | null) {
  return {
    text: "Buying? Check its finance, write-off and mileage history first.",
    linkLabel: "Full history check via carVertical",
    url: historyCheckEmailUrl(registration),
    small: "Code valu8 is applied automatically. Affiliate link: Valu8 earns a commission if you buy.",
  };
}

export function buildReportEmail(kind: "valuation" | "advert", item: any, unsubscribe: string, entitled = false) {
  const name = carTitle(item);
  const subject = `Your Valu8 report for ${name} is ready`;
  if (kind === "valuation") {
    const r = item.report ?? {};
    const hasCoherent = Number(r?.values?.privateSale) > 0;
    const pr = hasCoherent ? reportPricing(r) : null;
    const price = pr ? pr.privateSale : Number(item.private_value) || 0;
    const low = pr ? pr.privateLow : Number(r?.valueRange?.privateSaleLow) || 0;
    const high = pr ? pr.privateHigh : Number(r?.valueRange?.privateSaleHigh) || 0;
    const stats = entitled ? [
      ...(pr && pr.tradeIn > 0 ? [{ label: "Part-ex", value: gbp(pr.tradeIn) }] : []),
      ...(pr && pr.retail > 0 ? [{ label: "Dealer", value: gbp(pr.retail) }] : []),
    ] : [];
    // Headline is a range under £5,000 or for cars 16y+ (see cheapRange.ts). Sub-line matches the reason.
    const cheap = pr ? reportPriceRange(r, price) : cheapPriceRange(price);
    const { html, text } = renderEmail({
      preview: cheap
        ? `${name}: realistic private sale ${formatPriceRange(cheap)}.`
        : `${name}: ${gbp(price)} realistic private sale${low > 0 && high > 0 ? `, range ${gbp(low)}–${gbp(high)}` : ""}.`,
      heading: `Your report for ${name} is ready`,
      carLine: carLine(item),
      price: cheap
        ? { label: "Realistic private sale", value: formatPriceRange(cheap, " – "), sub: rangeReasonCopy(cheap) }
        : { label: "Realistic private sale", value: gbp(price), sub: low > 0 && high > 0 ? `Range ${gbp(low)} – ${gbp(high)}` : null },
      stats,
      facts: [motFact(r, item.mot_expiry), conditionFact(r, item.photo_urls)].filter(Boolean) as string[],
      lines: entitled ? [] : [FULL_REPORT_PRICES_LINE],
      buttons: [
        { label: "View your valuation", url: `${SITE}/valuation/${item.id}`, primary: true },
        { label: REPORT_OFFER_LABEL, url: reportOfferUrl(item.id, "report_ready") },
      ],
      note: "The Premium Report adds a suggested asking price, the lowest offer to accept, the UK adverts we compared, MOT repair cost bands and ready-to-post advert text. One-off £2.99, no subscription.",
      aside: historyCheckAside(item.registration),
      unsubscribe,
    });
    return { subject, html, text };
  }
  const cheap = cheapPriceRange(Number(item.estimate_private));
  const fair = cheap ? formatPriceRange(cheap, " – ") : gbp(item.estimate_private);
  const { html, text } = renderEmail({
    preview: `Fair private price ${cheap ? formatPriceRange(cheap) : gbp(item.estimate_private)} vs asking ${gbp(item.asking_price)}.`,
    heading: `Your advert check for ${name} is ready`,
    carLine: carLine(item),
    price: { label: "Fair private price", value: fair, sub: item.asking_price > 0 ? `Advertised at ${gbp(item.asking_price)}` : null },
    stats: [],
    buttons: [{ label: "View your check", url: `${SITE}/dashboard`, primary: true }],
    note: "Your check is saved in your Valu8 account.",
    unsubscribe,
  });
  return { subject, html, text };
}

/** count = which ask this is (1 = day 21, 2 = day 45). Valuation asks carry the "Sold it?" free-report offer. */
export async function buildFollowupEmail(kind: "advert" | "valuation", item: any, unsubscribe: string, count = 1) {
  if (kind === "advert") {
    const name = carName(item);
    const yesUrl = `${SITE}${item.user_id ? "/dashboard" : "/check"}`;
    const [still, no] = await Promise.all([
      makeAnswerToken({ k: "advert", i: item.id, a: "still_looking" }),
      makeAnswerToken({ k: "advert", i: item.id, a: "not_bought" }),
    ]);
    const { html, text } = renderEmail({
      preview: "One tap tells us how it went.",
      heading: `Did you buy the ${name}?`,
      carLine: carLine(item, item.asking_price > 0 ? `advertised at ${gbp(item.asking_price)}` : null),
      lines: ["You checked this car on Valu8. One tap tells us how it went — and what you paid helps keep every Valu8 price honest."],
      buttons: [
        { label: "Yes, I bought it", url: yesUrl, primary: true },
        { label: "Still looking", url: answerUrl(still) },
        { label: "Didn't buy it", url: answerUrl(no) },
      ],
      note: "“Yes” opens a quick form for the price you paid. “Still looking” and we'll check back in two weeks.",
      unsubscribe,
    });
    return { subject: `Did you buy the ${name}? What did you pay?`, html, text };
  }
  return buildSoldItEmail(item, unsubscribe, count);
}

/** Small print that must sit next to the free-report offer wherever it appears (CAP Code: significant conditions). */
export const SOLD_IT_TERMS = "One per car. Free once the sale is verified. Credit lasts 12 months.";

/** "Sold it?" follow-up: day 21 (count 1) and day 45 (count 2, only if not sold yet or no answer). */
export async function buildSoldItEmail(item: any, unsubscribe: string, count = 1) {
  const short = [item.make, item.model].filter(Boolean).join(" ") || carTitle(item);
  const cardUrl = SITE + "/valuation/" + item.id + "?utm_source=email&utm_medium=email&utm_campaign=sold_it#sale-feedback";
  const notYet = await makeAnswerToken({ k: "valuation", i: item.id, a: "not_sold" });
  const r = item.report ?? {};
  const est = Number(r?.values?.privateSale) > 0 ? reportPricing(r).privateSale : Number(item.private_value) || 0;
  if (count >= 2) {
    const { html, text } = renderEmail({
      preview: "If it's gone, your next Premium Report is free.",
      heading: "Any luck with the " + (item.model || short) + "?",
      carLine: carLine(item),
      lines: [
        "If it's gone, tell us the price and your next Premium Report is free.",
        "Still selling? Your Premium Report has a suggested asking price.",
      ],
      buttons: [
        { label: "It's sold", url: cardUrl, primary: true },
        { label: "Still selling", url: answerUrl(notYet) },
        { label: REPORT_OFFER_LABEL, url: reportOfferUrl(item.id, "followup") },
      ],
      note: SOLD_IT_TERMS,
      unsubscribe,
    });
    return { subject: "Any luck with the " + (item.model || short) + "?", html, text };
  }
  const valued = [item.year, item.make, item.model].filter(Boolean).join(" ");
  const { html, text } = renderEmail({
    preview: "Tell us what you got. Your next Premium Report is on us.",
    heading: "Sold your " + short + "?",
    carLine: carLine(item),
    lines: [
      "Three weeks ago you valued your " + valued + (est > 0 ? " at " + gbp(est) : "") + ".",
      "If it's sold, tell us what you got. It takes 20 seconds, and your next Premium Report is free.",
    ],
    buttons: [
      { label: "Sold it", url: cardUrl, primary: true },
      { label: "Part-exchanged", url: cardUrl },
      { label: "Not sold yet", url: answerUrl(notYet) },
    ],
    note: "Real sale prices keep every Valu8 valuation honest. " + SOLD_IT_TERMS,
    unsubscribe,
  });
  return { subject: "Sold your " + short + "? Your next Premium is on us", html, text };
}

/** Sent once a sale is verified and the free credit exists. Transactional (the owner asked for it). */
export function buildCreditEmail(o: { expiresAt: string; unsubscribe: string }) {
  const until = ukDate(o.expiresAt) ?? "12 months from today";
  const { html, text } = renderEmail({
    preview: "Sale verified. Your next Premium Report is free.",
    heading: "Your free Premium Report is ready",
    lines: [
      "Sale verified. Thank you.",
      "Your next Premium Report is free on any car until " + until + ".",
    ],
    buttons: [{ label: "Value a car", url: SITE + "/?utm_source=email&utm_medium=email&utm_campaign=sold_it_credit", primary: true }],
    note: "Value the car, then choose “Use it on this car” where the Premium Report is offered. One credit, one car.",
    unsubscribe: o.unsubscribe,
  });
  return { subject: "Your free Premium Report is ready", html, text };
}

/** "Was your Valu8 report useful?" — sent once, about 3 days after a paid report (email-dispatch, behind REVIEW_ASK_EMAILS).
 *  Neutral by design: every buyer gets the same email whatever they thought. No incentive, no refund line, no public-review link. */
export function buildReviewAskEmail(item: any, o: { unsubscribe: string; optOut: string }) {
  const short = [item.make, item.model].filter(Boolean).join(" ") || carTitle(item);
  const rateUrl = SITE + "/valuation/" + item.id + "?utm_source=email&utm_medium=email&utm_campaign=review_ask#rate";
  const { html, text } = renderEmail({
    preview: "Ten seconds, and it helps us improve.",
    heading: "Was your Valu8 report useful?",
    carLine: carLine(item),
    lines: [
      "A few days ago you bought the Premium Report for your " + short + ".",
      "Tell us how it went, from 1 to 5, with a line or two if you like. We read every answer.",
    ],
    buttons: [{ label: "Rate your report", url: rateUrl, primary: true }],
    note: "Prefer to write? Just reply to this email.",
    aside: { text: "Not for you?", linkLabel: "Don't ask me again", url: o.optOut, small: "Stops this request only." },
    unsubscribe: o.unsubscribe,
  });
  return { subject: "Was your Valu8 report useful?", html, text };
}
