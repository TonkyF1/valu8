import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { setJsonLd } from "./newPageMeta";
import { Header, TestModeBanner } from "@/components/Layout";
import { Footer } from "@/components/Footer";
import { AccuracyDisclaimer } from "@/components/AccuracyDisclaimer";
import { useAuth } from "@/contexts/AuthContext";
import { useSeo } from "@/lib/seo";
import { TeslaFlow, type IdleApi } from "@/components/tesla/TeslaFlow";
import { getRouteMeta } from "@/data/routeMeta";
import { useReveal } from "@/components/home/HomeHook";
import { HOME_FAQS } from "@/components/home/directions/shared";
import { homeDirection, type HomeDirection } from "@/data/homeDirection";
import { R1Below, R1Hero } from "@/components/home/r/R1";
import { R2Below, R2Hero } from "@/components/home/r/R2";
import { R3Below, R3Hero } from "@/components/home/r/R3";

const DIRS: Record<HomeDirection, { hero: (api: IdleApi) => JSX.Element; Below: () => JSX.Element }> = {
  r1: { hero: R1Hero, Below: R1Below },
  r2: { hero: R2Hero, Below: R2Below },
  r3: { hero: R3Hero, Below: R3Below },
};

export default function Landing() {
  const [dir] = useState(homeDirection);
  const D = DIRS[dir];
  const { user, loading } = useAuth();
  // Once a car is on screen (details form or result) the homepage marketing steps aside: the flow carries one clean upsell.
  const [inFlow, setInFlow] = useState(false);
  useSeo(getRouteMeta("/"));
  useReveal(!inFlow);
  // Brand identity for Google (the build-time home HTML only carries the FAQ data). Same ids on every visit, so no duplicates.
  useEffect(() => {
    const offs = [
      setJsonLd("homepage-website-jsonld", { "@context": "https://schema.org", "@type": "WebSite", name: "Valu8", url: "https://valu8.uk/" }),
      setJsonLd("homepage-org-jsonld", { "@context": "https://schema.org", "@type": "Organization", name: "Valu8", url: "https://valu8.uk/" }),
    ];
    return () => offs.forEach((o) => o());
  }, []);
  useEffect(() => setJsonLd("homepage-faq-jsonld", {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: HOME_FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  }), []);

  // Returning from sign-in with an unfinished valuation: carry on where they left off.
  let pending = false;
  try { pending = !!sessionStorage.getItem("valu8_pending_intent"); } catch { /* ignore */ }
  if (!loading && user && pending) return <Navigate to="/valuation/new" replace />;

  return (
    <div className={"min-h-screen flex flex-col home-dark home-" + dir}>
      <TestModeBanner />
      <Header />
      <main id="main" className="flex-1">
        <TeslaFlow onFlowChange={setInFlow} renderIdle={D.hero} idleClass={"home-" + dir} />
        {!inFlow ? <D.Below /> : (
          <section className="container max-w-3xl pb-28 sm:pb-8">
            <AccuracyDisclaimer />
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
