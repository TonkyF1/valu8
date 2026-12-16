// Valu8 — "Was your Valu8 report useful?" review-ask email: switch, timing and who is eligible.
// Pure (no Deno, no I/O) so the rules are unit-tested. The sending lives in email-dispatch (runReviewAsks).
//
// THE SWITCH: the edge-function secret REVIEW_ASK_EMAILS.
//   unset / "off" / anything unrecognised  -> OFF (default). Nothing is queried and nothing is sent.
//   "dry_run"                              -> counts who WOULD be emailed; sends nothing, logs nothing.
//   "on"                                   -> sends, once per customer, about 3 days after a paid report.

export type ReviewAskMode = "off" | "dry_run" | "on";

export function parseReviewAskMode(raw: string | null | undefined): ReviewAskMode {
  const v = (raw ?? "").trim().toLowerCase();
  return v === "on" ? "on" : v === "dry_run" ? "dry_run" : "off";
}

export const REVIEW_ASK_TEMPLATE = "review-ask";
/** Ask this long after the paid report... */
export const REVIEW_ASK_AFTER_DAYS = 3;
/** ...but never for purchases older than this, so switching the flag on can't email months of history. */
export const REVIEW_ASK_MAX_AGE_DAYS = 10;
/** Most emails one run may send, a belt-and-braces cap. */
export const REVIEW_ASK_RUN_CAP = 50;

const DAY = 86400_000;

/** Purchases created inside [from, to] are due now: older than 3 days, younger than 10. */
export function reviewAskWindow(now: number): { from: string; to: string } {
  return { from: new Date(now - REVIEW_ASK_MAX_AGE_DAYS * DAY).toISOString(), to: new Date(now - REVIEW_ASK_AFTER_DAYS * DAY).toISOString() };
}

export type ReviewAskSkip = "no_email" | "already_rated" | "suppressed" | "opted_out" | "already_asked" | "duplicate_in_run";

/** Decide for one purchase. Order matters only for the reason reported; any reason means "do not send". */
export function reviewAskDecision(c: {
  to: string | null; rated: boolean; suppressed: boolean; optedOut: boolean; alreadyAsked: boolean; mailedThisRun: boolean;
}): { send: true } | { send: false; reason: ReviewAskSkip } {
  if (!c.to) return { send: false, reason: "no_email" };
  if (c.rated) return { send: false, reason: "already_rated" };
  if (c.suppressed) return { send: false, reason: "suppressed" };
  if (c.optedOut) return { send: false, reason: "opted_out" };
  if (c.alreadyAsked) return { send: false, reason: "already_asked" };
  if (c.mailedThisRun) return { send: false, reason: "duplicate_in_run" };
  return { send: true };
}
