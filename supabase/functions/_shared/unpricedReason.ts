// The reason shown when a car can't be priced, built from what we actually found (adverts) rather than one stock sentence.
// Before: every sanity refusal said "our data sources disagree too much", even for a car with no comparable adverts at all
// (BK57FXZ, 2007 Suzuki Jimny), which sent people looking for a disagreement that wasn't the problem.
export interface UnpricedIn {
  /** Live adverts (MarketCheck) that matched the car. */
  nLive: number;
  /** Comparable adverts in our own collected records that the own-comps engine used. */
  nOwn: number;
}
export interface UnpricedOut { code: "no_comparable_adverts" | "thin_comparable_adverts" | "sources_disagree"; message: string }
/** Fewer than this many comparable adverts in total counts as thin evidence. */
export const THIN_ADVERTS = 30;

const adverts = (n: number) => n.toLocaleString("en-GB") + " comparable advert" + (n === 1 ? "" : "s");

export function unpricedReason(i: UnpricedIn): UnpricedOut {
  const nLive = Math.max(0, Math.round(Number(i.nLive) || 0)), nOwn = Math.max(0, Math.round(Number(i.nOwn) || 0));
  if (nLive + nOwn === 0) {
    return { code: "no_comparable_adverts", message: "We couldn't find any comparable adverts for this car, so we have nothing reliable to price it against. We'd rather not show a number that could mislead you; a specialist or auction house will give you a proper figure." };
  }
  if (nLive + nOwn < THIN_ADVERTS) {
    const found = nLive === 0 ? "We found no live adverts for this car and only " + adverts(nOwn) + " in our own records" : "We found only " + adverts(nLive + nOwn) + " for this car";
    return { code: "thin_comparable_adverts", message: found + ", and our price estimates didn't agree with each other. That's too little to give you a reliable figure, so we'd rather not show a number that could mislead you; a specialist will give you a proper figure." };
  }
  return { code: "sources_disagree", message: "We can’t value this one accurately yet — our data sources disagree too much on this car (it may be a rare or performance version). We'd rather not show a number that could mislead you; a specialist will give you a proper figure." };
}
