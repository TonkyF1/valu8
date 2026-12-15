import { useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Header, TestModeBanner } from "@/components/Layout";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useSeo } from "@/lib/seo";
import { getRouteMeta } from "@/data/routeMeta";
import { AFTER_PAY, DIGITAL_CONSENT, MONEY_BACK, PREMIUM_INCLUDES, PREMIUM_INCLUDES_BUYING, PREMIUM_NAME, REFUND_HOW, REFUND_TIMING } from "@/components/tesla/premium";

const FREE = [
  "Instant valuation from your reg and mileage",
  "Estimated private-sale value",
  "DVSA MOT history and mileage check",
  "GOV.UK recall-check link, tax and ULEZ estimates",
  "\"Is this advert fair?\" checks when buying",
];

const FAQ = [
  { q: "Is the valuation free?", a: "Yes. Essentials, the instant valuation from your reg and mileage with MOT history and more, is free." },
  { q: `What does the ${PREMIUM_NAME} cost?`, a: "£2.99 one-off for that car. No subscription. Pay by card, Apple Pay or Google Pay." },
  { q: "What do I get straight after paying?", a: `${AFTER_PAY} It covers the one car you valued, in a buying or a selling view, and you can download it as a PDF.` },
  { q: "Are the comparable adverts sold prices?", a: "No. They are asking prices from UK adverts, and the report says so. Where we have no close adverts for a car, the report tells you instead of filling the gap." },
  { q: "Can I get a refund?", a: `Yes. ${REFUND_HOW} ${REFUND_TIMING}` },
  { q: "How accurate is it?", a: "It's an estimate. We publish how we measure accuracy on the Accuracy page." },
];

export default function Pricing() {
  const [params] = useSearchParams();
  useSeo(getRouteMeta("/pricing"));
  useEffect(() => { if (params.get("billing") === "cancelled") toast("Checkout cancelled"); }, [params]);

  return (
    <div className="min-h-screen flex flex-col">
      <TestModeBanner />
      <Header />
      <main id="main" className="flex-1 container max-w-4xl py-12 md:py-16">
        <div className="text-center max-w-xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Pricing</p>
          <h1 className="mt-2 text-3xl md:text-4xl font-semibold tracking-tight">A price you can defend, without paying a dealer's margin</h1>
          <p className="mt-3 text-muted-foreground">Essentials is free. Unlock the {PREMIUM_NAME} for a one-off £2.99 when you are ready to buy or sell.</p>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-border/60 bg-card/50 p-6 flex flex-col">
            <h2 className="text-lg font-semibold">Essentials</h2>
            <p className="mt-1 text-sm text-muted-foreground">The facts about any car, in a minute.</p>
            <p className="mt-4 text-3xl font-bold">Free</p>
            <ul className="mt-5 space-y-2.5 flex-1">
              {FREE.map((i) => (
                <li key={i} className="flex gap-2.5 text-sm"><Check className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" aria-hidden />{i}</li>
              ))}
            </ul>
            <Button asChild variant="outline" size="lg" className="mt-6 w-full"><Link to="/">Value a car</Link></Button>
          </section>

          <section className="relative rounded-2xl border border-primary/40 bg-card/70 p-6 flex flex-col shadow-[0_0_60px_-30px_hsl(var(--primary)/0.6)]">
            <span className="absolute -top-3 left-6 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">One-off · £2.99</span>
            <h2 className="text-lg font-semibold">{PREMIUM_NAME}</h2>
            <p className="mt-1 text-sm text-muted-foreground">Everything in Essentials for one car, plus the plan to buy or sell it. You choose the view and can switch at any time.</p>
            <p className="mt-4 text-3xl font-bold">£2.99 <span className="text-base font-normal text-muted-foreground">one-off</span></p>
            <div className="mt-5 grid gap-5 flex-1">
              {([["If you're selling", PREMIUM_INCLUDES], ["If you're buying", PREMIUM_INCLUDES_BUYING]] as const).map(([h, list]) => (
                <div key={h}>
                  <h3 className="text-sm font-semibold">{h}</h3>
                  <ul className="mt-2 space-y-2">
                    {list.map((i) => (
                      <li key={i} className="flex gap-2.5 text-sm"><Check className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden />{i}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="text-sm text-muted-foreground">Both views also show part-exchange and dealer figures. The PDF is a download of your report.</p>
            </div>
            <Button asChild variant="hero" size="lg" className="mt-6 w-full"><Link to="/">Get my Premium Report · £2.99</Link></Button>
          </section>
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">Pay by card, Apple Pay or Google Pay. One-off, no subscription. {MONEY_BACK}</p>
        <p className="mt-2 text-center text-xs text-muted-foreground max-w-2xl mx-auto">{DIGITAL_CONSENT} <Link to="/terms#refunds" className="text-primary hover:underline">Refunds and cancellation</Link> · <Link to="/example-report" className="text-primary hover:underline">See an example report</Link></p>

        <section className="mt-14 max-w-2xl mx-auto">
          <h2 className="text-lg font-semibold text-center">Questions</h2>
          <dl className="mt-6 divide-y divide-border/60 border-y border-border/60">
            {FAQ.map((f) => (
              <div key={f.q} className="py-4">
                <dt className="font-medium">{f.q}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{f.a}{f.q.startsWith("How") && <> <Link to="/accuracy" className="text-primary hover:underline">See accuracy</Link>.</>}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <Footer />
    </div>
  );
}
