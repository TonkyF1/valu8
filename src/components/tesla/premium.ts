/** Premium Report (£2.99) copy. Only things the paid report really contains. */
import type { Intent } from "@/lib/intent";
import { CONTACT_EMAIL } from "@/lib/site";

export const PREMIUM_NAME = "Premium Report";
export const PREMIUM_TITLE = "Premium Report · £2.99";
export const PREMIUM_CTA = "Unlock Premium Report · £2.99";
export const PREMIUM_REASSURE = "One-off payment. No subscription.";
/** Money-back promise (wording approved by Tony, 21 Nov 2026). Shown wherever someone can pay. */
export const MONEY_BACK = "Not useful? Email us within 14 days for a full refund.";
/** How to claim it: the same route and details as Terms section 3. Refunds are made by hand from the payment record. */
export const REFUND_EMAIL = CONTACT_EMAIL;
export const REFUND_HOW = `Email ${CONTACT_EMAIL} within 14 days of buying, with the car's registration or the email address you paid with. You don't need to give a reason.`;
export const REFUND_TIMING = "We refund to the original payment method, usually within 5 to 10 working days.";
/** Opens the buyer's own email app with the subject filled in. Nothing is sent by the site. */
export const refundMailto = (registration?: string | null) =>
  `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Refund request${registration ? `: ${registration.toUpperCase().replace(/[^A-Z0-9]/g, "")}` : ""}`)}`;
/**
 * Consumer Contracts Regulations 2013 (reg. 37): express consent to immediate supply of digital content and
 * acknowledgement that the statutory cancellation right is lost once it is supplied. Shown next to every pay button.
 */
export const DIGITAL_CONSENT = "By paying, you ask us to supply your report straight away and agree that you lose your right to cancel once it has been supplied. Our 14-day money-back promise still applies.";

/** Selling view: unchanged from the original seller report. */
export const PREMIUM_INCLUDES = [
  "A suggested asking price for your advert",
  "The lowest offer to accept",
  "Advert text ready to post",
  "A PDF of the report to keep",
  "The closest UK adverts we compared your car with, and their asking prices",
  "Repair cost bands for any advisories on the latest MOT",
  "What a buyer will spot, from the MOT record and any photos you add",
  "Selling tips: where to sell, what to highlight, documents to have ready",
];

/** Buying view: same valuation, framed for a buyer (src/lib/buyerGuide.ts). */
export const PREMIUM_INCLUDES_BUYING = [
  "An estimated fair price for the car",
  "A suggested opening offer",
  "An indicative negotiation range",
  "How the advertised asking price compares",
  "The closest UK adverts we compared the car with, and their asking prices",
  "Repair cost bands for any advisories on the latest MOT",
  "What to check, from the MOT record and mileage",
  "A PDF of the report to keep",
];

/** Under every list of comparable adverts: they are adverts, never completed sales. */
export const ADVERTS_ARE_ASKING = "These are asking prices from adverts, not sold prices. Cars usually sell for a little less than they're advertised at.";
/** Offer tick for the adverts, with the real count when the valuation has one. The report lists the closest few, never all of them. */
export const advertsTick = (n?: number | null) => (n && n > 0
  ? `The closest matches from the ${n.toLocaleString("en-GB")} UK adverts we checked`
  : "The closest UK adverts we compared it with");
/** One line above the payment buttons: exactly what this payment unlocks. */
export const unlockLine = (i: Intent) => (i === "buying"
  ? "Unlocks for this car: opening offer, negotiation range, asking price check and PDF."
  : "Unlocks for this car: asking price, lowest offer to accept, advert text and PDF.");
/** What happens after paying (true for guests and accounts: the report page re-checks the payment and opens). */
export const AFTER_PAY = "Your report opens on this page as soon as the payment is confirmed. No account needed.";

export const includesFor = (i: Intent) => (i === "buying" ? PREMIUM_INCLUDES_BUYING : PREMIUM_INCLUDES);

/** Homepage premium section: the six headline benefits per view (all delivered by the paid report). */
export const BENEFITS: Record<Intent, { heading: string; body: string; items: string[] }> = {
  buying: {
    heading: "Know what to pay before you buy.",
    body: "Understand a car’s estimated market value, compare it with the asking price and approach negotiations with greater confidence.",
    items: ["Estimated fair market value", "Suggested opening offer", "Indicative negotiation range", "Comparison with the advertised asking price, where provided", "Relevant MOT and mileage insights", "Downloadable PDF report"],
  },
  selling: {
    heading: "Know what to ask before you sell.",
    body: "Choose a realistic asking price, understand your negotiating position and prepare an advert that helps attract potential buyers.",
    items: ["Suggested advertised asking price", "Estimated achievable selling range", "Negotiation guidance", "Ready-to-use vehicle advert", "Vehicle valuation and condition insights", "Downloadable PDF report"],
  },
};

/** Line under the details-step buttons. */
export const includesLine = (i: Intent) => (i === "buying"
  ? "Report includes a fair price, an opening offer, a negotiation range and a PDF"
  : "Report includes a suggested asking price, the lowest offer to accept, advert text and a PDF");

/** Locked rows on the free result card (labels only, never real figures). */
export const LOCKED_ROWS: Record<Intent, { label: string; money: boolean }[]> = {
  buying: [{ label: "Suggested opening offer", money: true }, { label: "Negotiation range", money: true }, { label: "Asking price check", money: false }, { label: "PDF report to keep", money: false }],
  selling: [{ label: "Suggested asking price", money: true }, { label: "Lowest offer to accept", money: true }, { label: "Ready-to-post advert", money: false }, { label: "PDF report to keep", money: false }],
};
