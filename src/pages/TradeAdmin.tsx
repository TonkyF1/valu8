import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Header, TestModeBanner } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { useSeo } from "@/lib/seo";
import { adminGrant, adminList, adminReview, TradeError } from "@/lib/trade/api";
import { PROOF_RETENTION_DAYS } from "../../supabase/functions/_shared/tradePlan";

// Admin only: the trade-admin function checks the admin role from the JWT. This page only hides UI.
const gbp = (n?: number | null) => (typeof n === "number" && n > 0 ? "£" + Math.round(n).toLocaleString("en-GB") : "–");
const d = (s?: string | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "–");
type S = "pending" | "verified" | "rejected";

export default function TradeAdmin() {
  useSeo({ title: "Trade deals | Valu8 admin", description: "Data-swap review.", path: "/trade/admin", noindex: true });
  const [status, setStatus] = useState<S>("pending");
  const [deals, setDeals] = useState<any[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setDeals(null); setSel(new Set());
    adminList(status).then((r) => { setDeals(r.deals); if (r.deleted) toast(r.deleted + " old proof file" + (r.deleted === 1 ? "" : "s") + " deleted"); })
      .catch((e) => { if (e instanceof TradeError && e.status === 403) setDenied(true); else toast.error((e as Error).message); setDeals([]); });
  }, [status]);
  useEffect(load, [load]);

  async function decide(s: "verified" | "rejected") {
    setBusy(true);
    try {
      const r = await adminReview([...sel], s, note || undefined);
      toast.success(r.updated + " deal" + (r.updated === 1 ? "" : "s") + " " + s + (r.granted.length ? " · " + r.granted.length + " free month" + (r.granted.length === 1 ? "" : "s") + " granted" : ""));
      setNote(""); load();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  if (denied) return <div className="min-h-screen flex flex-col"><Header /><main className="container py-20"><h1 className="text-2xl font-semibold">Admins only</h1></main></div>;
  const all = deals ?? [];
  return (
    <div className="min-h-screen flex flex-col">
      <TestModeBanner />
      <Header />
      <main id="main" className="flex-1 container max-w-7xl py-10">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">Valu8 Trade · Admin</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Data-swap deals</h1>
        <p className="mt-2 text-muted-foreground">Check each deal against its proof. Ten checked deals sent in a calendar month earn that member a free month (max six). Proof is deleted {PROOF_RETENTION_DAYS} days after review.</p>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {(["pending", "verified", "rejected"] as S[]).map((s) => <Button key={s} size="sm" variant={status === s ? "secondary" : "ghost"} onClick={() => setStatus(s)}>{s === "pending" ? "Waiting" : s === "verified" ? "Checked" : "Not accepted"}</Button>)}
        </div>
        {status === "pending" ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note to member (optional)" className="h-9 w-72 rounded-md border border-input bg-background px-3 text-sm" maxLength={300} />
            <Button size="sm" variant="hero" disabled={!sel.size || busy} onClick={() => decide("verified")}>Mark {sel.size || ""} checked</Button>
            <Button size="sm" variant="outline" disabled={!sel.size || busy} onClick={() => decide("rejected")}>Not accepted</Button>
          </div>
        ) : null}
        <div className="mt-5 overflow-x-auto rounded-2xl border border-border/60">
          <table className="w-full text-sm min-w-[1000px]" data-testid="trade-admin-deals">
            <thead className="bg-card/80 text-muted-foreground text-xs uppercase tracking-wider">
              <tr>
                <th className="px-3 py-3 w-8"><input type="checkbox" aria-label="Select all" checked={!!all.length && sel.size === all.length} onChange={(e) => setSel(e.target.checked ? new Set(all.map((x) => x.id)) : new Set())} /></th>
                <th className="text-left font-medium px-3 py-3">Member</th><th className="text-left font-medium px-3 py-3">Reg</th>
                <th className="text-right font-medium px-3 py-3">Bought</th><th className="text-right font-medium px-3 py-3">Sold</th><th className="text-right font-medium px-3 py-3">Margin</th>
                <th className="text-right font-medium px-3 py-3">Miles</th><th className="text-left font-medium px-3 py-3">Proof</th><th className="text-right font-medium px-3 py-3">Sent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {deals === null ? <tr><td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">Loading…</td></tr> : !all.length ? <tr><td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">Nothing here.</td></tr> : all.map((x) => {
                const margin = x.price_sold - x.price_paid - (x.buyer_fees ?? 0) - (x.prep_costs ?? 0);
                return (
                  <tr key={x.id} className="align-top">
                    <td className="px-3 py-3"><input type="checkbox" aria-label={"Select " + x.registration} checked={sel.has(x.id)} onChange={(e) => setSel((p) => { const n = new Set(p); if (e.target.checked) n.add(x.id); else n.delete(x.id); return n; })} /></td>
                    <td className="px-3 py-3"><div className="max-w-[180px] truncate">{x.email || x.user_id.slice(0, 8)}</div><button type="button" className="text-xs text-primary hover:underline" onClick={async () => { try { const r = await adminGrant(x.user_id); toast.success("Free month granted (" + r.appliedTo + ")"); } catch (e) { toast.error((e as Error).message); } }}>Grant a free month</button></td>
                    <td className="px-3 py-3 font-mono">{x.registration}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{gbp(x.price_paid)}<div className="text-xs text-muted-foreground">{d(x.date_bought)} · {x.bought_from}{x.buyer_fees ? " · fees " + gbp(x.buyer_fees) : ""}</div></td>
                    <td className="px-3 py-3 text-right tabular-nums">{gbp(x.price_sold)}<div className="text-xs text-muted-foreground">{d(x.date_sold)} · {x.sold_via}</div></td>
                    <td className={"px-3 py-3 text-right tabular-nums " + (margin < 0 ? "text-destructive" : "")}>{margin < 0 ? "−" : ""}{gbp(Math.abs(margin))}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{x.mileage_bought.toLocaleString("en-GB")}<div className="text-xs text-muted-foreground">→ {x.mileage_sold.toLocaleString("en-GB")}</div></td>
                    <td className="px-3 py-3">{x.proof_url ? <a href={x.proof_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">Open</a> : x.proof_deleted_at ? <span className="text-muted-foreground">Deleted {d(x.proof_deleted_at)}</span> : <span className="text-destructive">None</span>}{x.condition_note ? <div className="text-xs text-muted-foreground max-w-[200px]">{x.condition_note}</div> : null}{x.review_note ? <div className="text-xs text-muted-foreground">Note: {x.review_note}</div> : null}</td>
                    <td className="px-3 py-3 text-right text-muted-foreground">{d(x.submitted_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
