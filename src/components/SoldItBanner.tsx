import { useEffect, useState } from "react";
import { bannerDismissed, dismissBanner, soldItApi } from "@/lib/soldIt";

/** Returning-owner banner on a result page that's 14+ days old. Hidden once a sale is reported, or after "Not yet". */
export function SoldItBanner({ valuationId, hidden = false }: { valuationId: string; hidden?: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (bannerDismissed(valuationId)) return;
    let live = true;
    soldItApi.status(valuationId).then((d) => { if (live && !d.report) setShow(true); }).catch(() => null);
    return () => { live = false; };
  }, [valuationId]);
  if (!show || hidden) return null;
  const notYet = () => { dismissBanner(valuationId); setShow(false); void soldItApi.notSold(valuationId).catch(() => null); };
  return (
    <div data-testid="sold-it-banner" className="mb-6 rounded-2xl border border-white/10 px-5 py-5 sm:px-6"
      style={{ background: "#0B0B0B", color: "#F7F5F3", fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" }}>
      <p className="text-2xl font-semibold tracking-tight">Still yours?</p>
      <p className="mt-1 text-sm text-white/70">If it's sold, tell us what you got and your next Premium is free.</p>
      <div className="mt-4 flex gap-2">
        <a href="#sale-feedback" className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl px-5 text-sm font-semibold sm:flex-none" style={{ background: "#00D6C8", color: "#111111" }}>It's sold</a>
        <button type="button" onClick={notYet} className="min-h-[44px] flex-1 rounded-xl border border-white/15 px-5 text-sm font-medium text-white/80 hover:border-white/40 sm:flex-none">Not yet</button>
      </div>
    </div>
  );
}
