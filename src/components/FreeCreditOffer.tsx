import { useEffect, useState } from "react";
import { soldItApi, ukDay, type CreditView } from "@/lib/soldIt";

/** Shown at the top of the Premium Report offer only when this person has an unused free-report credit. */
export function FreeCreditOffer({ valuationId, onUnlocked }: { valuationId: string; onUnlocked?: () => void }) {
  const [credit, setCredit] = useState<CreditView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    soldItApi.credits().then((d) => { if (live) setCredit(d.credit); }).catch(() => null);
    return () => { live = false; };
  }, []);
  if (!credit) return null;
  const use = async () => {
    setBusy(true); setError(null);
    try {
      const r = await soldItApi.redeem(valuationId);
      if (r.ok) { setCredit(null); onUnlocked?.(); } else setError("That credit has already been used.");
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div data-testid="free-credit-offer" className="mb-4 rounded-xl border border-[#00D6C8]/40 p-4" style={{ background: "rgba(0,214,200,0.06)" }}>
      <p className="text-lg font-semibold">You have a free Premium Report.</p>
      <p className="mt-0.5 text-xs opacity-70">From your verified sale. Use it by {ukDay(credit.expiresAt)}.</p>
      <button type="button" onClick={() => void use()} disabled={busy}
        className="mt-3 min-h-[48px] w-full rounded-xl px-6 text-base font-semibold transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
        style={{ background: "#00D6C8", color: "#111111" }}>
        {busy ? "Unlocking…" : "Use it on this car"}
      </button>
      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}
    </div>
  );
}
