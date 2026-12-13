import { useSeo } from "@/lib/seo";
import { headlinePrivateText } from "../../supabase/functions/_shared/cheapRange";
import { getRouteMeta } from "@/data/routeMeta";
import { vehicleTitle } from "../../supabase/functions/_shared/vehicle-text";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/hooks/useProfile";
import { Header, TestModeBanner } from "@/components/Layout";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Plus, Eye, Car, TrendingUp, Activity, Pencil, Crown, Trash2, Search, ArrowUpDown, Sparkles } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useConfirm } from "@/components/ConfirmDialog";
import { signPhotoUrls } from "@/lib/photos";
import { hasPhotos } from "@/lib/askingPrice";
import { BILLING_ENABLED } from "@/lib/billing";
import { motDue, buildMotIcs, downloadIcs, valueTrends } from "@/lib/retention";
import { SITE_URL } from "@/lib/site";
import { needsSaleFeedbackPrompt } from "@/lib/saleFeedback";
import { HandCoins } from "lucide-react";
import { AdvertFollowupCard } from "@/components/AdvertFollowupCard";
import { CalendarPlus, AlertTriangle, TrendingDown, Minus } from "lucide-react";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";


type SortKey = "newest" | "oldest" | "highest" | "lowest";

interface Row {
  id: string;
  make: string;
  model: string;
  year: number;
  mileage: number;
  registration?: string | null;
  mot_expiry?: string | null;
  condition_score: number | null;
  private_value: number | null;
  created_at: string;
  photo_urls: any;
  report: any;
}

const LIST_VALUATIONS_INPUT = { type: "object" as const, properties: {}, additionalProperties: false };
const SEARCH_VALUATIONS_INPUT = {
  type: "object" as const,
  properties: { query: { type: "string", description: "Text to find in the car, year or registration." } },
  required: ["query"],
  additionalProperties: false,
};
const READ_UNTRUSTED = { readOnlyHint: true, untrustedContentHint: true };

function filterValuations(rows: Row[], query: string): Row[] {
  const q = query.trim().toLowerCase();
  return rows.filter((r) => !q || `${r.year} ${r.make} ${r.model} ${r.registration || ""}`.toLowerCase().includes(q));
}

function sortValuations(rows: Row[], sort: SortKey): Row[] {
  return [...rows].sort((a, b) => {
    switch (sort) {
      case "oldest": return +new Date(a.created_at) - +new Date(b.created_at);
      case "highest": return (b.private_value || 0) - (a.private_value || 0);
      case "lowest": return (a.private_value || 0) - (b.private_value || 0);
      default: return +new Date(b.created_at) - +new Date(a.created_at);
    }
  });
}

export default function Dashboard() {
  const { user } = useAuth();
  const { isPremium } = useProfile();
  const confirm = useConfirm();
  const [rows, setRows] = useState<Row[]>([]);
  const [coverUrls, setCoverUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");

  useSeo(getRouteMeta("/dashboard"));

  useEffect(() => {
    if (!user) return;
    supabase.from("valuations")
      .select("id,make,model,year,mileage,registration,mot_expiry,condition_score,private_value,created_at,photo_urls,report")
      .order("created_at", { ascending: false })
      .then(async ({ data }) => {
        const list = (data as any[]) || [];
        setRows(list as Row[]);
        setLoading(false);
        // Sign the first photo of each row in one batch for thumbnails.
        const refs = list.map((r) => (Array.isArray(r.photo_urls) ? r.photo_urls[0] : null));
        const signed = await signPhotoUrls(refs);
        const map: Record<string, string> = {};
        list.forEach((r, i) => { if (signed[i]) map[r.id] = signed[i]; });
        setCoverUrls(map);
      });
  }, [user]);

  async function remove(id: string) {
    const ok = await confirm({
      title: "Delete this valuation?",
      description: "This cannot be undone. The report and any photos linked to it will be removed from your account.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    const { error } = await supabase.from("valuations").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setRows(rs => rs.filter(r => r.id !== id));
    toast.success("Valuation deleted");
  }

  const total = rows.length;
  const avg = rows.length
    ? Math.round(rows.reduce((s, r) => s + (r.private_value || 0), 0) / rows.length)
    : 0;
  const scored = rows.filter((r) => r.condition_score != null && hasPhotos(r.photo_urls));
  const avgCondition = scored.length
    ? (scored.reduce((s, r) => s + (r.condition_score || 0), 0) / scored.length).toFixed(1)
    : null;

  const trends = valueTrends(rows);
  // One MOT reminder per car (latest valuation of each reg), only when due within 60 days or overdue.
  const motReminders = (() => {
    const seen = new Set<string>();
    const out: { row: Row; due: NonNullable<ReturnType<typeof motDue>> }[] = [];
    for (const r of [...rows].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))) {
      const key = (r.registration || r.id).replace(/\s+/g, "").toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const due = motDue(r.mot_expiry);
      if (due && due.status !== "upcoming") out.push({ row: r, due });
    }
    return out.slice(0, 3);
  })();

  const feedbackDue = rows.filter((r) => needsSaleFeedbackPrompt(r));
  const attention = motReminders.length + (feedbackDue.length > 0 ? 1 : 0);

  const firstName = user?.email?.split("@")[0]?.replace(/[^a-zA-Z]/g, "") || "there";
  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  })();

  const visibleRows = sortValuations(filterValuations(rows, query), sort);
  function changeQuery(value: string) {
    if (typeof value !== "string") throw new Error("Search query must be text.");
    setQuery(value);
  }

  useWebMCP({
    name: "list_saved_valuations",
    description: "List the valuations currently shown on the dashboard, respecting its search and sort controls.",
    inputSchema: LIST_VALUATIONS_INPUT,
    annotations: READ_UNTRUSTED,
    execute: () => runWebMCPTool("list_saved_valuations", () => {
      if (loading) return "Loading saved valuations.";
      if (rows.length === 0) return "No saved valuations.";
      if (visibleRows.length === 0) return "No valuations match the current search.";
      const lines = visibleRows.slice(0, 50).map((r) => {
        const car = `${r.year} ${r.make} ${r.model}`;
        const price = r.report?.valuationUnavailable
          ? "Specialist valuation recommended"
          : `${headlinePrivateText(Math.round((r.private_value || 0) / 50) * 50, r.report)} private sale`;
        return `${r.id}: ${car} · ${r.mileage.toLocaleString("en-GB")} miles · ${price}`;
      });
      if (visibleRows.length > 50) lines.push(`${visibleRows.length - 50} more valuations are shown on the page.`);
      return lines.join("\n");
    }),
  });

  useWebMCP({
    name: "search_saved_valuations",
    description: "Change the dashboard search to filter saved valuations by car, year or registration.",
    inputSchema: SEARCH_VALUATIONS_INPUT,
    execute: ({ query: nextQuery }: { query: string }) => runWebMCPTool("search_saved_valuations", () => {
      changeQuery(nextQuery);
      const count = filterValuations(rows, nextQuery).length;
      return `Showing ${count} of ${rows.length} saved valuations.`;
    }),
  });

  return (
    <div className="min-h-screen flex flex-col">
      <TestModeBanner />
      <Header />
      <main id="main" className="flex-1 container max-w-5xl py-8 md:py-12">
        {/* Welcome header */}
        <div className="mb-8 animate-fade-in-up">
          <p className="text-sm text-primary font-medium mb-1.5">{greeting}</p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gradient">
            Welcome back, {firstName}.
          </h1>
          <p className="text-muted-foreground mt-2 text-sm md:text-base max-w-lg">
            Generate a new valuation, or revisit one of your saved reports.
          </p>
        </div>
        <div className="mb-6 empty:hidden"><AdvertFollowupCard /></div>

        {/* Primary CTA + premium status */}
        <section className={`grid gap-3 mb-10 ${BILLING_ENABLED ? "md:grid-cols-3" : ""}`}>
          <Link
            to="/"
            className={`${BILLING_ENABLED ? "md:col-span-2 " : ""}group relative overflow-hidden rounded-2xl border border-primary/40 bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:p-7 transition-all hover:border-primary/60`}
          >
            <div className="relative flex items-center justify-between gap-6">
              <div>
                                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">New valuation</h2>
                <p className="text-sm text-muted-foreground mt-1.5 max-w-sm">
                  About 60 seconds. Add photos for a condition-aware price. Essentials is free.
                </p>
              </div>
              <span className="hidden sm:grid h-12 w-12 rounded-2xl bg-primary text-primary-foreground place-items-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <Plus className="h-6 w-6" />
              </span>
            </div>
          </Link>

          {BILLING_ENABLED ? (
          <div className={`relative overflow-hidden rounded-2xl border p-5 ${
            isPremium ? "border-primary/40 bg-primary/5" : "border-border bg-card"
          }`}>
            <div className="flex items-center gap-2 mb-2">
              <Crown className={`h-4 w-4 ${isPremium ? "text-primary" : "text-muted-foreground"}`} />
              <span className="text-sm font-medium">{isPremium ? "Premium" : "Free plan"}</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isPremium
                ? "Edit reports, export PDFs and create adverts."
                : "Upgrade to edit reports, export PDFs and create adverts."}
            </p>
            {!isPremium && (
              <Button asChild variant="link" size="sm" className="px-0 mt-2 h-auto text-primary">
                <Link to="/profile">Upgrade →</Link>
              </Button>
            )}
          </div>
          ) : null}
        </section>

        {/* MOT revalue reminders */}
        {!loading && attention > 0 && (
          <section aria-label="Needs attention" className="grid gap-2.5 mb-8">
            <h2 className="text-sm font-semibold tracking-tight flex items-center gap-2">Needs attention <span className="text-muted-foreground font-normal">{attention}</span></h2>
            {motReminders.map(({ row, due }) => {
              const name = vehicleTitle({ year: row.year, make: row.make, model: row.model });
              const when = due.status === "overdue"
                ? `MOT expired ${format(due.date, "d MMM yyyy")}`
                : due.daysLeft === 0 ? "MOT due today" : `MOT due in ${due.daysLeft} day${due.daysLeft === 1 ? "" : "s"} (${format(due.date, "d MMM yyyy")})`;
              return (
                <div key={row.id} className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${due.status === "overdue" ? "border-destructive/40 bg-destructive/5" : "border-amber-400/40 bg-amber-400/5"}`}>
                  <AlertTriangle className={`h-5 w-5 flex-shrink-0 ${due.status === "overdue" ? "text-destructive" : "text-amber-400"}`} aria-hidden />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm">{when}</div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {name}{row.registration ? ` · ${row.registration.toUpperCase()}` : ""}. A fresh MOT changes what buyers will pay, so revalue after your test.
                    </p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    {due.status !== "overdue" && (
                      <Button variant="outline" size="sm" className="min-h-[40px]" onClick={() => {
                        downloadIcs(`mot-${(row.registration || "car").replace(/\s+/g, "")}.ics`, buildMotIcs({ vehicle: name, registration: row.registration, motDate: due.date, url: `${SITE_URL}/valuation/new` }));
                      }}>
                        <CalendarPlus className="h-4 w-4" aria-hidden /> Add to calendar
                      </Button>
                    )}
                    <Button asChild variant="hero" size="sm" className="min-h-[40px]">
                      <Link to="/">Revalue</Link>
                    </Button>
                  </div>
                </div>
              );
            })}
              {feedbackDue.length > 0 && (
                <div className="rounded-2xl border-2 border-primary/40 bg-gradient-to-br from-primary/10 to-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center items-start gap-3 shadow-[0_0_40px_-12px_hsl(var(--primary)/0.45)]">
                  <HandCoins className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden />
                  <div className="flex-1 min-w-0 text-sm">
                    <p className="font-medium">Sold your {vehicleTitle({ year: feedbackDue[0].year, make: feedbackDue[0].make, model: feedbackDue[0].model })}?</p>
                    <p className="text-muted-foreground mt-0.5">If you've sold {feedbackDue.length > 1 ? "any of these cars" : "it"}, telling us the price takes a few seconds and helps us make our valuations more accurate. Totally optional. <Link to="/accuracy" className="text-primary underline underline-offset-2">See our accuracy results</Link>.</p>
                  </div>
                  <Button asChild size="sm" variant="hero" className="shrink-0 min-h-[44px] w-full sm:w-auto">
                    <Link to={`/valuation/${feedbackDue[0].id}#sale-feedback`}>Sold it? Tell us what you got</Link>
                  </Button>
                </div>
              )}
          </section>
        )}

        {/* List header with search + sort */}
        <div className="flex items-end justify-between mb-4 gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">My valuations</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {total} {total === 1 ? "report" : "reports"}{total > 0 ? ` · average £${avg.toLocaleString("en-GB")}` : ""}{avgCondition ? ` · condition ${avgCondition}/10 avg` : ""}
            </p>
          </div>
        </div>

        {!loading && rows.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                value={query}
                onChange={(e) => changeQuery(e.target.value)}
                placeholder="Search your saved valuations..."
                className="pl-10 h-11 bg-card/60 border-border/70 rounded-xl"
              />
            </div>
            <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
              <SelectTrigger className="h-11 w-full sm:w-[180px] bg-card/60 border-border/70 rounded-xl">
                <div className="flex items-center gap-2">
                  <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
                <SelectItem value="highest">Highest value</SelectItem>
                <SelectItem value="lowest">Lowest value</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {(() => {
          if (loading) {
            return (
              <div className="grid gap-3">
                {[0, 1, 2].map(i => <div key={i} className="h-[120px] rounded-2xl shimmer" />)}
              </div>
            );
          }
          if (rows.length === 0) {
            return (
              <div className="premium-card relative overflow-hidden p-10 sm:p-14 text-center">
                <div className="relative">
                  <div className="mx-auto h-16 w-16 rounded-2xl bg-primary/10 grid place-items-center mb-6 ring-1 ring-primary/20">
                    <Sparkles className="h-7 w-7 text-primary" />
                  </div>
                  <h3 className="text-xl sm:text-2xl font-semibold tracking-tight">No valuations yet</h3>
                  <p className="text-muted-foreground mt-2 text-sm max-w-sm mx-auto">
                    Use New valuation above to get your first photo aware valuation in under a minute.
                  </p>
                </div>
              </div>
            );
          }

          const list = visibleRows;

          if (list.length === 0) {
            return (
              <div className="premium-card p-10 text-center">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-muted grid place-items-center mb-4">
                  <Search className="h-5 w-5 text-muted-foreground" />
                </div>
                <h3 className="font-semibold">No matches</h3>
                <p className="text-muted-foreground mt-1 text-sm">Try a different search term.</p>
              </div>
            );
          }

          return (
            <div className="grid gap-3">
              {list.map((r) => {
                const cover = coverUrls[r.id] || null;
                const variant = (r as any).report?.variant || (r as any).variant;
                const valuationUnavailable = !!r.report?.valuationUnavailable;
                return (
                  <div
                    key={r.id}
                    className="group relative premium-card hover:border-primary/40 hover:-translate-y-0.5 transition-all duration-300 overflow-hidden"
                  >
                    <Link to={`/valuation/${r.id}`} className="flex items-stretch gap-4 p-3 sm:p-4 pr-12 sm:pr-24">
                      {/* Thumbnail */}
                      <div className="relative h-16 w-16 sm:h-24 sm:w-32 rounded-xl bg-muted overflow-hidden flex-shrink-0 ring-1 ring-border/60 shadow-soft">
                        {cover ? (
                          <img
                            src={cover}
                            alt={`${r.year} ${r.make} ${r.model}`}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                          />
                        ) : (
                          <div className="w-full h-full grid place-items-center text-muted-foreground bg-gradient-to-br from-muted to-background">
                            <Car className="h-6 w-6" />
                          </div>
                        )}
                      </div>

                      {/* Body */}
                      <div className="flex-1 min-w-0 flex flex-col justify-center min-h-[80px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-[15px] sm:text-base truncate leading-tight tracking-tight">
                            {vehicleTitle({ year: r.year, make: r.make, model: r.model, engineCapacity: (r.report as any)?.vehicle?.engineCapacity, fuelType: (r.report as any)?.vehicle?.fuelType })}
                            {variant && <span className="text-muted-foreground font-medium"> · {variant}</span>}
                          </h3>
                          {r.report?.edited && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 text-primary px-2 py-0.5 text-xs font-semibold">
                              <Pencil className="h-2.5 w-2.5" /> Edited
                            </span>
                          )}
                        </div>
                        <p className="sm:hidden mt-1 text-xl font-bold tabular-nums text-primary">
                          {valuationUnavailable ? <span className="text-sm font-semibold text-amber-300">Specialist valuation recommended</span> : <>{headlinePrivateText(Math.round((r.private_value || 0) / 50) * 50, r.report)} <span className="text-xs font-medium text-muted-foreground">private sale</span></>}
                        </p>
                        <div className="flex items-center gap-x-2.5 gap-y-1 mt-1.5 text-xs text-muted-foreground flex-wrap">
                          <span className="tabular-nums">{r.mileage.toLocaleString()} mi</span>
                          {r.registration && (
                            <>
                              <span className="opacity-30">•</span>
                              <span className="font-mono uppercase text-foreground/70">{r.registration}</span>
                            </>
                          )}
                          <span className="opacity-30">•</span>
                          <span>{format(new Date(r.created_at), "d MMM yyyy")}</span>
                          {r.condition_score != null && hasPhotos(r.photo_urls) && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-semibold tabular-nums ml-0.5">
                              <Activity className="h-2.5 w-2.5" />
                              {Number(r.condition_score).toFixed(1)}/10
                            </span>
                          )}
                          {trends[r.id] && (() => {
                            const t = trends[r.id];
                            const up = t.change > 0, flat = t.change === 0;
                            const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
                            return (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${flat ? "bg-muted text-muted-foreground" : up ? "bg-emerald-500/10 text-emerald-400" : "bg-amber-500/10 text-amber-400"}`}
                                title={`Previous valuation £${t.previousValue.toLocaleString()} on ${format(new Date(t.previousDate), "d MMM yyyy")}`}
                              >
                                <Icon className="h-2.5 w-2.5" aria-hidden />
                                {flat ? "No change" : `${up ? "+" : "−"}£${Math.abs(t.change).toLocaleString()} (${up ? "+" : "−"}${Math.abs(t.pct)}%)`}
                                <span className="sr-only"> since valuation on {format(new Date(t.previousDate), "d MMM yyyy")}</span>
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Price */}
                      <div className="hidden sm:flex text-right flex-col justify-center flex-shrink-0">
                        <div className="text-xs text-muted-foreground font-medium">
                          {valuationUnavailable ? "Status" : "Private sale"}
                        </div>
                        {valuationUnavailable ? (
                          <div className="font-semibold text-amber-300 text-sm sm:text-base leading-tight mt-0.5 max-w-[160px]">
                            Specialist valuation recommended
                          </div>
                        ) : (
                          <div className="font-bold text-gradient-primary text-lg sm:text-2xl tabular-nums leading-tight mt-0.5">
                            {headlinePrivateText(Math.round((r.private_value || 0) / 50) * 50, r.report)}
                          </div>
                        )}
                      </div>
                    </Link>

                    {/* Actions */}
                    <div className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1">
                      <Button asChild variant="ghost" size="icon" className="h-8 w-8 rounded-lg" title={isPremium || !BILLING_ENABLED ? "Edit" : "Premium feature"} aria-label="Edit valuation">
                        <Link to={`/valuation/${r.id}/edit`} onClick={(e) => e.stopPropagation()}>
                          {isPremium || !BILLING_ENABLED ? <Pencil className="h-3.5 w-3.5" aria-hidden /> : <Crown className="h-3.5 w-3.5 text-primary" aria-hidden />}
                        </Link>
                      </Button>
                      <Button asChild variant="ghost" size="icon" className="h-8 w-8 rounded-lg hidden sm:inline-flex" title="View report">
                        <Link to={`/valuation/${r.id}`} onClick={(e) => e.stopPropagation()}><Eye className="h-3.5 w-3.5" /></Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                        title="Delete"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); remove(r.id); }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive/80" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </main>
      <Footer />
    </div>
  );
}
