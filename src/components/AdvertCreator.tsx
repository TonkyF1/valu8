import { useState } from "react";
import { Sparkles, Copy, Download, RefreshCw, Bookmark, X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { posthog } from "@/lib/posthog";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MARKETPLACES, formatForMarketplace, type Marketplace } from "@/lib/marketplace";

type Length = "short" | "medium" | "full";
type Adverts = Record<Length, string>;

interface Props {
  valuationId: string;
  vehicle: { make: string; model: string; year: number; mileage: number; registration?: string | null; mot_expiry?: string | null };
  report: {
    recommendations: { listingPrice: number; highlights: string[] };
    conditionScore: number; conditionLabel: string; honestAnalysis: string; strengths: string[];
  };
  initialAdvert?: { adverts: Adverts; location?: string } | null;
  /** Paid guest: generate from the stored valuation with this token; the server saves the advert. */
  guestToken?: string | null;
  /**
   * Someone holding the link to a paid report (the payer on another device, or a shared link). They get the advert
   * kept with the report, or have the first one written from the stored valuation. They can't rewrite or save it.
   */
  linkView?: boolean;
  /** Called whenever the advert kept with the report changes, so the page (and its PDF) has the latest text. */
  onAdvert?: (a: { adverts: Adverts; location: string; savedAt: string }) => void;
}

const LENGTHS: { key: Length; label: string; sub: string }[] = [
  { key: "short", label: "Short", sub: "Marketplace / classifieds" },
  { key: "medium", label: "Medium", sub: "Balanced detail" },
  { key: "full", label: "Full", sub: "Detailed listing sites" },
];

export function AdvertCreator({ valuationId, vehicle, report, initialAdvert, guestToken, linkView, onAdvert }: Props) {
  const isGuest = !!guestToken && !linkView;
  /** The server keeps the advert on the valuation (no account here to save it from the browser). */
  const serverKeeps = isGuest || !!linkView;
  const { user } = useAuth();
  const [open, setOpen] = useState(!!initialAdvert);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [adverts, setAdverts] = useState<Adverts | null>(initialAdvert?.adverts ?? null);
  const [active, setActive] = useState<Length>("medium");
  const [location, setLocation] = useState(initialAdvert?.location ?? "");
  const [edited, setEdited] = useState<Partial<Adverts>>({});

  const text = (edited[active] ?? adverts?.[active] ?? "");

  const generate = async () => {
    setLoading(true);
    posthog.capture?.("Create Selling Advert Clicked", {
      valuation_id: valuationId,
      make: vehicle.make,
      model: vehicle.model,
      year: vehicle.year,
      has_location: !!location.trim(),
    });
    try {

      const { data, error } = await supabase.functions.invoke("generate-advert", {
        body: linkView ? { valuationId, linkView: true }
          : isGuest ? { valuationId, guestToken, location: location.trim() || undefined } : {
          valuationId,
          make: vehicle.make,
          model: vehicle.model,
          year: vehicle.year,
          mileage: vehicle.mileage,
          registration: vehicle.registration ?? undefined,
          motExpiry: vehicle.mot_expiry ?? undefined,
          location: location.trim() || undefined,
          price: report.recommendations.listingPrice,
          conditionScore: report.conditionScore,
          conditionLabel: report.conditionLabel,
          honestAnalysis: report.honestAnalysis,
          strengths: report.strengths,
          highlights: report.recommendations.highlights,
          userId: user?.id,
        },
      });

      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      const next = (data as any).advert as Adverts;
      setAdverts(next);
      setEdited({});
      setOpen(true);
      if (typeof (data as any).location === "string" && (data as any).location) setLocation((data as any).location);
      if (serverKeeps) {
        onAdvert?.({ adverts: next, location: (data as any).location ?? location, savedAt: new Date().toISOString() });
        toast.success((data as any).saved && linkView ? "Advert ready" : "Advert generated");
      } else {
        // Signed-in owner: keep it with the valuation straight away, so the PDF and any shared link have it too.
        const kept = await persist(next);
        toast.success(kept ? "Advert generated and saved" : "Advert generated", kept ? undefined : { description: "It couldn't be saved to the valuation. Press Save advert to try again." });
      }
    } catch (e: any) {
      toast.error(e?.message || "Failed to generate advert");
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  const copyFor = async (m: Marketplace) => {
    const meta = MARKETPLACES.find((x) => x.key === m)!;
    const body = (edited[meta.length] ?? adverts?.[meta.length] ?? text) as string;
    const out = formatForMarketplace(m, body, {
      make: vehicle.make, model: vehicle.model, year: vehicle.year, mileage: vehicle.mileage,
      price: report.recommendations.listingPrice, location: location || undefined,
    });
    await navigator.clipboard.writeText(out);
    toast.success(`Copied for ${meta.label}`);
  };

  const download = () => {
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${vehicle.year}-${vehicle.make}-${vehicle.model}-advert-${active}.txt`.replace(/\s+/g, "-").toLowerCase();
    a.click();
    URL.revokeObjectURL(url);
  };

  /** Signed-in owner only: write the advert onto their valuation (RLS allows the owner). */
  const persist = async (texts: Adverts): Promise<boolean> => {
    try {
      const { data: row, error: readErr } = await supabase.from("valuations").select("report").eq("id", valuationId).maybeSingle();
      if (readErr || !row) return false;
      const kept = { adverts: texts, location, savedAt: new Date().toISOString() };
      const { error } = await supabase.from("valuations").update({ report: { ...((row.report as any) || {}), advert: kept } }).eq("id", valuationId);
      if (error) return false;
      onAdvert?.(kept);
      return true;
    } catch { return false; }
  };

  const save = async () => {
    if (!adverts) return;
    setSaving(true);
    const merged: Adverts = { ...adverts, ...edited };
    const ok = await persist(merged);
    setSaving(false);
    if (!ok) toast.error("Could not save advert");
    else { setAdverts(merged); setEdited({}); toast.success("Advert saved to valuation"); }
  };

  if (!open && !adverts) {
    return (
      <section className="premium-card p-6 mb-4 animate-fade-in-up text-center">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-primary/15 text-primary grid place-items-center mb-3">
          <Sparkles className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-semibold mb-1.5">{linkView ? "Advert text" : "Ready to sell?"}</h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
          {linkView
            ? "This report comes with ready-to-post advert text, written from the car's details in this valuation. It hasn't been written yet."
            : "Generate a polished, ready-to-post advert for AutoTrader, Facebook Marketplace and other UK advert sites using your valuation data."}
        </p>
        {/* Only the owner adds a location: a link viewer can't put words into the advert kept with the report. */}
        {!linkView && <div className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto mb-3">
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Your location (optional, e.g. Manchester)"
            aria-label="Your location (optional)"
            className="flex-1 h-11 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>}
        <Button variant="hero" size="lg" onClick={generate} disabled={loading} className="w-full sm:w-auto">
          {loading ? <><RefreshCw className="h-4 w-4 animate-spin" /> Generating...</> : <>{linkView ? "Write the advert" : "Write my advert"}</>}
        </Button>
      </section>
    );
  }

  return (
    <section className="premium-card p-5 sm:p-6 mb-4 animate-fade-in-up">
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="h-7 w-7 rounded-lg bg-primary/15 text-primary grid place-items-center"><Sparkles className="h-3.5 w-3.5" /></span>
          <h2 className="text-base font-semibold">Selling Advert</h2>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)} aria-label="Close advert"><X className="h-4 w-4" /></Button>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4">
        {LENGTHS.map(l => (
          <button
            key={l.key}
            type="button"
            onClick={() => setActive(l.key)}
            aria-pressed={active === l.key}
            className={cn(
              "rounded-lg border px-2 py-2.5 text-left transition-all",
              active === l.key
                ? "border-primary/60 bg-primary/10"
                : "border-border bg-muted/20 hover:border-border/80"
            )}
          >
            <div className="text-sm font-semibold flex items-center gap-1.5">
              {l.label}
              {edited[l.key] !== undefined && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
            </div>
            <div className="text-[10px] text-muted-foreground">{l.sub}</div>
          </button>
        ))}
      </div>

      <Textarea
        value={text}
        onChange={(e) => setEdited(prev => ({ ...prev, [active]: e.target.value }))}
        rows={active === "full" ? 16 : active === "medium" ? 10 : 6}
        className="font-mono text-sm leading-relaxed bg-muted/20"
        aria-label="Advert text"
      />

      <div className="flex flex-wrap gap-2 mt-3">
        <Button variant="premium" size="sm" onClick={copy}><Copy className="h-4 w-4" />Copy</Button>
        <Button variant="ghost" size="sm" onClick={download}><Download className="h-4 w-4" />Download .txt</Button>
        {!linkView && (
          <Button variant="ghost" size="sm" onClick={generate} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />Regenerate
          </Button>
        )}
        <div className="flex-1" />
        {serverKeeps ? (
          <span className="self-center text-xs text-muted-foreground">Kept with this report. Copy it to keep your edits.</span>
        ) : (
          <Button variant="hero" size="sm" onClick={save} disabled={saving || !adverts}>
            {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Bookmark className="h-4 w-4" />}
            Save advert
          </Button>
        )}
      </div>
      <div className="mt-4 pt-3 border-t border-border/50">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Copy formatted for</div>
        <div className="flex flex-wrap gap-2">
          {MARKETPLACES.map((m) => (
            <span key={m.key} className="inline-flex items-center">
              <Button variant="outline" size="sm" onClick={() => copyFor(m.key)} disabled={!adverts}>
                <Copy className="h-3.5 w-3.5" />{m.label}
              </Button>
              <a href={m.url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-primary px-2 hover:underline" aria-label={`Open ${m.label} in a new tab`}>Open ↗</a>
            </span>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground mt-3 flex items-center gap-1.5">
        <Check className="h-3 w-3 text-primary" />
        {serverKeeps ? "Edit freely. Your changes are kept while you switch tabs, so copy or download the version you want." : "Edit freely. Your changes are kept when you switch tabs and saved with the valuation when you press Save."}
      </p>
    </section>
  );
}
