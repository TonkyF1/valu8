import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { posthog } from "@/lib/posthog";
import { SOLD_TO_CHIPS, type SoldTo } from "@/lib/saleFeedback";
import {
  type CreditView, type SaleReportView, type SoldItStatus, type NotEligibleReason, NOT_ELIGIBLE_COPY, PROOF_ACCEPT, SOLD_IT_TERMS,
  accuracyLine, checkProofFile, soldItApi, uploadProof, ukDay,
} from "@/lib/soldIt";

interface Props {
  valuationId: string;
  /** Called once a sale is saved, so the page can hide the "Still yours?" banner. */
  onSaved?: () => void;
}

const CHIPS = Object.keys(SOLD_TO_CHIPS) as SoldTo[];
const field = "w-full rounded-xl border border-white/15 bg-black/40 px-4 text-[#F7F5F3] placeholder:text-white/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00D6C8]";

function statusLine(status: SoldItStatus, credit: CreditView | null, reason: NotEligibleReason | null): string {
  if (status === "verified") return credit ? "Verified. Your next Premium Report is free until " + ukDay(credit.expiresAt) + "." : "Verified. Thank you.";
  if (status === "checking") return "We're checking the sale. Your free Premium usually arrives within a few days.";
  if (status === "not_eligible") return NOT_ELIGIBLE_COPY[reason ?? "no_owner"];
  if (status === "rejected") return "We couldn't verify this sale. Questions? Email hello@valu8.uk.";
  return "Add proof and we'll verify the sale for your free Premium.";
}

/** Owner-only "Sold it?" card (signed-in owner or guest owner). Never render on buyer share views.
 *  The estimate stays hidden until the price is entered, so it can't anchor the answer. */
export function SaleFeedbackCard({ valuationId, onSaved }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [report, setReport] = useState<SaleReportView | null>(null);
  const [credit, setCredit] = useState<CreditView | null>(null);
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState("");
  const [month, setMonth] = useState("");
  const [soldTo, setSoldTo] = useState<SoldTo | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notSold, setNotSold] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    soldItApi.status(valuationId).then((d) => { if (live) { setReport(d.report); setCredit(d.credit); } }).catch(() => null).finally(() => live && setLoaded(true));
    return () => { live = false; };
  }, [valuationId]);

  // Dashboard and emails link here with #sale-feedback; the report renders async so scroll once mounted.
  useEffect(() => {
    if (loaded && typeof window !== "undefined" && window.location.hash === "#sale-feedback")
      document.getElementById("sale-feedback")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [loaded]);

  const pickFile = (f: File | null) => { const e = checkProofFile(f); setError(e); setFile(e ? null : f); };

  const submit = async () => {
    if (!soldTo) { setError("Choose who bought it"); return; }
    if (!price.trim()) { setError("Enter the price it sold for"); return; }
    setBusy(true); setError(null);
    try {
      const res = await soldItApi.submit(valuationId, { salePrice: price, soldOn: month || null, soldTo, proofType: file?.type ?? null });
      let status = res.status;
      if (file && res.upload) { await uploadProof(res.upload, file); status = (await soldItApi.proofUploaded(valuationId)).status; }
      const cleaned = Math.round(Number(price.replace(/[£,\s]/g, "")));
      setReport({ status, salePrice: cleaned, soldOn: month ? month + "-01" : null, soldTo, estimate: res.estimate, accuracyPct: res.accuracyPct, proofReceived: !!file || !!report?.proofReceived, notEligibleReason: res.notEligibleReason });
      setEditing(false); setFile(null);
      try { posthog.capture?.("sale_feedback_saved", { sold_to: soldTo, accuracy_pct: res.accuracyPct, with_proof: !!file, status }); } catch { /* analytics optional */ }
      onSaved?.();
    } catch (e) {
      setError((e as Error)?.message || "Couldn't save that. Please try again.");
    } finally { setBusy(false); }
  };

  const addProofLater = async (f: File | null) => {
    const e = checkProofFile(f); if (e || !f || !report) { setError(e); return; }
    setBusy(true); setError(null);
    try {
      const res = await soldItApi.submit(valuationId, { salePrice: String(report.salePrice), soldOn: report.soldOn ? report.soldOn.slice(0, 7) : null, soldTo: report.soldTo, proofType: f.type });
      if (res.upload) await uploadProof(res.upload, f);
      const { status } = await soldItApi.proofUploaded(valuationId);
      setReport({ ...report, status, proofReceived: true });
    } catch (err) { setError((err as Error)?.message || "The proof didn't upload. Please try again."); } finally { setBusy(false); }
  };

  const markNotSold = async () => {
    setBusy(true); setError(null);
    try { await soldItApi.notSold(valuationId); setNotSold(true); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const shell = (children: React.ReactNode) => (
    <section id="sale-feedback" aria-label="Sold it?" data-testid="sold-it-card"
      className="mt-6 scroll-mt-44 rounded-2xl border border-white/10 p-6 sm:p-8"
      style={{ background: "#0B0B0B", color: "#F7F5F3", fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" }}>
      {children}
    </section>
  );

  if (!loaded) return null;

  if (notSold && !report) return shell(<>
    <p className="text-2xl font-semibold tracking-tight">Not sold yet. Got it.</p>
    <p className="mt-2 text-sm text-white/60">Come back once it's gone. Your free Premium will be waiting.</p>
  </>);

  if (report && !editing) {
    const line = accuracyLine(report.salePrice, report.estimate, report.accuracyPct);
    return shell(<div data-testid="sold-it-done">
      <div className="flex items-center gap-2 text-sm font-medium" style={{ color: "#00D6C8" }}><Check className="h-4 w-4" aria-hidden /> Sale saved</div>
      <p className="mt-3 text-4xl font-semibold tracking-tight">Thank you.</p>
      {line && <p className="mt-3 text-base text-white/80">{line}</p>}
      <p className="mt-2 text-base text-white/80" data-testid="sold-it-status">{statusLine(report.status, credit, report.notEligibleReason)}</p>
      {report.status === "needs_proof" && (
        <div className="mt-5">
          <input ref={fileRef} type="file" accept={PROOF_ACCEPT} className="sr-only" aria-label="Add proof" onChange={(e) => void addProofLater(e.target.files?.[0] ?? null)} />
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
            className="min-h-[48px] w-full rounded-xl border border-dashed border-white/25 px-4 text-sm font-semibold hover:border-[#00D6C8] sm:w-auto">
            {busy ? "Uploading…" : "Add proof"}
          </button>
          <p className="mt-2 text-xs text-white/50">Advert marked sold, invoice, or the V5C new-keeper slip with names covered. Deleted once checked.</p>
        </div>
      )}
      {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}
      {report.status !== "verified" && report.status !== "not_eligible" && (
        <button type="button" className="mt-5 text-sm text-white/50 underline underline-offset-4 hover:text-white" onClick={() => {
          setPrice(String(report.salePrice)); setMonth(report.soldOn ? report.soldOn.slice(0, 7) : ""); setSoldTo(report.soldTo); setEditing(true);
        }}>Edit</button>
      )}
    </div>);
  }

  return shell(<>
    <h3 className="text-4xl font-semibold tracking-tight sm:text-5xl">Sold it?</h3>
    <p className="mt-2 text-base text-white/70">Tell us what you got. Get your next Premium Report free.</p>

    <div className="mt-6 grid gap-4">
      <label className="grid gap-1.5">
        <span className="text-xs uppercase tracking-wider text-white/50">Sale price</span>
        <span className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl text-white/40" aria-hidden>£</span>
          <input inputMode="numeric" autoComplete="off" placeholder="8,250" value={price} onChange={(e) => setPrice(e.target.value)}
            className={field + " h-14 pl-9 text-2xl font-semibold tabular-nums"} aria-label="Sale price in pounds" />
        </span>
      </label>
      <label className="grid gap-1.5">
        <span className="text-xs uppercase tracking-wider text-white/50">Month sold</span>
        <input type="month" value={month} max={new Date().toISOString().slice(0, 7)} onChange={(e) => setMonth(e.target.value)} className={field + " h-12 text-base"} aria-label="Month sold" />
      </label>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 text-xs uppercase tracking-wider text-white/50">Who bought it</legend>
        <div className="grid grid-cols-2 gap-2">
          {CHIPS.map((k) => (
            <button key={k} type="button" aria-pressed={soldTo === k} onClick={() => setSoldTo(k)}
              className={"min-h-[48px] rounded-xl border px-3 text-sm font-medium transition " + (soldTo === k ? "border-[#00D6C8] bg-[#00D6C8]/10 text-white" : "border-white/15 text-white/80 hover:border-white/40")}>
              {SOLD_TO_CHIPS[k]}
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <input ref={fileRef} type="file" accept={PROOF_ACCEPT} className="sr-only" aria-label="Add proof (optional)" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
        <button type="button" onClick={() => fileRef.current?.click()}
          className="min-h-[48px] w-full rounded-xl border border-dashed border-white/25 px-4 text-left text-sm hover:border-[#00D6C8]">
          {file ? <span className="font-medium">Proof added: <span className="text-white/60">{file.name}</span></span> : <span className="font-medium">Add proof <span className="font-normal text-white/50">(optional)</span></span>}
        </button>
        <p className="mt-2 text-xs leading-relaxed text-white/50">Advert marked sold, invoice, or the V5C new-keeper slip with names covered. It's how we verify the sale for your free Premium, and we delete it once checked.</p>
      </div>
    </div>

    {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}
    <button type="button" onClick={() => void submit()} disabled={busy} data-testid="sold-it-submit"
      className="mt-6 min-h-[52px] w-full rounded-xl px-6 text-base font-semibold transition hover:brightness-110 disabled:opacity-60"
      style={{ background: "#00D6C8", color: "#111111" }}>
      {busy ? "Saving…" : "Claim free Premium"}
    </button>
    <p className="mt-3 text-center text-xs text-white/50">{SOLD_IT_TERMS}</p>
    {!report && (
      <button type="button" disabled={busy} onClick={() => void markNotSold()} className="mt-4 block w-full text-center text-sm text-white/50 underline underline-offset-4 hover:text-white">Not sold yet</button>
    )}
    {editing && <button type="button" onClick={() => setEditing(false)} className="mt-3 block w-full text-center text-sm text-white/50 hover:text-white">Cancel</button>}
  </>);
}
