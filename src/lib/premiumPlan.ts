import type { ValuationReport } from "@/lib/valuation";
import { normaliseReportPricing } from "@/lib/askingPrice";

/** Short, stable report reference shown on the page and the PDF, e.g. "V8-F6B441DC". */
export function reportRef(id: string): string {
  return `V8-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

/** The seller plan, every figure from the report's one coherent pricing model. */
export function sellerPlan(r: ValuationReport) {
  const p = normaliseReportPricing(r);
  const stored = r.recommendations?.recommendedAskingPrice ?? r.recommendations?.listingPrice;
  const advertise = typeof stored === "number" && stored >= p.privateSale ? stored : p.askLow;
  const lowest = p.privateLow;
  return { advertise, lowest, room: Math.max(0, advertise - lowest), privateSale: p.privateSale };
}


/** Shown when a seller report has no engine-written document list: the paperwork every private sale needs. */
export const DEFAULT_DOCUMENTS = ["V5C logbook in your name", "Current MOT certificate", "Service history and receipts", "Both keys, if you have them"];
/** Shown when the report has no car-specific list. General routes, not a claim about this car. */
export const DEFAULT_WHERE_TO_SELL = [
  "A private sale through an online car advert usually gets the most, and takes the most effort",
  "A part-exchange at a dealer is quickest and usually pays the least",
  "An online car-buying service is fast: compare its offer with a part-exchange quote before you accept",
];
/** Shown when the report has nothing car-specific to highlight: what buyers ask first. Prompts, not claims about this car. */
export const DEFAULT_HIGHLIGHTS = [
  "The mileage, and how it compares for the car's age",
  "The MOT expiry date and the latest result",
  "Any service history and receipts you can show",
];

const cleanList = (l: unknown) => (Array.isArray(l) ? l.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : []);

/**
 * The three promised selling tips, each never empty: the report's own list when it has one, otherwise the
 * report's strengths (highlights only) and then a general list that says nothing about this particular car.
 */
export function sellerTips(r: Pick<ValuationReport, "recommendations" | "strengths">): { highlight: string[]; documents: string[]; whereToSell: string[] } {
  const rec = r.recommendations;
  const own = cleanList(rec?.highlights);
  const strengths = cleanList(r.strengths);
  const docs = cleanList(rec?.documents);
  const where = cleanList(rec?.whereToSell);
  return {
    highlight: own.length ? own : strengths.length ? strengths : DEFAULT_HIGHLIGHTS,
    documents: docs.length ? docs : DEFAULT_DOCUMENTS,
    whereToSell: where.length ? where : DEFAULT_WHERE_TO_SELL,
  };
}

export type AdvertTexts = { short: string; medium: string; full: string };
/** The advert text kept with a report (report.advert), or null when none has been written yet. */
export function reportAdvert(r: unknown): AdvertTexts | null {
  const a = (r as { advert?: { adverts?: Record<string, unknown> | null } } | null | undefined)?.advert?.adverts;
  if (!a || typeof a !== "object") return null;
  const t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const out = { short: t(a.short), medium: t(a.medium), full: t(a.full) };
  return out.short || out.medium || out.full ? out : null;
}
