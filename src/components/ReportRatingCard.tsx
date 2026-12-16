import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { peekGuestToken } from "@/lib/guest";
import { posthog } from "@/lib/posthog";
import { MONEY_BACK } from "@/components/tesla/premium";
import { TRUSTPILOT_REVIEW_URL } from "@/config/reviews";
import {
  COMMENT_MAX, RATINGS, RATING_HIGH_LABEL, RATING_LOW_LABEL, type Rating, type ReportRatingState,
  isLowRating, normaliseRating, validateComment,
} from "@/lib/reportRating";

interface Props {
  valuationId: string;
  /** Guest owner (no account): ownership is proven with the browser's guest token. */
  isGuest: boolean;
  /** Override for tests; defaults to the configured Trustpilot link (empty until the profile is claimed). */
  trustpilotUrl?: string;
}

const field = "w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-[#F7F5F3] placeholder:text-white/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4C8]";

/**
 * Quiet "Was your report useful?" prompt at the end of a PAID Premium Report (owner only, never on share links).
 * A private 1–5 rating plus an optional comment. No stars, no public score, no counts. It renders nothing until the
 * server confirms the report was bought, so a free report never shows it.
 */
export function ReportRatingCard({ valuationId, isGuest, trustpilotUrl = TRUSTPILOT_REVIEW_URL }: Props) {
  const guestToken = isGuest ? peekGuestToken() : null;
  const [eligible, setEligible] = useState(false);
  const [saved, setSaved] = useState<ReportRatingState | null>(null);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState<Rating | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isGuest && !guestToken) return;
    let live = true;
    (supabase as any).rpc("get_report_rating", { p_valuation_id: valuationId, p_guest_token: guestToken })
      .then(({ data, error: e }: any) => {
        if (!live || e || !data) return;
        setEligible(data.eligible === true);
        const s = normaliseRating(data.rating);
        if (s) setSaved(s);
      });
    return () => { live = false; };
  }, [valuationId, guestToken, isGuest]);

  // The report page renders async; emails link here with #rate.
  useEffect(() => {
    if (eligible && typeof window !== "undefined" && window.location.hash === "#rate")
      document.getElementById("rate-report")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [eligible]);

  if (!eligible || (isGuest && !guestToken)) return null;

  const submit = async () => {
    if (!rating) { setError("Choose a rating from 1 to 5"); return; }
    const c = validateComment(comment);
    if (c.ok === false) { setError(c.error); return; }
    setBusy(true); setError(null);
    const { data, error: e } = await (supabase as any).rpc("submit_report_rating", {
      p_valuation_id: valuationId, p_rating: rating, p_comment: c.value, p_guest_token: guestToken,
    });
    setBusy(false);
    const next = e ? null : normaliseRating(data);
    if (!next) { setError("Couldn't save that. Please try again."); return; }
    setSaved(next); setEditing(false);
    try { posthog.capture?.("report_rating_saved", { rating: next.rating, with_comment: !!next.comment }); } catch { /* analytics optional */ }
  };

  const shell = (children: React.ReactNode) => (
    <section id="rate-report" aria-label="Rate your report" data-testid="report-rating-card"
      className="mt-6 scroll-mt-44 rounded-2xl border border-white/10 p-6 sm:p-8"
      style={{ background: "#0B0B0B", color: "#F7F5F3", fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" }}>
      {children}
    </section>
  );

  if (saved && !editing) {
    return shell(<div data-testid="report-rating-done">
      <div className="flex items-center gap-2 text-sm font-medium" style={{ color: "#00D4C8" }}><Check className="h-4 w-4" aria-hidden /> Saved</div>
      <p className="mt-3 text-4xl font-semibold tracking-tight">Thank you.</p>
      <p className="mt-3 text-base text-white/80">You rated this report <span className="font-semibold tabular-nums text-white">{saved.rating}</span> out of 5. We read every comment.</p>
      {isLowRating(saved.rating) && (
        <p className="mt-2 text-sm text-white/60" data-testid="report-rating-sorry">Sorry it fell short. {MONEY_BACK}</p>
      )}
      {trustpilotUrl && (
        <p className="mt-5 text-sm text-white/60" data-testid="report-rating-public">
          If you'd like to tell other drivers what you think, you can{" "}
          <a href={trustpilotUrl} target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-4 hover:text-[#00D4C8]">review Valu8 on Trustpilot</a>.
        </p>
      )}
      <button type="button" className="mt-5 text-sm text-white/50 underline underline-offset-4 hover:text-white"
        onClick={() => { setRating(saved.rating); setComment(saved.comment ?? ""); setEditing(true); }}>Edit</button>
    </div>);
  }

  return shell(<>
    <h3 className="text-4xl font-semibold tracking-tight sm:text-5xl">Was your report useful?</h3>
    <p className="mt-2 text-base text-white/70">One tap. Honest answers only. It's just for us.</p>

    <fieldset className="mt-6">
      <legend className="sr-only">Rate your report from 1 (not useful) to 5 (very useful)</legend>
      <div className="grid grid-cols-5 gap-2 sm:gap-3">
        {RATINGS.map((n) => (
          <button key={n} type="button" aria-pressed={rating === n} aria-label={`${n} out of 5`} onClick={() => { setRating(n); setError(null); }}
            className={"min-h-[56px] rounded-xl border text-2xl font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4C8] " +
              (rating === n ? "border-[#00D4C8] bg-[#00D4C8]/10 text-white" : "border-white/15 text-white/70 hover:border-white/40 hover:text-white")}>
            {n}
          </button>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-white/50" aria-hidden><span>{RATING_LOW_LABEL}</span><span>{RATING_HIGH_LABEL}</span></div>
    </fieldset>

    {rating && (
      <label className="mt-5 grid gap-1.5">
        <span className="text-xs uppercase tracking-wider text-white/50">Anything to add? <span className="normal-case tracking-normal">(optional)</span></span>
        <textarea value={comment} maxLength={COMMENT_MAX} rows={3} onChange={(e) => setComment(e.target.value)} className={field + " text-base"}
          placeholder="What worked, or what was missing" aria-label="Comment (optional)" />
      </label>
    )}

    {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}
    <button type="button" onClick={() => void submit()} disabled={busy || !rating} data-testid="report-rating-submit"
      className="mt-6 min-h-[52px] w-full rounded-xl px-6 text-base font-semibold transition hover:brightness-110 disabled:opacity-40"
      style={{ background: "#00D4C8", color: "#111111" }}>
      {busy ? "Saving…" : "Send"}
    </button>
    {editing && <button type="button" onClick={() => setEditing(false)} className="mt-3 block w-full text-center text-sm text-white/50 hover:text-white">Cancel</button>}
  </>);
}
