import { Link } from "react-router-dom";

/** Dashboard nudge for the oldest unreported valuation that's 14+ days old. */
export function SoldItNudge({ valuationId, model }: { valuationId: string; model: string }) {
  return (
    <Link to={"/valuation/" + valuationId + "#sale-feedback"} data-testid="sold-it-nudge"
      className="group flex items-center justify-between gap-4 rounded-2xl border border-white/10 px-5 py-5 transition hover:border-[#00D6C8]/60 sm:px-6"
      style={{ background: "#0B0B0B", color: "#F7F5F3" }}>
      <span className="min-w-0">
        <span className="block text-xl font-semibold tracking-tight">Sold your {model}?</span>
        <span className="mt-1 block text-sm text-white/60">Tell us the price. Next Premium on us.</span>
      </span>
      <span aria-hidden className="text-2xl transition-transform group-hover:translate-x-1" style={{ color: "#00D6C8" }}>→</span>
    </Link>
  );
}
