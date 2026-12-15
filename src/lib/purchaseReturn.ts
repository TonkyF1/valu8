/** Small pure helpers for the report page's tracking (tested in src/test/purchaseFunnel.test.ts). */

/** The same URL without Stripe's ?session_id=, so a reload or a copied link can't replay the return. */
export function stripSessionId(href: string): string {
  try {
    const u = new URL(href);
    u.searchParams.delete("session_id");
    return u.pathname + (u.searchParams.toString() ? `?${u.searchParams.toString()}` : "") + u.hash;
  } catch { return href; }
}

/** A valuation counts as "just completed" for 15 minutes after it was made; later visits are views of a saved report. */
export const FRESH_VALUATION_MS = 15 * 60 * 1000;
export function isFreshValuation(createdAt: string | null | undefined, now: number = Date.now()): boolean {
  const t = createdAt ? new Date(createdAt).getTime() : NaN;
  return Number.isFinite(t) && now - t >= -60_000 && now - t <= FRESH_VALUATION_MS;
}
