import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Download, FileDown, FileUp, Loader2, RefreshCw, Star, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Header, TestModeBanner } from "@/components/Layout";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { useSeo } from "@/lib/seo";
import { CONTACT_EMAIL } from "@/lib/site";
import {
  addWatch, listDeals, listWatch, refreshWatch, removeWatch, runBatch, submitDeals, tradeAgree, tradePortal, tradeStatus, valueReg, watchChange,
  TradeError, type DealListRow, type TradeResult, type TradeStatus, type WatchRow,
} from "@/lib/trade/api";
import { downloadBuyerPdf } from "@/lib/trade/buyerPdf";
import { resultsCsv } from "@/lib/trade/results";
import { DEAL_TEMPLATE_CSV, DEALS_PER_CREDIT, MAX_BATCH, PROOF_RETENTION_DAYS, parseDealCsv, parseRegInput, type DealParse } from "../../supabase/functions/_shared/tradePlan";

const gbp = (n?: number | null) => (typeof n === "number" && isFinite(n) && n > 0 ? "£" + Math.round(n).toLocaleString("en-GB") : "–");
const fmtReg = (r: string) => (/^[A-Z]{2}\d{2}[A-Z]{3}$/.test(r) ? r.slice(0, 4) + " " + r.slice(4) : r);
const ukDate = (s?: string | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "–");
const ukTime = (s?: string | null) => (s ? new Date(s).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "–");
const monthName = (ym: string) => new Date(ym + "-01T12:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric" });

type Tab = "value" | "watchlist" | "swap";

function download(name: string, text: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PlanBar({ status, onManage }: { status: TradeStatus | null; onManage: () => void }) {
  if (!status) return <div className="h-[74px] rounded-2xl border border-border/60 bg-card/40 animate-pulse" />;
  const a = status.access;
  if (!a.active) {
    return (
      <div className="rounded-2xl border border-primary/40 bg-card/70 p-5 flex flex-col sm:flex-row sm:items-center gap-4 justify-between" data-testid="trade-plan-none">
        <div><p className="font-semibold">You don't have a Trade plan yet</p><p className="text-sm text-muted-foreground">Start a free month, or buy a £6.99 day pass for an auction day.</p></div>
        <Button asChild variant="hero"><Link to="/trade#pricing">See plans</Link></Button>
      </div>
    );
  }
  const label = a.plan === "monthly" ? (status.account?.status === "trialing" ? "Monthly · free month" : "Monthly") : a.plan === "day_pass" ? "Day pass" : a.plan === "credit" ? "Free month (data swap)" : "Admin";
  const ends = a.plan === "day_pass" ? "Ends " + ukTime(a.endsAt) : a.plan === "monthly" ? (status.account?.cancelAtPeriodEnd ? "Ends " : "Renews ") + ukDate(a.endsAt) : a.plan === "credit" ? "Until " + ukDate(a.endsAt) : "";
  const pct = a.plan === "admin" ? 0 : Math.min(100, Math.round((status.used / a.limit) * 100));
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-5" data-testid="trade-plan">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 justify-between">
        <div className="flex items-baseline gap-3 flex-wrap"><span className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{label}</span><span className="text-sm text-muted-foreground">{ends}</span></div>
        <div className="flex items-center gap-4">
          {a.plan !== "admin" ? <span className="text-sm tabular-nums"><span className="font-semibold">{status.remaining.toLocaleString("en-GB")}</span> <span className="text-muted-foreground">of {a.limit.toLocaleString("en-GB")} left</span></span> : null}
          {status.account?.hasBilling && a.plan === "monthly" ? <Button variant="ghost" size="sm" onClick={onManage}>Manage</Button> : null}
        </div>
      </div>
      {a.plan !== "admin" ? <div className="mt-3 h-1 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary" style={{ width: pct + "%" }} /></div> : null}
      {status.suggestMonthly ? <p className="mt-3 text-sm text-primary">You've bought several day passes this month. <Link to="/trade#pricing" className="underline">Monthly is £29</Link> with a free first month.</p> : null}
    </div>
  );
}

function Money({ v, strong }: { v?: number | null; strong?: boolean }) {
  return <span className={"tabular-nums " + (strong ? "font-semibold text-foreground" : "text-foreground/85")}>{gbp(v)}</span>;
}

function ValueTab({ status, onUsed, watched, onWatched }: { status: TradeStatus | null; onUsed: () => void; watched: Set<string>; onWatched: (r: TradeResult) => void }) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<TradeResult[]>([]);
  const [running, setRunning] = useState(false);
  const [asking, setAsking] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => parseRegInput(text), [text]);
  const done = rows.filter((r) => r.state === "done" || r.state === "unpriced" || r.state === "error").length;
  const can = !!status?.access.active && parsed.regs.length > 0 && !running;

  async function run() {
    const items = parsed.regs;
    setRows(items.map((i) => ({ registration: i.registration, state: "queued" })));
    setRunning(true);
    try {
      await runBatch(items, (i, r) => setRows((prev) => { const n = prev.slice(); n[i] = r; return n; }));
    } catch (e) { toast.error((e as Error).message); }
    finally { setRunning(false); onUsed(); }
  }

  async function onFile(f?: File) {
    if (!f) return;
    if (f.size > 512_000) { toast.error("That file is too big. Up to 50 regs at a time."); return; }
    setText(await f.text());
  }

  const rowActions = (r: TradeResult) => (
    <div className="mt-3 md:mt-0 flex items-center justify-end gap-1">
      <input aria-label={"Asking price for " + r.registration + " (optional, for the PDF)"} inputMode="numeric" placeholder="Ask £" value={asking[r.registration] ?? ""} onChange={(e) => setAsking((p) => ({ ...p, [r.registration]: e.target.value }))} className="mr-1 w-[84px] rounded-md border border-input bg-background px-2 py-1.5 text-xs tabular-nums" />
      <Button variant="ghost" size="icon" aria-label={watched.has(r.registration) ? "On your watchlist" : "Add to watchlist"} onClick={async () => { try { await addWatch(r); onWatched(r); toast.success(fmtReg(r.registration) + " added to your watchlist"); } catch (e) { toast.error((e as Error).message); } }}><Star className={"h-4 w-4 " + (watched.has(r.registration) ? "fill-primary text-primary" : "")} /></Button>
      <Button variant="ghost" size="icon" aria-label="Buyer PDF" onClick={() => { const a = Number((asking[r.registration] ?? "").replace(/[^0-9]/g, "")); void downloadBuyerPdf(r, a > 0 ? a : null); }}><FileDown className="h-4 w-4" /></Button>
    </div>
  );

  return (
    <div>
      <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
        <div>
          <label htmlFor="regs" className="text-sm font-medium">Registrations</label>
          <Textarea id="regs" value={text} onChange={(e) => setText(e.target.value)} rows={6} spellCheck={false} className="mt-2 font-mono uppercase tracking-wide" placeholder={"AB12 CDE, 112000\nLD15 XYZ\nWV14 KLM 98k"} data-testid="trade-regs" />
          <p className="mt-2 text-sm text-muted-foreground" data-testid="trade-parse">
            {parsed.regs.length ? parsed.regs.length + " car" + (parsed.regs.length === 1 ? "" : "s") + " ready" : "One per line. Add a mileage after the reg, or we'll use the last MOT reading."}
            {parsed.overLimit ? " · " + parsed.overLimit + " over the " + MAX_BATCH + " limit left out" : ""}
            {parsed.duplicates ? " · " + parsed.duplicates + " duplicate" + (parsed.duplicates === 1 ? "" : "s") + " removed" : ""}
            {parsed.invalid.length ? " · not a reg: " + parsed.invalid.slice(0, 3).join(", ") + (parsed.invalid.length > 3 ? "…" : "") : ""}
          </p>
        </div>
        <div className="flex md:flex-col gap-2 md:pt-7">
          <Button variant="hero" size="lg" disabled={!can} onClick={run} data-testid="trade-run">{running ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Valuing {done} of {rows.length}</> : "Value " + (parsed.regs.length || "") + " car" + (parsed.regs.length === 1 ? "" : "s")}</Button>
          <Button variant="outline" size="lg" onClick={() => fileRef.current?.click()}><Upload className="mr-2 h-4 w-4" />Upload CSV</Button>
          <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      </div>

      {rows.length ? (
        <div className="mt-8">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-lg font-semibold">Results</h2>
            <Button variant="outline" size="sm" disabled={!rows.some((r) => r.state === "done")} onClick={() => download("valu8-trade-" + new Date().toISOString().slice(0, 10) + ".csv", resultsCsv(rows))} data-testid="trade-export"><Download className="mr-2 h-4 w-4" />Export CSV</Button>
          </div>
          <ul className="md:hidden space-y-3" data-testid="trade-results-cards">
            {rows.map((r) => (
              <li key={r.registration} className="rounded-2xl border border-border/60 bg-card/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div><span className="inline-block rounded bg-[#FFD500] px-1.5 py-0.5 font-mono text-xs font-bold text-black">{fmtReg(r.registration)}</span><div className="mt-1 text-sm text-foreground/85">{[r.year, r.make, r.model].filter(Boolean).join(" ") || (r.state === "queued" || r.state === "working" ? "…" : "")}</div></div>
                  <div className="text-right text-xs text-muted-foreground tabular-nums">{r.mileage ? r.mileage.toLocaleString("en-GB") + " mi" : ""}{r.mileageSource === "mot" && r.mileage ? <div>last MOT</div> : null}</div>
                </div>
                {r.state === "done" ? (<>
                  <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                    <div><dt className="text-[11px] uppercase tracking-wider text-muted-foreground">Private</dt><dd className="mt-0.5"><Money v={r.privateSale} strong /></dd></div>
                    <div><dt className="text-[11px] uppercase tracking-wider text-muted-foreground">Dealer</dt><dd className="mt-0.5"><Money v={r.dealerRetail} /></dd></div>
                    <div><dt className="text-[11px] uppercase tracking-wider text-primary">Trade</dt><dd className="mt-0.5 tabular-nums font-semibold text-primary">{gbp(r.tradeValue)}</dd></div>
                  </dl>
                  {r.privateLow && r.privateHigh && r.privateLow < r.privateHigh ? <p className="mt-1 text-xs text-muted-foreground tabular-nums">Private range {gbp(r.privateLow)}–{gbp(r.privateHigh)}</p> : null}
                  {rowActions(r)}
                </>) : <p className="mt-3 text-sm text-muted-foreground">{r.state === "queued" ? "Waiting" : r.state === "working" ? "Valuing…" : <>{r.error}{r.state === "unpriced" ? <> · <Link className="text-primary hover:underline" to={"/?reg=" + r.registration}>Full valuation</Link></> : null}</>}</p>}
              </li>
            ))}
          </ul>
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-border/60">
            <table className="w-full text-sm min-w-[760px]" data-testid="trade-results">
              <thead className="bg-card/80 text-muted-foreground text-xs uppercase tracking-wider">
                <tr><th className="text-left font-medium px-4 py-3">Car</th><th className="text-right font-medium px-3 py-3">Miles</th><th className="text-right font-medium px-3 py-3">Private sale</th><th className="text-right font-medium px-3 py-3">Dealer</th><th className="text-right font-medium px-3 py-3 text-primary">Trade / part-ex</th><th className="px-3 py-3"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {rows.map((r) => (
                  <tr key={r.registration} className="align-top">
                    <td className="px-4 py-3"><span className="inline-block rounded bg-[#FFD500] px-1.5 py-0.5 font-mono text-xs font-bold text-black">{fmtReg(r.registration)}</span><div className="mt-1 text-foreground/85">{[r.year, r.make, r.model].filter(Boolean).join(" ") || (r.state === "queued" || r.state === "working" ? "…" : "")}</div></td>
                    <td className="px-3 py-3 text-right tabular-nums text-foreground/85">{r.mileage ? r.mileage.toLocaleString("en-GB") : "–"}{r.mileageSource === "mot" && r.mileage ? <div className="text-xs text-muted-foreground">last MOT</div> : null}</td>
                    {r.state === "done" ? (<>
                      <td className="px-3 py-3 text-right"><Money v={r.privateSale} strong />{r.privateLow && r.privateHigh && r.privateLow < r.privateHigh ? <div className="text-xs text-muted-foreground tabular-nums">{gbp(r.privateLow)}–{gbp(r.privateHigh)}</div> : null}</td>
                      <td className="px-3 py-3 text-right"><Money v={r.dealerRetail} /></td>
                      <td className="px-3 py-3 text-right"><span className="tabular-nums font-semibold text-primary">{gbp(r.tradeValue)}</span></td>
                      <td className="px-3 py-3">{rowActions(r)}</td>
                    </>) : (
                      <td colSpan={4} className="px-3 py-3 text-right text-muted-foreground">{r.state === "queued" ? "Waiting" : r.state === "working" ? <span className="inline-flex items-center gap-2"><Loader2 className="h-3.5 w-3.5 animate-spin" />Valuing</span> : <>{r.error}{r.state === "unpriced" ? <> · <Link className="text-primary hover:underline" to={"/?reg=" + r.registration}>Full valuation</Link></> : null}</>}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Estimates from UK advert asking prices, adjusted for age and mileage. Trade / part-ex is roughly what a dealer or trade buyer would pay. Cars we can't price don't count towards your allowance. Add an asking price to put it on the buyer PDF; the PDF never shows the trade figure.</p>
        </div>
      ) : null}
    </div>
  );
}

function WatchTab({ status, rows, setRows, onUsed }: { status: TradeStatus | null; rows: WatchRow[] | null; setRows: (f: (r: WatchRow[] | null) => WatchRow[] | null) => void; onUsed: () => void }) {
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const active = !!status?.access.active;

  async function refresh(list: WatchRow[]) {
    setBusy(new Set(list.map((w) => w.id)));
    try {
      await runBatch(list.map((w) => ({ registration: w.registration, mileage: w.mileage })), async (i, r) => {
        if (r.state !== "done") return;
        try { const u = await refreshWatch(list[i], r); setRows((p) => (p ?? []).map((x) => (x.id === u.id ? u : x))); } catch { /* keep the old row */ }
        setBusy((b) => { const n = new Set(b); n.delete(list[i].id); return n; });
      }, 3, valueReg);
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(new Set()); onUsed(); }
  }

  if (!rows) return <div className="h-40 rounded-2xl border border-border/60 bg-card/40 animate-pulse" />;
  if (!rows.length) return <div className="rounded-2xl border border-dashed border-border p-10 text-center"><Star className="mx-auto h-6 w-6 text-muted-foreground" /><p className="mt-3 font-semibold">Nothing on your watchlist yet</p><p className="mt-1 text-sm text-muted-foreground">Value some cars, then tap the star on any you want to keep an eye on.</p></div>;
  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-sm text-muted-foreground">{rows.length} car{rows.length === 1 ? "" : "s"}. Each refresh counts as one valuation.</p>
        <Button variant="outline" size="sm" disabled={!active || busy.size > 0} onClick={() => refresh(rows)}><RefreshCw className={"mr-2 h-4 w-4 " + (busy.size ? "animate-spin" : "")} />Refresh all</Button>
      </div>
      <ul className="md:hidden space-y-3" data-testid="trade-watchlist-cards">
        {rows.map((w) => {
          const c = watchChange(w);
          return (
            <li key={w.id} className="rounded-2xl border border-border/60 bg-card/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div><span className="inline-block rounded bg-[#FFD500] px-1.5 py-0.5 font-mono text-xs font-bold text-black">{fmtReg(w.registration)}</span><div className="mt-1 text-sm text-foreground/85">{w.label ?? ""}</div></div>
                <div className="flex -mr-2">
                  <Button variant="ghost" size="icon" aria-label="Refresh" disabled={!active || busy.has(w.id)} onClick={() => refresh([w])}><RefreshCw className={"h-4 w-4 " + (busy.has(w.id) ? "animate-spin" : "")} /></Button>
                  <Button variant="ghost" size="icon" aria-label="Remove" onClick={async () => { try { await removeWatch(w.id); setRows((p) => (p ?? []).filter((x) => x.id !== w.id)); } catch (e) { toast.error((e as Error).message); } }}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div><dt className="text-[11px] uppercase tracking-wider text-muted-foreground">Private</dt><dd className="mt-0.5"><Money v={w.private_value} strong /></dd></div>
                <div><dt className="text-[11px] uppercase tracking-wider text-muted-foreground">Change</dt><dd className={"mt-0.5 tabular-nums " + (c && c.diff > 0 ? "text-[hsl(var(--success))]" : c && c.diff < 0 ? "text-destructive" : "text-muted-foreground")}>{c ? (c.diff === 0 ? "None" : (c.diff > 0 ? "+" : "−") + gbp(Math.abs(c.diff))) : "First look"}</dd></div>
                <div><dt className="text-[11px] uppercase tracking-wider text-primary">Trade</dt><dd className="mt-0.5 tabular-nums font-semibold text-primary">{gbp(w.trade_value)}</dd></div>
              </dl>
              <p className="mt-2 text-xs text-muted-foreground">Checked {ukDate(w.checked_at)}{w.prev_checked_at ? " · compared with " + ukDate(w.prev_checked_at) : ""}</p>
            </li>
          );
        })}
      </ul>
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-border/60">
        <table className="w-full text-sm min-w-[720px]" data-testid="trade-watchlist">
          <thead className="bg-card/80 text-muted-foreground text-xs uppercase tracking-wider">
            <tr><th className="text-left font-medium px-4 py-3">Car</th><th className="text-right font-medium px-3 py-3">Private sale</th><th className="text-right font-medium px-3 py-3">Since last look</th><th className="text-right font-medium px-3 py-3 text-primary">Trade / part-ex</th><th className="text-right font-medium px-3 py-3">Checked</th><th className="px-3 py-3"><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((w) => {
              const c = watchChange(w);
              return (
                <tr key={w.id}>
                  <td className="px-4 py-3"><span className="inline-block rounded bg-[#FFD500] px-1.5 py-0.5 font-mono text-xs font-bold text-black">{fmtReg(w.registration)}</span><div className="mt-1 text-foreground/85">{w.label ?? ""}{w.mileage ? <span className="text-muted-foreground"> · {w.mileage.toLocaleString("en-GB")} mi</span> : null}</div></td>
                  <td className="px-3 py-3 text-right"><Money v={w.private_value} strong /></td>
                  <td className="px-3 py-3 text-right tabular-nums">{c ? <span className={"inline-flex items-center gap-1 " + (c.diff > 0 ? "text-[hsl(var(--success))]" : c.diff < 0 ? "text-destructive" : "text-muted-foreground")}>{c.diff > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : c.diff < 0 ? <ArrowDownRight className="h-3.5 w-3.5" /> : null}{c.diff === 0 ? "No change" : (c.diff > 0 ? "+" : "−") + gbp(Math.abs(c.diff)) + " (" + (c.pct > 0 ? "+" : "") + c.pct + "%)"}</span> : <span className="text-muted-foreground">First look</span>}{w.prev_checked_at ? <div className="text-xs text-muted-foreground">vs {ukDate(w.prev_checked_at)}</div> : null}</td>
                  <td className="px-3 py-3 text-right"><span className="tabular-nums font-semibold text-primary">{gbp(w.trade_value)}</span></td>
                  <td className="px-3 py-3 text-right text-muted-foreground">{ukDate(w.checked_at)}</td>
                  <td className="px-3 py-3"><div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" aria-label="Refresh" disabled={!active || busy.has(w.id)} onClick={() => refresh([w])}><RefreshCw className={"h-4 w-4 " + (busy.has(w.id) ? "animate-spin" : "")} /></Button>
                    <Button variant="ghost" size="icon" aria-label="Remove" onClick={async () => { try { await removeWatch(w.id); setRows((p) => (p ?? []).filter((x) => x.id !== w.id)); } catch (e) { toast.error((e as Error).message); } }}><Trash2 className="h-4 w-4" /></Button>
                  </div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SwapTab({ status, userId, onChange }: { status: TradeStatus | null; userId: string; onChange: () => void }) {
  const [deals, setDeals] = useState<DealListRow[] | null>(null);
  const [parse, setParse] = useState<DealParse | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const csvRef = useRef<HTMLInputElement>(null); const proofRef = useRef<HTMLInputElement>(null);
  useEffect(() => { listDeals().then(setDeals).catch(() => setDeals([])); }, []);
  const agreed = !!status?.account?.dataAgreement;
  const s = status?.swap;
  const names = new Set(files.map((f) => f.name.toLowerCase()));
  const missingProof = parse ? parse.rows.filter((r) => !r.proof_file || !names.has(r.proof_file.toLowerCase())).length : 0;

  async function submit() {
    if (!parse?.rows.length) return;
    setBusy(true);
    try {
      if (!agreed) await tradeAgree();
      const r = await submitDeals(userId, parse.rows, files);
      toast.success(r.saved + " deal" + (r.saved === 1 ? "" : "s") + " sent for checking");
      setParse(null); setFiles([]); setDeals(await listDeals()); onChange();
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div className="grid gap-8">
      {s ? (
        <div className="rounded-2xl border border-border/60 bg-card/60 p-6" data-testid="trade-swap-progress">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{monthName(s.month)}</p>
          <p className="mt-3 text-4xl font-semibold tabular-nums">{s.verified}<span className="text-muted-foreground text-2xl"> / {DEALS_PER_CREDIT}</span></p>
          <p className="mt-1 text-muted-foreground">{s.earned ? "This month's free month is earned. Thank you." : s.creditsLeft === 0 ? "You've earned the maximum six free months." : s.verified + " checked deal" + (s.verified === 1 ? "" : "s") + " this month" + (s.pending ? ", " + s.pending + " waiting to be checked" : "") + ". " + s.needed + " more earn" + (s.needed === 1 ? "s" : "") + " a free month."}</p>
          <div className="mt-4 h-1 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary" style={{ width: Math.min(100, (s.verified / DEALS_PER_CREDIT) * 100) + "%" }} /></div>
          {status?.credits.filter((c) => c.reason === "data_swap").length ? <p className="mt-4 text-sm text-muted-foreground">Free months earned: {status.credits.filter((c) => c.reason === "data_swap").map((c) => monthName(c.month)).join(", ")}</p> : null}
        </div>
      ) : null}

      <div>
        <h2 className="text-lg font-semibold">Send deals</h2>
        <p className="mt-1 text-sm text-muted-foreground">One row per car you've bought and sold. Attach the invoices, receipts or a screenshot of the sold advert, and name each file in the proof_file column.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => csvRef.current?.click()}><FileUp className="mr-2 h-4 w-4" />Choose spreadsheet (CSV)</Button>
          <Button variant="outline" onClick={() => proofRef.current?.click()}><Upload className="mr-2 h-4 w-4" />Add proof files{files.length ? " (" + files.length + ")" : ""}</Button>
          <Button variant="ghost" onClick={() => download("valu8-deals-template.csv", DEAL_TEMPLATE_CSV)}><Download className="mr-2 h-4 w-4" />Template</Button>
          <input ref={csvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setParse(parseDealCsv(await f.text())); }} />
          <input ref={proofRef} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp,image/heic" className="hidden" onChange={(e) => { const fs = Array.from(e.target.files ?? []).filter((f) => f.size <= 10 * 1024 * 1024); e.target.value = ""; setFiles((p) => [...p, ...fs].slice(0, 100)); }} />
        </div>
        <p className="mt-3 text-sm text-foreground/85 rounded-xl border border-border/60 bg-card/40 px-4 py-3">Please black out names and addresses on your proof before sending. We only need the reg, prices, dates and mileage. Proof is kept in private storage and deleted {PROOF_RETENTION_DAYS} days after we've checked it.</p>

        {parse ? (
          <div className="mt-4 rounded-2xl border border-border/60 p-5" data-testid="trade-swap-preview">
            <p className="font-semibold">{parse.rows.length} deal{parse.rows.length === 1 ? "" : "s"} ready{parse.errors.length ? ", " + parse.errors.length + " to fix" : ""}</p>
            {parse.errors.length ? <ul className="mt-2 text-sm text-destructive space-y-1">{parse.errors.slice(0, 8).map((e) => <li key={e.line}>{e.line ? "Line " + e.line + ": " : ""}{e.message}</li>)}</ul> : null}
            {parse.rows.length && missingProof ? <p className="mt-2 text-sm text-muted-foreground">{missingProof} deal{missingProof === 1 ? " has" : "s have"} no matching proof file yet. Deals without proof can't be checked.</p> : null}
            {!agreed ? <label className="mt-4 flex gap-3 text-sm items-start"><input type="checkbox" className="mt-1 accent-[hsl(var(--primary))]" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I've covered names and addresses on my proof. Valu8 may use the reg, prices, dates and mileage to make its valuations more accurate, and will never show them or who I am publicly.</span></label> : null}
            <Button className="mt-4" variant="hero" disabled={busy || !parse.rows.length || (!agreed && !agree)} onClick={submit}>{busy ? "Sending…" : "Send " + parse.rows.length + " deal" + (parse.rows.length === 1 ? "" : "s")}</Button>
          </div>
        ) : null}
      </div>

      <div>
        <h2 className="text-lg font-semibold">Your deals</h2>
        {deals === null ? <div className="mt-3 h-24 rounded-2xl border border-border/60 bg-card/40 animate-pulse" /> : !deals.length ? <p className="mt-2 text-sm text-muted-foreground">None sent yet.</p> : (
          <div className="mt-3 overflow-x-auto rounded-2xl border border-border/60">
            <table className="w-full text-sm min-w-[560px]" data-testid="trade-deals">
              <thead className="bg-card/80 text-muted-foreground text-xs uppercase tracking-wider"><tr><th className="text-left font-medium px-4 py-3">Reg</th><th className="text-right font-medium px-3 py-3">Paid</th><th className="text-right font-medium px-3 py-3">Sold</th><th className="text-right font-medium px-3 py-3">Sent</th><th className="text-right font-medium px-4 py-3">Status</th></tr></thead>
              <tbody className="divide-y divide-border/60">{deals.map((d) => (
                <tr key={d.id}><td className="px-4 py-3 font-mono">{fmtReg(d.registration)}</td><td className="px-3 py-3 text-right tabular-nums">{gbp(d.price_paid)}</td><td className="px-3 py-3 text-right tabular-nums">{gbp(d.price_sold)}</td><td className="px-3 py-3 text-right text-muted-foreground">{ukDate(d.submitted_at)}</td>
                  <td className="px-4 py-3 text-right"><span className={d.status === "verified" ? "text-primary" : d.status === "rejected" ? "text-destructive" : "text-muted-foreground"}>{d.status === "verified" ? "Checked" : d.status === "rejected" ? "Not accepted" : "Waiting"}</span>{d.review_note ? <div className="text-xs text-muted-foreground">{d.review_note}</div> : null}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TradeApp() {
  useSeo({ title: "Valu8 Trade | Valu8", description: "Your Valu8 Trade desk.", path: "/trade/app", noindex: true });
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = (["value", "watchlist", "swap"].includes(params.get("tab") ?? "") ? params.get("tab") : "value") as Tab;
  const [status, setStatus] = useState<TradeStatus | null>(null);
  const [watch, setWatch] = useState<WatchRow[] | null>(null);
  const load = useCallback(() => { tradeStatus().then(setStatus).catch((e) => { if (!(e instanceof TradeError)) return; toast.error(e.message); }); }, []);
  useEffect(() => { load(); listWatch().then(setWatch).catch(() => setWatch([])); }, [load]);
  useEffect(() => {
    if (params.get("billing") !== "success") return;
    toast.success("You're in. Trade can take a few seconds to switch on.");
    const t = setTimeout(load, 4000);
    return () => clearTimeout(t);
  }, [params, load]);
  const watched = useMemo(() => new Set((watch ?? []).map((w) => w.registration)), [watch]);

  async function manage() {
    try { const r = await tradePortal(); window.location.assign(r.url); } catch (e) { toast.error((e as Error).message); }
  }

  const tabs: [Tab, string][] = [["value", "Value cars"], ["watchlist", "Watchlist" + (watch?.length ? " · " + watch.length : "")], ["swap", "Data swap"]];
  return (
    <div className="min-h-screen flex flex-col">
      <TestModeBanner />
      <Header />
      <main id="main" className="flex-1 container max-w-6xl py-10 md:py-14">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">Valu8 Trade</p>
        <h1 className="mt-3 text-4xl md:text-5xl font-semibold tracking-tight">Trade desk</h1>
        <div className="mt-8"><PlanBar status={status} onManage={manage} /></div>
        <nav className="mt-8 flex gap-1 border-b border-border/60 overflow-x-auto" aria-label="Trade sections">
          {tabs.map(([k, label]) => (
            <button key={k} type="button" onClick={() => setParams(k === "value" ? {} : { tab: k }, { replace: true })} className={"px-4 py-3 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors " + (tab === k ? "border-primary text-foreground font-medium" : "border-transparent text-muted-foreground hover:text-foreground")} aria-current={tab === k ? "page" : undefined}>{label}</button>
          ))}
        </nav>
        <div className="mt-8">
          {tab === "value" ? <ValueTab status={status} onUsed={load} watched={watched} onWatched={() => listWatch().then(setWatch).catch(() => undefined)} /> : null}
          {tab === "watchlist" ? <WatchTab status={status} rows={watch} setRows={setWatch} onUsed={load} /> : null}
          {tab === "swap" && user ? <SwapTab status={status} userId={user.id} onChange={load} /> : null}
        </div>
        <p className="mt-14 text-sm text-muted-foreground">Questions or need more valuations? Email <a className="text-primary hover:underline" href={"mailto:" + CONTACT_EMAIL}>{CONTACT_EMAIL}</a>.</p>
      </main>
      <Footer />
    </div>
  );
}
