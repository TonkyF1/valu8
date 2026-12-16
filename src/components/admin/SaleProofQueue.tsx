import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SOLD_TO_CHIPS, type SoldTo } from "@/lib/saleFeedback";

type Row = {
  valuation_id: string; car: string | null; mileage: number | null; sale_price: number; sold_on: string | null; sold_to: SoldTo;
  estimate_at_time: number | null; estimate_basis: "private" | "trade" | null; flags: string[]; status: string; not_eligible_reason: string | null;
  proofUrl: string | null; proof_uploaded_at: string | null; proof_deleted_at: string | null; created_at: string; accuracyPct: number | null;
};
type Acc = { count: number; medianAbsPct: number | null };
export type QueueData = { rows: Row[]; accuracy: { verified: Acc; selfReported: Acc } };

const STATUS: Record<string, string> = {
  pending_review: "Proof to review", needs_proof: "Waiting for proof", pending_dvla: "Waiting for DVLA", verified: "Verified",
  rejected: "Rejected", not_eligible: "No credit",
};

/** Admin: verify sale proofs (credit issued on Verify, proof deleted on either decision) and the verified vs self-reported accuracy split. */
export function SaleProofQueue({ initial }: { initial?: QueueData }) {
  const [data, setData] = useState<QueueData | null>(initial ?? null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data: d } = await supabase.functions.invoke("sale-report", { body: { action: "admin_queue" } });
    if (d && !(d as any).error) setData(d as QueueData);
  }, []);
  useEffect(() => { if (!initial) void load(); }, [initial, load]);

  const review = async (id: string, decision: "verify" | "reject") => {
    setBusy(id);
    await supabase.functions.invoke("sale-report", { body: { action: "admin_review", valuationId: id, decision } });
    setBusy(null);
    await load();
  };

  const tile = (label: string, a: Acc | undefined) => (
    <div className="rounded-xl border border-border bg-card/60 p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold">{a?.count ?? 0}<span className="ml-2 text-sm font-normal text-muted-foreground">{a?.medianAbsPct != null ? "median " + a.medianAbsPct + "% out" : "no median yet"}</span></dd>
    </div>
  );
  const rows = data?.rows ?? [];
  const toReview = rows.filter((r) => r.status === "pending_review");

  return (
    <section className="mt-8" data-testid="sale-proof-queue">
      <h2 className="text-lg font-semibold tracking-tight">Sold it? sale reports</h2>
      <p className="text-sm text-muted-foreground">Target: 200 real sales, median 12% out or better. Verify releases the free credit. Proofs are deleted on either decision.</p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        {tile("Verified sales", data?.accuracy.verified)}
        {tile("Self-reported sales", data?.accuracy.selfReported)}
        <div className="rounded-xl border border-border bg-card/60 p-4"><dt className="text-xs text-muted-foreground">Proofs to review</dt><dd className="mt-1 text-2xl font-semibold">{toReview.length}</dd></div>
      </dl>
      <div className="mt-4 overflow-x-auto rounded-xl border border-border">
        {rows.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No sale reports yet.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="p-3">Car</th><th className="p-3 text-right">Sold for</th><th className="p-3">Buyer</th><th className="p-3 text-right">Our figure</th><th className="p-3 text-right">Diff</th><th className="p-3">Flags</th><th className="p-3">Status</th><th className="p-3">Proof</th><th className="p-3" />
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.valuation_id} className="border-b border-border/50 last:border-0">
                  <td className="p-3">{r.car ?? "—"}{r.mileage ? <span className="text-muted-foreground"> · {r.mileage.toLocaleString("en-GB")} mi</span> : null}<div className="text-[11px] text-muted-foreground">{new Date(r.created_at).toLocaleDateString("en-GB")}{r.sold_on ? " · sold " + r.sold_on.slice(0, 7) : ""}</div></td>
                  <td className="p-3 text-right tabular-nums">£{r.sale_price.toLocaleString("en-GB")}</td>
                  <td className="p-3">{SOLD_TO_CHIPS[r.sold_to] ?? r.sold_to}</td>
                  <td className="p-3 text-right tabular-nums">{r.estimate_at_time ? "£" + r.estimate_at_time.toLocaleString("en-GB") : "—"}<div className="text-[11px] text-muted-foreground">{r.estimate_basis ?? ""}</div></td>
                  <td className="p-3 text-right tabular-nums">{r.accuracyPct == null ? "—" : (r.accuracyPct > 0 ? "+" : "") + r.accuracyPct + "%"}</td>
                  <td className="p-3 text-xs">{r.flags.filter((f) => f !== "no_date").join(", ") || "—"}</td>
                  <td className="p-3 whitespace-nowrap">{STATUS[r.status] ?? r.status}{r.not_eligible_reason ? <div className="text-[11px] text-muted-foreground">{r.not_eligible_reason}</div> : null}</td>
                  <td className="p-3 whitespace-nowrap">{r.proofUrl ? <a href={r.proofUrl} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">Open</a> : r.proof_deleted_at ? <span className="text-muted-foreground">Deleted</span> : "—"}</td>
                  <td className="p-3 whitespace-nowrap">
                    {(r.status === "pending_review" || r.status === "needs_proof" || r.status === "pending_dvla") && (
                      <span className="flex gap-2">
                        <Button size="sm" disabled={busy === r.valuation_id || !r.proofUrl} onClick={() => void review(r.valuation_id, "verify")}>Verify</Button>
                        <Button size="sm" variant="outline" disabled={busy === r.valuation_id} onClick={() => void review(r.valuation_id, "reject")}>Reject</Button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
