import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, FileDown, ListChecks, ShieldCheck, Star, TableProperties } from "lucide-react";
import { toast } from "sonner";
import { Header, TestModeBanner } from "@/components/Layout";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useSeo } from "@/lib/seo";
import { CONTACT_EMAIL } from "@/lib/site";
import { tradeCheckout, tradeConfig, TradeError, type TradeConfig } from "@/lib/trade/api";
import { DAY_PASS_VALUATIONS, DEALS_PER_CREDIT, MAX_BATCH, MAX_SWAP_CREDITS, MONTHLY_FAIR_USE, PROOF_RETENTION_DAYS } from "../../supabase/functions/_shared/tradePlan";

// Route metadata for /trade belongs in routeMeta.ts (Valu8 Marketing). Until it's added there, this page sets its
// own title and stays out of search (noindex), so nothing changes in the sitemap.
const SEO = { title: "Valu8 Trade: bulk car valuations for UK traders | Valu8", description: "Value up to 50 cars at once with private, dealer and trade figures from live UK adverts. £29 a month or a £6.99 day pass.", path: "/trade", noindex: true };

const FEATURES = [
  { icon: TableProperties, title: "Fifty regs, one table", text: "Paste up to " + MAX_BATCH + " registrations or upload a CSV. Get private, dealer and trade figures side by side, then export to CSV." },
  { icon: ListChecks, title: "Trade and part-ex up front", text: "The figure you'd pay sits next to what it should retail for, so you can see the margin before you bid." },
  { icon: Star, title: "Watchlist", text: "Save the cars you keep checking. Each look shows how the price has moved since the last one." },
  { icon: FileDown, title: "Buyer PDF", text: "A clean one-page valuation to show a retail buyer. Market figures only, never your trade price." },
];

const MONTHLY = [
  "Multi-reg valuations and CSV export",
  "Private, dealer and trade figures for every car",
  "Watchlist with price changes",
  "One-page buyer PDFs",
  "Premium Report included on cars you value from your account",
  "About " + MONTHLY_FAIR_USE.toLocaleString("en-GB") + " valuations a month",
  "Cancel any time",
];
const DAYPASS = [
  "24 hours of full Trade access",
  "Up to " + DAY_PASS_VALUATIONS + " valuations",
  "All figures, CSV export and buyer PDFs",
  "Premium Reports included while your pass lasts",
  "One payment, no subscription",
];

const FAQ = [
  { q: "Where do the figures come from?", a: "From UK car adverts we collect every day, matched to each car's make, model, age and mileage. They're asking prices, not sold prices, and every figure is an estimate." },
  { q: "What's the difference between trade and part-ex?", a: "They're the same figure: roughly what a dealer or trade buyer would pay. Private sale and dealer retail sit above it." },
  { q: "What if a car can't be priced?", a: "Rare or unusual cars sometimes need a full valuation. The table says so, and it doesn't count towards your allowance." },
  { q: "Can I cancel?", a: "Yes, any time from your Trade page. You keep access until the end of the month you've paid for." },
  { q: "Is the day pass a subscription?", a: "No. It's a single payment for 24 hours. If you find yourself buying several a month, the monthly plan works out cheaper." },
];

function Price({ amount, unit }: { amount: string; unit: string }) {
  return <p className="mt-5 flex items-baseline gap-2"><span className="text-5xl md:text-6xl font-semibold tracking-tight">{amount}</span><span className="text-muted-foreground">{unit}</span></p>;
}

export default function Trade() {
  useSeo(SEO);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [config, setConfig] = useState<TradeConfig | null>(null);
  const [busy, setBusy] = useState<"monthly" | "day_pass" | null>(null);

  useEffect(() => { tradeConfig().then(setConfig).catch(() => setConfig({ checkout: { monthly: false, dayPass: false } })); }, []);
  useEffect(() => { if (params.get("billing") === "cancelled") toast("Checkout cancelled. Nothing was charged."); }, [params]);

  const earlyAccess = "mailto:" + CONTACT_EMAIL + "?subject=" + encodeURIComponent("Valu8 Trade early access");
  const open = (plan: "monthly" | "day_pass") => (plan === "monthly" ? config?.checkout.monthly : config?.checkout.dayPass) ?? false;

  async function buy(plan: "monthly" | "day_pass") {
    if (!user) { navigate("/auth?next=" + encodeURIComponent("/trade")); return; }
    setBusy(plan);
    try {
      const r = await tradeCheckout(plan);
      if (r.already) { navigate("/trade/app"); return; }
      if (r.url) window.location.assign(r.url);
    } catch (e) {
      toast.error(e instanceof TradeError && e.code === "billing_inactive" ? "Trade checkout opens soon. Email " + CONTACT_EMAIL + " for early access." : (e as Error).message);
    } finally { setBusy(null); }
  }

  const cta = (plan: "monthly" | "day_pass", label: string, variant: "hero" | "outline") => open(plan)
    ? <Button variant={variant} size="lg" className="w-full" disabled={busy !== null} onClick={() => buy(plan)} data-testid={"trade-buy-" + plan}>{busy === plan ? "Opening checkout…" : label}</Button>
    : <Button asChild variant={variant} size="lg" className="w-full" data-testid={"trade-early-" + plan}><a href={earlyAccess}>Ask for early access</a></Button>;

  return (
    <div className="min-h-screen flex flex-col">
      <TestModeBanner />
      <Header />
      <main id="main" className="flex-1">
        <section className="container max-w-5xl pt-16 pb-14 md:pt-28 md:pb-24">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">Valu8 Trade</p>
          <h1 className="mt-5 text-5xl md:text-7xl font-semibold tracking-tight leading-[1.02] max-w-4xl">Fifty cars.<br />One table.</h1>
          <p className="mt-6 text-lg md:text-xl text-foreground/80 max-w-2xl leading-relaxed">Private, dealer and trade figures for a whole list of regs, from live UK adverts. Built for people who buy and sell cars every week.</p>
          <div className="mt-10 flex flex-col sm:flex-row gap-3 max-w-md">
            {cta("monthly", "Start your free month", "hero")}
            {open("day_pass") ? <Button variant="outline" size="lg" className="w-full" disabled={busy !== null} onClick={() => buy("day_pass")}>Day pass · £6.99</Button> : null}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">First month free, then £29 a month. Cancel any time.{user ? <> Already a member? <Link to="/trade/app" className="text-primary hover:underline">Open Trade</Link></> : null}</p>
        </section>

        <section className="border-t border-border/60">
          <div className="container max-w-5xl py-14 md:py-20 grid gap-10 md:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-4">
                <f.icon className="h-6 w-6 text-primary shrink-0 mt-1" aria-hidden />
                <div><h2 className="text-xl font-semibold tracking-tight">{f.title}</h2><p className="mt-2 text-muted-foreground leading-relaxed">{f.text}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-border/60" id="pricing">
          <div className="container max-w-5xl py-14 md:py-20">
            <h2 className="text-3xl md:text-5xl font-semibold tracking-tight">Pricing</h2>
            <p className="mt-3 text-muted-foreground max-w-xl">Our figures come from live adverts, not a trade guide, so we can charge a fraction of what the big valuation tools do.</p>
            <div className="mt-10 grid gap-4 md:grid-cols-2">
              <section className="relative rounded-2xl border border-primary/40 bg-card/70 p-7 flex flex-col shadow-[0_0_60px_-30px_hsl(var(--primary)/0.6)]" aria-label="Monthly plan">
                <span className="absolute -top-3 left-7 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">Founding price</span>
                <h3 className="text-lg font-semibold">Monthly</h3>
                <Price amount="£29" unit="a month" />
                <p className="mt-1 text-sm text-primary">First month free</p>
                <ul className="mt-6 space-y-2.5 flex-1">{MONTHLY.map((i) => <li key={i} className="flex gap-2.5 text-sm"><Check className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden />{i}</li>)}</ul>
                <div className="mt-7">{cta("monthly", "Start your free month", "hero")}</div>
              </section>
              <section className="rounded-2xl border border-border/60 bg-card/50 p-7 flex flex-col" aria-label="Day pass">
                <h3 className="text-lg font-semibold">Day pass</h3>
                <Price amount="£6.99" unit="for 24 hours" />
                <p className="mt-1 text-sm text-muted-foreground">Good for auction days</p>
                <ul className="mt-6 space-y-2.5 flex-1">{DAYPASS.map((i) => <li key={i} className="flex gap-2.5 text-sm"><Check className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" aria-hidden />{i}</li>)}</ul>
                <div className="mt-7">{cta("day_pass", "Buy a day pass · £6.99", "outline")}</div>
              </section>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">Pay by card, Apple Pay or Google Pay. Fair use keeps the service fast for everyone: if you need more than {MONTHLY_FAIR_USE.toLocaleString("en-GB")} valuations a month, email {CONTACT_EMAIL}.</p>
          </div>
        </section>

        <section className="border-t border-border/60">
          <div className="container max-w-5xl py-14 md:py-20 grid gap-10 md:grid-cols-[1.1fr_1fr]">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">Data swap</p>
              <h2 className="mt-4 text-3xl md:text-5xl font-semibold tracking-tight">Share real deals. Get Trade free.</h2>
              <p className="mt-5 text-lg text-foreground/80 leading-relaxed">Send us what you actually paid and sold for, with proof. Each calendar month with at least {DEALS_PER_CREDIT} checked deals earns a free month of Trade, up to {MAX_SWAP_CREDITS} months.</p>
              <p className="mt-4 text-muted-foreground leading-relaxed">Real buy and sell prices are the best way to check our figures, so every deal makes Valu8 more accurate for you.</p>
            </div>
            <ul className="space-y-4 self-center">
              {[
                "Upload a simple spreadsheet plus invoices, receipts or a screenshot of the sold advert.",
                "Black out names and addresses first. We only need the reg, prices, dates and mileage.",
                "Proof is kept in private storage and deleted " + PROOF_RETENTION_DAYS + " days after we've checked it.",
                "We never show any car's price or your identity publicly.",
              ].map((t) => <li key={t} className="flex gap-3"><ShieldCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden /><span className="text-foreground/85">{t}</span></li>)}
            </ul>
          </div>
        </section>

        <section className="border-t border-border/60">
          <div className="container max-w-3xl py-14 md:py-20">
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">Questions</h2>
            <dl className="mt-8 divide-y divide-border/60">
              {FAQ.map((f) => <div key={f.q} className="py-5"><dt className="font-semibold">{f.q}</dt><dd className="mt-2 text-muted-foreground leading-relaxed">{f.a}</dd></div>)}
            </dl>
            <p className="mt-10 text-muted-foreground">Anything else? Email <a className="text-primary hover:underline" href={"mailto:" + CONTACT_EMAIL}>{CONTACT_EMAIL}</a>.</p>
            <div className="mt-8"><Button asChild variant="ghost" className="px-0 text-primary hover:bg-transparent"><Link to={user ? "/trade/app" : "/auth?next=%2Ftrade%2Fapp"}>Open Valu8 Trade <ArrowRight className="ml-1 h-4 w-4" /></Link></Button></div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
