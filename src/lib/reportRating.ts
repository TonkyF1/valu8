/**
 * "Was your report useful?" rating on a paid Premium Report.
 * Saved through the submit_report_rating RPC (owner only: the signed-in buyer, or the guest whose browser token
 * made the valuation, and only once a paid purchase exists). Private: nothing is ever shown publicly and it never
 * changes a price.
 */
export const RATINGS = [1, 2, 3, 4, 5] as const;
export type Rating = (typeof RATINGS)[number];
export const COMMENT_MAX = 1000;
export const RATING_LOW_LABEL = "Not useful";
export const RATING_HIGH_LABEL = "Very useful";

export interface ReportRatingState { rating: Rating; comment: string | null }

export function isRating(v: unknown): v is Rating {
  return typeof v === "number" && (RATINGS as readonly number[]).includes(v);
}

export function validateComment(raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const v = (raw ?? "").trim();
  if (v.length > COMMENT_MAX) return { ok: false, error: `Please keep it under ${COMMENT_MAX.toLocaleString("en-GB")} characters` };
  return { ok: true, value: v || null };
}

/** Parse the {rating, comment} object the RPCs return. Anything else is treated as "not rated yet". */
export function normaliseRating(raw: unknown): ReportRatingState | null {
  const r = raw as { rating?: unknown; comment?: unknown } | null;
  if (!r || !isRating(r.rating)) return null;
  return { rating: r.rating, comment: typeof r.comment === "string" && r.comment.trim() ? r.comment : null };
}

/** A rating that fell short: we say sorry and repeat the refund promise. Nobody is steered away from public reviews. */
export const isLowRating = (r: number) => r <= 3;
