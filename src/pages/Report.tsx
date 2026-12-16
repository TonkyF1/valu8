import { PremiumView } from "@/components/report/PremiumView";
import { initialReportIntent, saveIntentFor, type Intent } from "@/lib/intent";
import { premiumEnforced, showPremiumReport } from "@/lib/entitlements";
import { REPORT_CTA, ReportCheckout, fetchReportEntitlement, reportOfferLine } from "@/components/ReportCheckout";
import { sumPhotoImpacts } from "../../supabase/functions/_shared/pricing";
import { hasPhotos, normaliseReportPricing, alignRangeMentions, displayPrivateRange } from "@/lib/askingPrice";
import { reportPriceRange, headlinePrivateText, rangeReasonCopy } from "../../supabase/functions/_shared/cheapRange";
import { fixableUpside as computeFixableUpside } from "../../supabase/functions/_shared/photo-insights";
import { marketConfidenceTier } from "../../supabase/functions/_shared/pricing";
import { shareLink } from "@/lib/retention";
import { useSeo } from "@/lib/seo";
import { posthog } from "@/lib/posthog";
import { displayMake, displayModel, normaliseFuel, vehicleTitle } from "../../supabase/functions/_shared/vehicle-text";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header, TestModeBanner } from "@/components/Layout";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { ConditionGauge } from "@/components/ConditionGauge";
import { AdvertCreator } from "@/components/AdvertCreator";
import { reportAdvert } from "@/lib/premiumPlan";
import { WhatIfSimulator } from "@/components/WhatIfSimulator";
import { VehicleInsights, SectionBoundary } from "@/components/VehicleInsights";

import type { ValuationReport, PhotoInsight } from "@/lib/valuation";
import { format } from "date-fns";
import {
  Share2, Download, Check, ShieldCheck, AlertTriangle, ArrowLeft,
  Star, Pencil, ChevronDown, MoreHorizontal, Sparkles, Camera, TrendingUp, TrendingDown, Minus,
  Megaphone, FileCheck2, X, Calculator, ChevronLeft, ChevronRight, History,
} from "lucide-react";

import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { CountUp } from "@/components/CountUp";
import { FitPrice } from "@/components/FitPrice";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { signPhotoUrls } from "@/lib/photos";
import { cleanReportText, marketCountLine } from "@/lib/reportText";
import { explainValuation } from "@/lib/valuationExplainer";
import { HowWeValue } from "@/components/HowWeValue";
import { SaleFeedbackCard } from "@/components/SaleFeedbackCard";
import { ValuationFeedbackCard } from "@/components/ValuationFeedbackCard";
import { ReportRatingCard } from "@/components/ReportRatingCard";
import { PriceAlertOptIn } from "@/components/PriceAlertOptIn";
import { track } from "@/lib/funnel";
import { ev, evOnce } from "@/lib/analytics";
import { evidenceFromReport } from "@/lib/resultEvidence";
import { isFreshValuation, stripSessionId } from "@/lib/purchaseReturn";
import { GuestMarketingConsent } from "@/components/MarketingConsent";
import { stripSaleFeedback } from "@/lib/saleFeedback";
import { useAuth } from "@/contexts/AuthContext";
import { getSaleFeedback } from "@/lib/saleFeedback";
import { GuestSavePrompt } from "@/components/report/GuestSavePrompt";
import { EmailValuationBox } from "@/components/EmailValuationBox";
import { OPEN_CHECKOUT_EVENT, PriceUnlock } from "@/components/tesla/CheckoutParts";
import { claimGuestValuations, clearReturnTo, isGuestValuation, peekGuestToken, setReturnTo } from "@/lib/guest";
import { priceBandGeometry } from "@/lib/priceBand";
import { ReportNav, useReportSections } from "@/components/report/ReportNav";
import { SoldItBanner } from "@/components/SoldItBanner";
import { needsSaleFeedbackPrompt } from "@/lib/saleFeedback";
import { ShareCard, completeReferral } from "@/components/ShareCard";
import { clearShareRef, getShareRef } from "@/lib/attribution";
import { MotHistoryByYear } from "@/components/report/MotHistoryByYear";
import { HistoryCheckButton, HISTORY_TITLE_BUYING } from "@/components/report/HistoryCheckButton";
import { FREE_TEASER_COMPS, reportPaywallEnabled } from "@/lib/reportPaywall";
import { MiniTier, Section, CollapsibleSection, RecBlock, SLOT_LABELS, PhotoFeedback, InsightRow } from "@/components/report/ReportParts";
import { PriceMovers } from "@/components/report/PriceMovers";
import { ConfidenceCard, confidenceTier, isLowTier, tierText, type ConfidenceTier } from "@/components/report/ConfidenceCard";
import { priceMovers, motExpiredOn, fmtPct } from "@/lib/priceMovers";

interface Valuation {
  id: string; make: string; model: string; year: number; mileage: number;
  registration: string | null; mot_expiry: string | null;
  photo_urls: string[]; report: ValuationReport; created_at: string;
}

/** MarketCheck is off unless the deployment sets VITE_MARKETCHECK_ENABLED=true (mirrors the server-side MARKETCHECK_ENABLED). */
const MARKETCHECK_ENABLED = import.meta.env.VITE_MARKETCHECK_ENABLED === "true";

export default function Report() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isShared = location.pathname.startsWith("/shared/");
  const { user, loading: authLoading } = useAuth();
  // Guest = no account; their own report is read via the share endpoint (unguessable UUID).
  const isGuest = !isShared && !authLoading && !user;
  // A guest opening someone else's guest report (e.g. a copied URL) gets the read-only shared view,
  // since signing up from here couldn't claim it.
  useEffect(() => {
    // Keep the query string and hash: a payer returning from the checkout on another browser still gets the
    // payment check (?session_id=) and the view they bought (?intent=).
    if (isGuest && id && !isGuestValuation(id)) navigate(`/shared/${id}${location.search}${location.hash}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGuest, id, navigate]);
  const [v, setV] = useState<Valuation | null>(null);
  // Bumped to re-read the valuation, e.g. once a price-locked report has been paid for.
  const [reloadKey, setReloadKey] = useState(0);
  // result_seen: the result is on screen. valuation_completed only for a valuation that has just been made
  // (reopening a saved report days later is a view, not a new valuation).
  useEffect(() => {
    if (!v || isShared) return;
    track("result_seen");
    if (isFreshValuation(v.created_at)) track("valuation_completed");
  }, [v, isShared]);
  const [loading, setLoading] = useState(true);
  const [activePhoto, setActivePhoto] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [showOldAdvisories, setShowOldAdvisories] = useState(false);
  const [liveCount, setLiveCount] = useState<number | null>(null);
  const { sections: navSections, active: navActive } = useReportSections(!loading && !!v, `${v?.id}-${user?.id}-${!!getSaleFeedback(v?.report)}`);

  useEffect(() => {
    if (!id) return;
    if (!isShared && authLoading) return;
    if (isShared || !user) {
      // Public share view: fetch via edge function which signs photo URLs server-side.
      // The guest's own report: send their token so the server returns the whole report (as for a signed-in owner).
      const guestToken = !isShared && isGuestValuation(id) ? peekGuestToken() ?? undefined : undefined;
      supabase.functions.invoke("get-shared-valuation", { body: { id, guestToken } })
        .then(({ data, error }) => {
          if (!error && data && !(data as any).error) {
            const d = data as any;
            setV({ ...d, photo_urls: Array.isArray(d.photo_urls) ? d.photo_urls.filter(Boolean) : [], report: stripSaleFeedback(d.report) as ValuationReport });
            document.title = `${d.year} ${d.make} ${d.model} — Valu8`;
          }
          setLoading(false);
        });
      return;
    }
    const loadOwn = () => supabase.from("valuations").select("*").eq("id", id).maybeSingle();
    loadOwn()
      .then(async (res) => {
        let data = res.data;
        // Just signed up/in from a guest report: claim it into the account, then reload.
        if (!data && isGuestValuation(id)) {
          await claimGuestValuations(user!.id);
          data = (await loadOwn()).data;
        }
        clearReturnTo();
        if (data) {
          const refs = Array.isArray(data.photo_urls) ? (data.photo_urls as string[]) : [];
          // Refresh signed URLs on every load so photos always render even after expiry.
          const signed = refs.length > 0 ? (await signPhotoUrls(refs)).filter(Boolean) : [];
          setV({ ...(data as any), photo_urls: signed, report: data.report as unknown as ValuationReport });
        }
        setLoading(false);
      });
  }, [id, isShared, authLoading, user?.id, reloadKey]);

  // £2.99 Full Report: only active when VITE_PREMIUM_ENFORCED=true. Unlocks from the
  // webhook-written report_purchases row; ?session_id= only triggers a short re-check.
  const enforcedPremium = premiumEnforced();
  const [reportPaid, setReportPaid] = useState(false);
  const [paidVia, setPaidVia] = useState<"purchase" | "referral" | "credit" | "trade" | null>(null);
  const [soldReported, setSoldReported] = useState(false);
  const paidToastShown = useRef(false);
  // Buying / Selling view of the paid report (?intent= from checkout, else the choice saved for this valuation).
  const [reportIntent, setReportIntent] = useState<Intent>(() => initialReportIntent(id, location.search));
  useEffect(() => { saveIntentFor(id, reportIntent); }, [id, reportIntent]);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
        if (!cancelled) setIsAdmin(!!data);
      } catch {
        if (!cancelled) setIsAdmin(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id]);
  const checkPaid = useCallback(async () => {
    if (!id) return false;
    const ent = await fetchReportEntitlement(id).catch(() => ({ paid: false as const, via: undefined }));
    const paid = ent.paid;
    if (paid) {
      setReportPaid(true);
      setPaidVia(ent.via ?? "purchase");
      // Back from Stripe AND the server says a purchase unlocked it (the webhook wrote it). The return URL alone
      // never counts, a referral unlock is not a purchase, and the authoritative count is the webhook's
      // purchase_confirmed / report_purchased.
      const sid = new URLSearchParams(window.location.search).get("session_id");
      if (sid && ent.via !== "referral") {
        evOnce("purchase", "purchase_completed", { source: "entitlement_after_return" });
        if (!paidToastShown.current) { paidToastShown.current = true; toast.success("Payment confirmed", { description: "Your Premium Report is unlocked." }); }
        // Drop ?session_id= so a reload or a copied link can't send the event again (and the id isn't left in the address bar).
        try { window.history.replaceState(window.history.state, "", stripSessionId(window.location.href)); } catch { /* keep the URL */ }
      }
    }
    return paid;
  }, [id]);
  useEffect(() => {
    // Poll entitlement on own and shared views so a paid return unlocks the full report.
    if (!enforcedPremium || !id) return;
    let cancelled = false;
    const returned = new URLSearchParams(location.search).has("session_id");
    (async () => {
      if (await checkPaid()) return;
      if (!returned) return;
      setVerifyingPayment(true);
      for (let i = 0; i < 15 && !cancelled; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        if (cancelled || (await checkPaid())) break;
      }
      if (!cancelled) setVerifyingPayment(false);
    })();
    return () => { cancelled = true; };
  }, [enforcedPremium, id, location.search, checkPaid]);

  // A price-locked guest report (Premium chosen after the free cap) carries no figures until paid: re-read it once paid.
  const priceLocked = (v?.report as any)?.priceLocked === true;
  const lockedEmpty = priceLocked && !(v?.report as any)?.values;
  useEffect(() => { if (reportPaid && lockedEmpty) setReloadKey((k) => k + 1); }, [reportPaid, lockedEmpty]);

  // Friend side of "share with a friend": this visitor arrived on someone's share link and has now
  // finished their own valuation, so credit the sharer once (server checks it's a different person and car).
  useEffect(() => {
    if (!v || isShared || !id) return;
    const ownsIt = user ? (v as any).user_id === user.id : isGuestValuation(id);
    const code = getShareRef();
    if (!ownsIt || !code || !(Number((v.report as any)?.values?.privateSale) > 0)) return;
    let live = true;
    completeReferral(code, v.id).then((res) => {
      if (!live) return;
      if (res.ok) track("referral_unlocked");
      if (res.ok || ["already_redeemed", "unknown_code", "bad_code", "expired", "same_owner", "same_network"].includes(res.reason ?? "")) clearShareRef();
    }).catch(() => { /* never blocks the report */ });
    return () => { live = false; };
  }, [v?.id, isShared, id, user?.id]);

  const [scrolledPastHeader, setScrolledPastHeader] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolledPastHeader(window.scrollY > 220);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const seoVehicle = v ? `${v.year} ${displayMake(v.make)} ${displayModel(v.make, String(v.model ?? "").split(" · ")[0])}`.replace(/\s+/g, " ").trim() : "Car";
  const seoValue = v && !(v.report as any)?.valuationUnavailable && v.report?.values?.privateSale ? ` Private sale estimate ${headlinePrivateText(normaliseReportPricing(v.report).privateSale, v.report)}.` : "";
  useSeo({
    title: `${seoVehicle} valuation | Valu8`,
    description: isShared
      ? `Independent Valu8 valuation for this ${seoVehicle}, ${v ? `${v.mileage.toLocaleString("en-GB")} miles` : ""}.${seoValue} Based on UK advert data, DVSA MOT history and photo condition.`
      : `Your Valu8 valuation report for this ${seoVehicle}.`,
    path: location.pathname,
    noindex: true,
  });


  // Live advert count only exists when MarketCheck is switched on (off by default), so don't call
  // the function at all otherwise — it just logs an error per report view.
  useEffect(() => {
    if (!v || !MARKETCHECK_ENABLED) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    supabase.functions
      .invoke("marketcheck-count", {
        body: { make: v.make, model: v.model, year: v.year },
      })
      .then(({ data, error }) => {
        if (error || (data as any)?.error || (data as any)?.disabled) return;
        const n = Number((data as any)?.totalCount);
        if (Number.isFinite(n)) setLiveCount(n);
      })
      .catch(() => {})
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [v]);



  // Lightbox keyboard navigation
  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (!v) return;
      const max = v.photo_urls.length - 1;
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowLeft" && lightboxIndex > 0) setLightboxIndex(lightboxIndex - 1);
      if (e.key === "ArrowRight" && lightboxIndex < max) setLightboxIndex(lightboxIndex + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex, v]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <TestModeBanner /><Header />
        <main id="main" className="flex-1 container py-6 md:py-8 max-w-5xl">
          <div className="flex items-center justify-between mb-5">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-8 w-24" />
          </div>
          <div className="space-y-3 mb-6">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-3 w-48" />
          </div>
          <Skeleton className="aspect-[16/9] w-full rounded-2xl mb-4" />
          <div className="grid lg:grid-cols-5 gap-3 mb-6">
            <Skeleton className="lg:col-span-3 h-56 rounded-2xl" />
            <Skeleton className="lg:col-span-2 h-56 rounded-2xl" />
          </div>
          <Skeleton className="h-32 w-full rounded-2xl mb-4" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </main>
      </div>
    );
  }
  if (!v) {
    return (
      <div className="min-h-screen flex flex-col">
        <TestModeBanner /><Header />
        <div className="flex-1 grid place-items-center text-center px-4">
          <div>
            <h1 className="text-2xl font-bold">Report not found</h1>
            <Button asChild variant="hero" className="mt-6"><Link to={user ? "/dashboard" : "/"}>{user ? "Back to dashboard" : "Value a car free"}</Link></Button>
          </div>
        </div>
      </div>
    );
  }

  if (priceLocked && (!reportPaid || lockedEmpty)) {
    return (
      <div className="min-h-screen flex flex-col">
        <TestModeBanner /><Header />
        <main id="main" className="flex-1 container py-8 max-w-xl" data-testid="locked-report">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-60">{v.registration ? v.registration.toUpperCase() : "Your car"}</p>
          <h1 className="text-2xl font-bold mt-1">{[v.year, v.make, v.model].filter(Boolean).join(" ")}</h1>
          <p className="mt-2 mb-6 text-sm opacity-80">{(v.report as any)?.valuationUnavailable
            ? "We couldn't price this car, so there's nothing to pay for. Try another plate."
            : verifyingPayment ? "Confirming your payment. Your report opens here in a moment." : "Your Premium Report is ready. It opens here as soon as it's paid for."}</p>
          {!(v.report as any)?.valuationUnavailable && <ReportCheckout locked valuationId={v.id} verifying={verifyingPayment} onPaid={() => { void checkPaid(); }} />}
        </main>
        <Footer />
      </div>
    );
  }

  // Latest DVSA expiry wins over the seller-entered field.
  const motExpiryForText = (v.report as any)?.motHistory?.[0]?.expiryDate ?? v.mot_expiry;
  const r = alignRangeMentions(cleanReportText(v.report, motExpiryForText));
  const fuelDisplay = normaliseFuel((r as any).vehicle?.fuelType);
  if ((r as any).vehicle) (r as any).vehicle = { ...(r as any).vehicle, fuelType: fuelDisplay };
  const modelDisplay = displayModel(v.make, v.model, fuelDisplay);
  const makeDisplay = displayMake(v.make);
  // eng-4: engine-detected performance variant (e.g. "Audi RS6") beats the bare DVLA model.
  const detectedModel = typeof (r as any).detectedModel === "string" ? String((r as any).detectedModel) : "";
  const titleDisplay = detectedModel ? `${v.year} ${detectedModel}` : vehicleTitle({ year: v.year, make: v.make, model: v.model, engineCapacity: (r as any).vehicle?.engineCapacity, fuelType: fuelDisplay });
  const sampleSize = (r as any).marketSampleSize ?? (r as any).marketBaseline?.sampleSize ?? null;
  const countLine = marketCountLine(liveCount, sampleSize);
  const valuationUnavailable = !!r.valuationUnavailable;
  // Honest source labelling: only claim live listings when the engine actually used them.
  const isLiveListings = r.pricingSource === "marketcheck" || (!r.pricingSource && !!(r as any).marketBaseline);
  const isOwnComps = (r.pricingSource as string) === "valu8_comps";
  const isEstimate = !isLiveListings && !isOwnComps;
  const marketSourceLabel = isLiveListings ? "MarketCheck UK live pricing" : isOwnComps ? "Comparable UK adverts (Valu8 data)" : "AI market estimate";
  // Missing live data is a "limited data" situation, not proof the car is too rare.
  const limitedData = valuationUnavailable && isEstimate && !r.rareCarWarning;

  // Live market confidence derived from MarketCheck total count.
  // If API fails/pending -> liveCount is null. Default to LOW silently.
  // One source of truth: the confidence stored with the valuation (v2.2+), else
  // the same sample-size thresholds the engine uses. Very Low shows as Low.
  const storedTier = (r as any).engineVersion === "v2.2-ledger" ? r.marketConfidence : undefined;
  const computedTier = storedTier ?? marketConfidenceTier({ sampleSize: Number(sampleSize ?? liveCount ?? 0) });
  // The server's confidence, shown as stored (Very Low stays Very low). liveTier is only the colour bucket.
  const tier: ConfidenceTier = confidenceTier(computedTier) ?? "Low";
  const liveTier: "High" | "Medium" | "Low" = tier === "High" ? "High" : tier === "Medium" ? "Medium" : "Low";

  // "Extra checks" note: only when the SERVER says so (expertInsight.shown) and never on a low-confidence figure.
  // No client-side rarity override: the report must not contradict the engine's own confidence.
  const expertShown = !!r.expertInsight?.shown && !(
    /photos?/i.test(r.expertInsight?.reason ?? "") && !hasPhotos(v.photo_urls)
  );
  const showSpecialistBadge = expertShown && !isLowTier(tier);
  const specialistExplanation = showSpecialistBadge && r.expertInsight?.reason ? r.expertInsight.reason : null;

  const liveConfidenceLine = isOwnComps
    ? "Priced from comparable UK adverts (Valu8 data)."
    : !isLiveListings
    ? "An estimate built from our UK advert database and AI market analysis, not live listings."
    : liveTier === "High"
      ? "Priced from a deep pool of live UK listings — a well-supported valuation."
      : liveTier === "Medium"
      ? "Based on a healthy sample of similar cars on the market right now."
      : "Fewer live comparables right now — treat this as a strong estimate rather than a precise figure.";

  const motExpired = motExpiredOn(r as any, v.mot_expiry);
  const movers = priceMovers(r as any, { year: v.year, mileage: v.mileage, model: v.model, motExpiry: v.mot_expiry, hasPhotos: hasPhotos(v.photo_urls), modelName: modelDisplay });
  const motMover = movers.find((m) => m.key === "mot-expired");
  const confidenceCard = !valuationUnavailable ? (
    <ConfidenceCard className="mb-4" tier={tier}
      reason={(r as any).marketConfidenceReason || liveConfidenceLine}
      sources={r.expertInsight?.sources ?? null}
      checksReason={specialistExplanation} />
  ) : null;
  const moversCard = !valuationUnavailable && movers.length > 0 ? <PriceMovers className="mb-4" movers={movers} id="r-movers" /> : null;

  const share = async () => {
    const shareUrl = `${window.location.origin}/shared/${v?.id ?? id}`;
    const res = await shareLink(shareUrl, `${v?.year} ${v?.make} ${v?.model} valuation — Valu8`, "Here's the independent Valu8 valuation for this car:");
    if (res === "copied") toast.success("Link copied", { description: "Send it to your buyer. They'll see the report without your account details." });
    else if (res === "failed") toast.error("Couldn't copy link", { description: shareUrl });
    posthog.capture?.("Report Shared", { method: res });
  };

  // Off while charging is off: everyone keeps the standard report.
  // Admin / purchase unlock Full Report. Unpaid share links stay locked; paid entitlement unlocks.
  const premium = showPremiumReport({ itemId: v.id, reportItemIds: reportPaid ? [v.id] : [], isAdmin });
  const locked = (enforcedPremium || reportPaywallEnabled()) && !premium;
  // Buying view of a paid report: seller-only extras (where to sell, advert writer) step aside. Switch back any time.
  const sellerHidden = premium && reportIntent === "buying";
  // Paid reports get the dedicated dark Premium layout (one price block, sticky nav). Unavailable valuations keep the standard page.
  const premiumView = premium && !valuationUnavailable;

  // Free locked result with the £2.99 offer: price first, then the offer card, then the supporting detail.
  const offerFirst = enforcedPremium && !premium && !valuationUnavailable;
  const priceAlert = (
<>
                {!isShared && !authLoading && !(r as any)?.valuationUnavailable && <PriceAlertOptIn valuationId={v.id} isGuest={isGuest} />}

</>
  );
  const liveTicker = (
<>
                {/* Live data ticker */}
                {liveCount != null && liveCount > 0 && (
                  <div className="mt-2.5 inline-flex items-center gap-2 text-[11.5px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inset-0 rounded-full bg-primary opacity-75 animate-ping" />
                        <span className="relative h-1.5 w-1.5 rounded-full bg-primary" />
                      </span>
                      <span>{countLine}</span>
                    </span>
                  </div>
                )}

</>
  );
  const priceExtras = (<>{priceAlert}{liveTicker}</>);
  const whyBody = (
                <div className="mt-3 space-y-3">
                  <p className="text-sm leading-[1.6] text-[#E8E8E8]">
                    {r.headline ? (
                      r.headline
                    ) : (
                      <>
                        {isLiveListings ? "Based on live UK market data" : isOwnComps ? "Based on comparable UK adverts" : "Based on our AI market estimate"}, a realistic figure for this {v.year} {makeDisplay} {modelDisplay} {reportPriceRange(r, normaliseReportPricing(r).privateSale) ? "sits in the range" : "sits around"}{" "}
                        <span className="tabular-nums font-medium">{headlinePrivateText(normaliseReportPricing(r).privateSale, r)}</span>.
                      </>
                    )}
                  </p>
                  <p className="text-sm leading-[1.6] text-[#E8E8E8]/85">
                    {r.marketContext || liveConfidenceLine}
                  </p>
                </div>
  );
  const whyThisPrice = (
<>
            {valuationUnavailable ? (
              <p className="text-sm sm:text-base leading-[1.65] text-[#E8E8E8] mt-4 max-w-[44ch]">
                We'd rather be honest than give you a number that could be way off.
              </p>
            ) : (
              <details className="mt-4 group max-w-[44ch]">
                <summary className="cursor-pointer list-none inline-flex items-center gap-1.5 text-xs  font-semibold text-primary/90 hover:text-primary">
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                  Why this price
                </summary>
                {whyBody}
              </details>
            )}
</>
  );
  const valuedWith = (
<>
            {!valuationUnavailable && liveCount == null && (
              <p className="text-[11px] text-muted-foreground mt-3">
                Valued using AI market analysis and our UK advert database.
              </p>
            )}
</>
  );

  const motHistorySection = (() => {
          const latest = r.motHistory?.[0];
          const previewText = latest
            ? `${latest.result === "Fail" ? "Fail" : "Pass"} · ${format(new Date(latest.date), "d MMM yyyy")}${latest.mileage > 0 ? ` · ${latest.mileage.toLocaleString()} mi` : ""}`
            : "No prior MOT records";
          const hasFail = r.motHistory?.some((m: any) => m.result === "Fail");
          return (
            <CollapsibleSection
              title="MOT History"
              icon={FileCheck2}
              defaultOpen={!!hasFail}
              preview={previewText}
              badge={
                <>
                  {r.motSource === "dvsa" && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium rounded-full px-2 py-0.5 border text-primary bg-primary/5 border-primary/30">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                      Live DVSA
                    </span>
                  )}
                  {r.motHistory.length > 0 && (
                    <span className="text-[11px] font-medium text-muted-foreground bg-muted/40 border border-border/40 rounded-full px-2 py-0.5">
                      {r.motHistory.length} {r.motHistory.length === 1 ? "test" : "tests"}
                    </span>
                  )}
                </>
              }
            >
              {r.motNotice && r.motSource !== "dvsa" && (
                <p className="text-xs text-muted-foreground mb-3">{r.motNotice}</p>
              )}
              {r.motHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground">No prior MOT records (vehicle under 3 years old).</p>
              ) : (
                <MotHistoryByYear history={r.motHistory} />
              )}
            </CollapsibleSection>
          );
        })();

  // Keeps the page's copy of the report in step with the advert just written or saved, so the PDF includes it.
  const onAdvert = (a: { adverts: { short: string; medium: string; full: string }; location: string; savedAt: string }) =>
    setV((prev) => (prev ? { ...prev, report: { ...(prev.report as any), advert: a } as ValuationReport } : prev));
  const advertCreator = (
    <AdvertCreator
      guestToken={isGuest ? peekGuestToken() : null}
      linkView={isShared}
      onAdvert={onAdvert}
      valuationId={v.id}
      vehicle={{ make: v.make, model: v.model, year: v.year, mileage: v.mileage, registration: v.registration, mot_expiry: v.mot_expiry }}
      report={{
        recommendations: { listingPrice: r.recommendations.listingPrice, highlights: r.recommendations.highlights },
        conditionScore: r.conditionScore,
        conditionLabel: r.conditionLabel,
        honestAnalysis: r.honestAnalysis,
        strengths: r.strengths,
      }}
      initialAdvert={(r as any).advert ?? null}
    />
  );

  const downloadPdf = async () => {
    const tid = toast.loading("Generating PDF…");
    try {
      ev("pdf_downloaded", { premium, intent: reportIntent });
      if (premium) await (await import("@/lib/pdfPremium")).downloadPremiumPdf({ ...v, make: makeDisplay, model: String(v.model).replace(/\s*·\s*/g, " ") }, r, { intent: reportIntent, valuationId: v.id, movers: movers.map((m) => ({ label: m.label, pct: m.pct })), confidence: tierText(tier), advertsTotal: evidenceFromReport(r).adverts, advert: reportAdvert(r) });
      else await (await import("@/lib/pdf")).downloadValuationPdf(v, r, { shareUrl: `${window.location.origin}/shared/${v.id}` });
      toast.success("Report downloaded successfully", { id: tid });
    } catch (err) {
      console.error("PDF download failed", err);
      toast.error("Couldn't generate PDF", { id: tid, description: "Please try again.", action: { label: "Retry", onClick: () => { void downloadPdf(); } } });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <TestModeBanner />
      <Header />
      <main id="main" className="flex-1 container py-6 md:py-8 pb-28 sm:pb-8 max-w-5xl lg:max-w-6xl">
        <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
          {isShared || isGuest ? (
            <Button asChild variant="ghost" size="sm" className="min-h-[44px] sm:min-h-0">
              <Link to="/"><ArrowLeft className="h-4 w-4" /> {isGuest ? "New valuation" : "Valu8"}</Link>
            </Button>
          ) : (
            <Button asChild variant="ghost" size="sm" className="min-h-[44px] sm:min-h-0">
              <Link to="/dashboard"><ArrowLeft className="h-4 w-4" /> All valuations</Link>
            </Button>
          )}
          <div className="flex items-center gap-2">
            <Button
              variant="premium"
              size="sm"
              onClick={downloadPdf}
              className={cn("min-h-[44px] sm:min-h-0", !isShared && "hidden sm:inline-flex")}
            >
              <Download className="h-4 w-4" /> PDF
            </Button>
            {!isShared && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="More actions" className="h-11 w-11 sm:h-10 sm:w-10">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem onClick={() => {
                    if (isGuest) {
                      setReturnTo(`/valuation/${v.id}`);
                      toast.message("Create a free account to edit", { description: "Your report is saved to your account automatically." });
                      navigate("/auth?mode=signup");
                      return;
                    }
                    navigate(`/valuation/${v.id}/edit`);
                  }}>
                    <Pencil className="h-4 w-4" /> Edit valuation
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={share}>
                    <Share2 className="h-4 w-4" /> Share with buyer
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => {
                    import("@/lib/shareCard")
                      .then((m) => m.shareReportImage(v, r, `${window.location.origin}/shared/${v.id}`, premium))
                      .then((res) => { if (res === "downloaded") toast.success("Share image downloaded"); })
                      .catch(() => toast.error("Couldn't create share image"));
                  }}>
                    <Camera className="h-4 w-4" /> Share as image
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>


        {premiumView ? (
          <PremiumView
            v={{ id: v.id, make: v.make, model: v.model, year: v.year, mileage: v.mileage, registration: v.registration, mot_expiry: v.mot_expiry, photo_urls: v.photo_urls, created_at: v.created_at, service_notes: (v as any).service_notes ?? null }}
            r={r}
            title={titleDisplay}
            intent={reportIntent}
            onIntent={setReportIntent}
            tier={tier}
            motExpired={motExpired}
            motExpiredPct={motMover?.pct ?? null}
            movers={<PriceMovers movers={movers} id="r-movers" expandable />}
            confidence={<ConfidenceCard tier={tier} collapseSources
              reason={(r as any).marketConfidenceReason || liveConfidenceLine}
              sources={r.expertInsight?.sources ?? null}
              checksReason={specialistExplanation} />}
            isShared={isShared}
            onPdf={downloadPdf}
            onShare={isShared ? undefined : share}
            onSelectPhoto={setActivePhoto}
            onOpenLightbox={setLightboxIndex}
            advert={!isShared || reportPaid ? advertCreator : undefined}
            advertsTotal={evidenceFromReport(r).adverts}
            openedVia={reportPaid ? (paidVia ?? "purchase") : isAdmin ? "admin" : undefined}
            extras={<>
              {!isShared && (isGuest || (user && (v as any).user_id === user.id)) && <SectionBoundary><ValuationFeedbackCard valuationId={v.id} isGuest={isGuest} /></SectionBoundary>}
              {!isShared && (isGuest || (user && (v as any).user_id === user.id)) && !(v.report as any)?.valuationUnavailable && !getSaleFeedback(v.report) && needsSaleFeedbackPrompt({ created_at: (v as any).created_at, private_value: (v as any).private_value, report: v.report }) && <SoldItBanner valuationId={v.id} hidden={soldReported} />}
              {!isShared && (isGuest || (user && (v as any).user_id === user.id)) && !(v.report as any)?.valuationUnavailable && (
                <SectionBoundary>
                  <SaleFeedbackCard valuationId={v.id} onSaved={() => setSoldReported(true)} />
                </SectionBoundary>
              )}
              {/* Private "Was your report useful?" rating: bought reports only (the card checks that server-side), owner only. */}
              {!isShared && reportPaid && paidVia === "purchase" && (isGuest || (user && (v as any).user_id === user.id)) && !(v.report as any)?.valuationUnavailable && (
                <SectionBoundary>
                  <ReportRatingCard valuationId={v.id} isGuest={isGuest} />
                </SectionBoundary>
              )}
              <HistoryCheckButton registration={v.registration} placement={isShared ? "shared" : "report_premium"} title={reportIntent === "buying" ? HISTORY_TITLE_BUYING : undefined} />
              <p className="pt-6 text-xs leading-relaxed text-[#9A9A9A]">Sources: {marketSourceLabel}, DVSA MOT history, AI photo analysis. Estimates are for guidance only, not financial advice or a guaranteed sale price. Not a vehicle history check or inspection.</p>
            </>}
          />
        ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_180px] lg:gap-10">
        <div className="min-w-0">
        {/* Title */}
        <div className="mb-6 animate-fade-in-up">
          <div className="text-xs  text-primary font-semibold mb-1.5">Valuation report</div>
          <h1 className="text-2xl md:text-4xl font-bold tracking-tight text-gradient">
            {titleDisplay}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-muted-foreground">
            <span>{v.mileage.toLocaleString()} miles</span>
            {v.registration && <><span>•</span><span className="font-mono uppercase">{v.registration}</span></>}
            <span>•</span><span>{format(new Date(v.created_at), "d MMM yyyy")}</span>
            {(r as any).edited && (
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 text-primary px-2 py-0.5 text-xs font-semibold ">
                <Pencil className="h-2.5 w-2.5" /> Edited
                {(r as any).lastEditedAt && <span className="text-primary/70 normal-case font-normal">· {format(new Date((r as any).lastEditedAt), "d MMM")}</span>}
              </span>
            )}
          </div>
          {(r as any).regenerationReason && (
            <p className="mt-2 text-[11px] text-primary/80 max-w-[60ch]">
              {(r as any).regenerationReason}
            </p>
          )}
          <p className="mt-3 text-[11px] text-muted-foreground max-w-[60ch]">
            AI-assisted estimate. See full disclaimers below.
          </p>
        </div>

        {/* Sticky summary — keeps the headline figure in view while reading the detail */}
        {!valuationUnavailable && (
          <div className="sticky top-16 z-30 -mx-4 sm:mx-0 mb-4 border-y sm:border sm:rounded-xl border-border/60 bg-background/85 backdrop-blur-xl px-4 py-2.5">
            <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {/* Title repeats the page heading, so only show it once that heading has scrolled away. */}
              <div aria-hidden className={cn("transition-opacity", scrolledPastHeader ? "opacity-100" : "opacity-0")}>
                <p className="truncate text-sm font-semibold">{titleDisplay}</p>
                <p className="text-xs text-muted-foreground">{v.mileage.toLocaleString("en-GB")} miles{v.registration ? ` · ${v.registration.toUpperCase()}` : ""}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] font-medium text-muted-foreground">Private sale <span className="rounded border border-border px-1 py-px ml-0.5">Estimate</span></p>
              <p className="text-lg font-bold tabular-nums text-primary">{headlinePrivateText(Math.round(normaliseReportPricing(r).privateSale), r)}</p>
            </div>
            </div>
            {!locked && <div className="lg:hidden"><ReportNav variant="chips" sections={navSections} active={navActive} /></div>}
          </div>
        )}

        <div id="r-summary" className="scroll-mt-44" />
        {/* Quick Summary — confident verdict + scannable bullets + trust strip */}
        {!valuationUnavailable && !locked && (() => {
          const verdict = motExpired
              ? { label: "Renew the MOT first", tone: "amber" as const, line: `The MOT ran out on ${format(motExpired, "d MMM yyyy")}. Buyers pay noticeably less for a car without one, so a fresh pass before you list usually pays for itself.` }
              : !hasPhotos(v.photo_urls)
              ? { label: "Sell privately", tone: "primary" as const, line: "A private sale usually gets the most money. Add photos to get a condition score and a sharper price." }
              : r.conditionScore >= 8
              ? { label: "Sell privately", tone: "primary" as const, line: "A clean private sale is your best route — quality examples like this attract serious buyers fast." }
              : r.conditionScore >= 6.5
              ? { label: "Sell privately", tone: "primary" as const, line: "Worth a private sale, but price honestly and lead with photos + history to build trust." }
              : { label: "Consider trade-in", tone: "amber" as const, line: "Condition or mileage will hold back private buyers — a part-exchange may be smoother." };
          const upside = (r.photoInsights ?? [])
            .filter(i => i.fixable && (i.priceImpact ?? 0) < 0)
            .reduce((s, i) => s + Math.abs(i.priceImpact ?? 0), 0);
          const latestAdv = r.motHistory?.[0]?.advisories?.length ?? 0;
          return (
            <section className="mb-5 animate-fade-in-up">
              <div className="rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/[0.07] to-transparent p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <h2 className="text-xs font-semibold  text-primary">Quick summary</h2>
                  </div>
                  <span className={cn(
                    "inline-flex items-center gap-1.5 text-xs  font-semibold px-2.5 py-1 rounded-full border",
                    verdict.tone === "primary"
                      ? "text-primary bg-primary/10 border-primary/30"
                      : "text-amber-300 bg-amber-500/10 border-amber-500/30",
                  )}>
                    Our verdict: {verdict.label}
                  </span>
                </div>

                <p className="text-sm leading-[1.55] text-foreground/90 mb-4 max-w-[58ch]">
                  {verdict.line}
                </p>

                <ul className="grid sm:grid-cols-2 gap-x-5 gap-y-2.5 text-sm">
                  <li className="flex gap-2.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
                    <span className="text-foreground/90">
                      Realistic private sale (estimate): <strong className="tabular-nums text-foreground">{headlinePrivateText(normaliseReportPricing(r).privateSale, r)}</strong>
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
                    <span className="text-foreground/90">
                      {hasPhotos(v.photo_urls) ? (
                        <>Condition: <strong className="text-foreground">{r.conditionLabel}</strong>
                        <span className="text-muted-foreground"> · {r.conditionScore}/10</span></>
                      ) : (
                        <>Condition: <span className="text-muted-foreground">add photos for a condition score</span></>
                      )}
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
                    <span className="text-foreground/90">
                      Market: <strong className="text-foreground">{tierText(tier)} confidence</strong>
                      {liveCount != null && liveCount > 0 && <span className="text-muted-foreground"> · {liveCount.toLocaleString()} similar cars for sale in the UK</span>}
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
                    <span className="text-foreground/90">
                      {motExpired
                        ? (<>MOT: <strong className="text-amber-300">Expired {format(motExpired, "d MMM yyyy")}</strong>{motMover?.pct != null && <span className="text-muted-foreground"> · {fmtPct(motMover.pct)} on the price</span>}</>)
                        : upside > 0
                        ? (<>Upside if you tidy flagged items: <strong className="tabular-nums text-primary">+£{upside.toLocaleString()}</strong></>)
                        : latestAdv > 0
                        ? (<>Latest MOT: <strong className="text-amber-300">{latestAdv} current advisor{latestAdv === 1 ? "y" : "ies"}</strong></>)
                        : (<>Latest MOT: <strong className="text-emerald-300">No current advisories</strong></>)}
                    </span>
                  </li>
                </ul>

                {/* Trust strip — the data moat made visible */}
                <div className="mt-4 pt-3 border-t border-border/40 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><Check className="h-3 w-3 text-primary" /> DVSA MOT history</span>
                  <span className="inline-flex items-center gap-1.5"><Check className="h-3 w-3 text-primary" /> {marketSourceLabel}</span>
                  <span className="inline-flex items-center gap-1.5"><Check className="h-3 w-3 text-primary" /> AI vision condition</span>
                </div>
              </div>
            </section>
          );
        })()}




        {isEstimate && !valuationUnavailable && (
          <div role="note" className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200 flex items-start gap-2">
            <span className="shrink-0 rounded-full border border-amber-400/50 bg-amber-400/15 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-amber-300">Estimate</span>
            <span>AI market estimate: live listings were unavailable for this car, so treat this as a guide.</span>
          </div>
        )}

        {/* Photo gallery — full report (and unlocked) only; free view stays lean */}
        {!locked && v.photo_urls.length > 0 && (
          <section className="premium-card p-2 mb-4 animate-fade-in-up">
            <button
              type="button"
              onClick={() => setLightboxIndex(activePhoto)}
              className="block w-full aspect-[16/9] rounded-md overflow-hidden bg-muted"
            >
              <img src={v.photo_urls[activePhoto]} alt={`${v.make} ${v.model}`} className="w-full h-full object-cover" />
            </button>
            {v.photo_urls.length > 1 && (
              <div className="grid grid-cols-6 gap-1 mt-1.5">
                {v.photo_urls.map((u, i) => (
                  <button key={u} onClick={() => { setActivePhoto(i); setLightboxIndex(i); }}
                    className={cn(
                      "aspect-[4/3] rounded overflow-hidden border-2 transition-all",
                      activePhoto === i ? "border-primary" : "border-transparent opacity-50 hover:opacity-100"
                    )}>
                    <img src={u} alt={`${v.make} ${v.model} thumbnail ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        <div id="r-price" className="scroll-mt-44" />
        {/* Hero: Private Sale headline + Condition + small tiers */}
        <section className={cn("grid grid-cols-1 gap-3 mb-6", locked ? "" : "lg:grid-cols-5")}>
          {/* Headline private sale price */}
          <div className={cn("premium-card p-5 sm:p-6 relative overflow-hidden border-primary/30", locked ? "" : "lg:col-span-3")}>
            <div className="absolute -top-24 -right-24 w-56 h-56 rounded-full bg-primary/[0.08] blur-3xl pointer-events-none" />
            <div className="absolute -bottom-32 -left-20 w-64 h-64 rounded-full bg-primary/[0.04] blur-3xl pointer-events-none" />

            {/* Eyebrow + confidence pill */}
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap relative">
              <span className="text-xs  text-muted-foreground font-medium">
                {valuationUnavailable ? "Valuation status" : "Realistic Private Sale Price"}
              </span>
              {!valuationUnavailable && (
                <span data-testid="price-confidence" className={cn(
                    "inline-flex items-center gap-1.5 text-xs  px-2.5 py-1 rounded-full border font-semibold",
                    liveTier === "High" && "text-primary bg-primary/10 border-primary/30",
                    liveTier === "Medium" && "text-amber-400 bg-amber-500/10 border-amber-500/30",
                    liveTier === "Low" && "text-muted-foreground bg-muted/40 border-border",
                  )}>
                    <span className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      liveTier === "High" && "bg-primary animate-pulse",
                      liveTier === "Medium" && "bg-amber-400",
                      liveTier === "Low" && "bg-muted-foreground",
                    )} /> {tierText(tier)} confidence
                  </span>
              )}
            </div>

            {valuationUnavailable ? (
              <div className="max-w-xl relative">
                <div className="text-2xl sm:text-3xl font-semibold leading-tight text-foreground tracking-tight">
                  {limitedData ? "Limited data for this car" : "Unable to value accurately"}
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed mt-3">
                  {r.valueReasoning || r.honestAnalysis}
                </p>
              </div>
            ) : (
              <div className="relative">
                {/* Headline price — bigger, tighter, more Apple */}
                {(() => {
                  // Headline is a range under £5,000 or for cars 16y+ (see cheapRange.ts). Copy matches the reason.
                  const pr = reportPriceRange(r, normaliseReportPricing(r).privateSale);
                  return pr ? (
                    <>
                      <div data-testid="headline-range">
                        <FitPrice text={`£${pr.low.toLocaleString()} – £${pr.high.toLocaleString()}`} align="left" minPx={30} floorPx={18}
                          className="text-4xl sm:text-5xl font-semibold tabular-nums text-gradient-primary leading-[0.95] tracking-tight" style={{ display: "inline-block" }}>
                          {(lines) => lines.length === 2
                            ? [<span key="l"><CountUp value={pr.low} prefix="£" /><span className="ml-1.5">–</span></span>, <span key="h"><CountUp value={pr.high} prefix="£" /></span>]
                            : <><CountUp value={pr.low} prefix="£" /><span className="mx-1.5">–</span><CountUp value={pr.high} prefix="£" /></>}
                        </FitPrice>
                      </div>
                      <p className="text-[12px] text-muted-foreground mt-2 max-w-[44ch]">
                        Our estimated range for a realistic private sale in today's UK market. {rangeReasonCopy(pr)}
                      </p>
                    </>
                  ) : (
                    <>
                      <FitPrice text={`£${normaliseReportPricing(r).privateSale.toLocaleString()}`} align="left" allowSplit={false} floorPx={18} testId="headline-price"
                        className="text-5xl sm:text-6xl font-semibold tabular-nums text-gradient-primary leading-[0.95] tracking-tight" style={{ display: "inline-block" }}>
                        {() => <CountUp value={normaliseReportPricing(r).privateSale} prefix="£" />}
                      </FitPrice>
                      <p className="text-[12px] text-muted-foreground mt-2 max-w-[44ch]">
                        Our estimate of a realistic private sale in today's UK market.
                      </p>
                    </>
                  );
                })()}

                {motExpired && (
                  <p data-testid="mot-expired-callout" className="mt-3 max-w-[48ch] rounded-lg border border-amber-400/30 bg-amber-400/[0.07] px-3 py-2 text-[13px] leading-snug text-amber-100">
                    <strong className="font-semibold text-amber-200">MOT expired {format(motExpired, "d MMM yyyy")}.</strong>{" "}
                    {motMover?.pct != null ? <>That takes about <span className="tabular-nums">{fmtPct(motMover.pct).replace("\u2212", "")}</span> off. </> : null}A fresh MOT usually wins most of it back.
                  </p>
                )}
                {offerFirst ? (
                  <>
                    {/* On phones the teaser lines below say the same thing, so the unlock stays on the first screen. */}
                    <p className="mt-3 text-[13px] leading-relaxed text-foreground/90 max-w-[48ch] max-md:hidden" data-testid="offer-line">
                      {reportOfferLine({ isRange: !!reportPriceRange(r, normaliseReportPricing(r).privateSale), intent: reportIntent })}
                    </p>
                    {/* Phones: unlock straight under the price, with blurred placeholder teasers (no paid figures in the page). */}
                    <PriceUnlock intent={reportIntent} where="report" rows={2} onUnlock={() => window.dispatchEvent(new Event(OPEN_CHECKOUT_EVENT))} />
                  </>
                ) : priceExtras}
              </div>
            )}
            {r.rareCarWarning && (
              <div className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/[0.06] px-3 py-2 text-[11px] sm:text-xs text-amber-200/90 leading-relaxed">
                <span className="font-medium text-amber-300">Limited data:</span> {r.rareCarWarning}
              </div>
            )}
            {typeof (r as any).importNote === "string" && (r as any).importNote && (
              <div className="mt-3 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] sm:text-xs text-[#E8E8E8]/90 leading-relaxed">
                <span className="font-medium text-white">Import:</span> {(r as any).importNote}
              </div>
            )}
            {!offerFirst && whyThisPrice}

            {!valuationUnavailable && !locked && (() => {
              const cp = normaliseReportPricing(r);
              const { askLow: rangeLow, askHigh: rangeHigh, buffer, privateLow: marketLow, privateHigh: marketHigh } = cp;
              // Slider scale always spans trade-in → retail.
              const trackLow = cp.scaleLow;
              const trackHigh = cp.scaleHigh;
              const band = priceBandGeometry({
                scaleLow: trackLow, scaleHigh: trackHigh,
                privateLow: marketLow, privateHigh: marketHigh,
                askLow: rangeLow, askHigh: rangeHigh, privateSale: cp.privateSale,
              });
              return (
                <div className="mt-5 rounded-xl border border-primary/30 bg-gradient-to-br from-primary/[0.07] to-transparent px-4 py-4">
                  <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                    <span className="text-xs  text-primary/90 font-semibold">Suggested asking price</span>
                    {!isShared && <span className="text-[11px] tabular-nums text-muted-foreground">Negotiation buffer ~£{buffer.toLocaleString()}</span>}
                  </div>
                  <div className="text-2xl sm:text-3xl font-semibold tabular-nums text-foreground leading-none tracking-tight">
                    £{rangeLow.toLocaleString()} – £{rangeHigh.toLocaleString()}
                  </div>

                  {/* Price band visualization */}
                  <div className="mt-5 mb-1">
                    <div className="relative h-9">
                      {/* base track */}
                      <div className="absolute top-1/2 left-0 right-0 h-1 -translate-y-1/2 rounded-full bg-muted/40" />
                      {/* asking range (outlined, behind) */}
                      <div
                        className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full border border-dashed border-foreground/40"
                        style={{ left: `${band.ask.left}%`, width: `${band.ask.width}%` }}
                        role="img" aria-label="Your suggested asking range"
                      />
                      {/* private-sale range: green pill that always contains the marker */}
                      <div
                        className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-gradient-to-r from-primary/70 to-primary shadow-[0_0_12px_hsl(176_100%_42%_/_0.5)]"
                        style={{ left: `${band.pill.left}%`, width: `${band.pill.width}%` }}
                        role="img" aria-label="Estimated private-sale range"
                        data-testid="band-pill"
                      />
                      {/* realistic sale marker */}
                      <div
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center"
                        style={{ left: `${band.marker}%` }}
                        data-testid="band-marker"
                      >
                        <span className="h-3.5 w-3.5 rounded-full bg-background border-2 border-primary shadow-[0_0_0_3px_hsl(176_100%_42%_/_0.18)]" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-1.5 text-[11px] tabular-nums text-muted-foreground">
                      <span>Trade-in £{trackLow.toLocaleString()}</span>
                      <span>Retail £{trackHigh.toLocaleString()}</span>
                    </div>
                    {/* Legend */}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-3 rounded-full bg-primary" /> Est. private range</span>
                      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-full border border-dashed border-foreground/50" /> Ask range</span>
                      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full border-2 border-primary bg-background" /> Realistic sale</span>
                    </div>
                  </div>

                  <p className="text-[12px] text-muted-foreground mt-3 leading-relaxed max-w-[48ch]">
                    Where you land depends on photos, history file and how quickly you need to sell. Our estimated private-sale range for this car is <span className="tabular-nums text-foreground/85">£{(reportPriceRange(r, cp.privateSale)?.low ?? marketLow).toLocaleString()}</span> to <span className="tabular-nums text-foreground/85">£{(reportPriceRange(r, cp.privateSale)?.high ?? marketHigh).toLocaleString()}</span>.
                  </p>
                </div>
              );
            })()}

            {!valuationUnavailable && !isShared && !locked && (
              <details className="mt-3 group">
                <summary className="cursor-pointer list-none inline-flex items-center gap-1.5 text-xs  font-semibold text-amber-300/90 hover:text-amber-300">
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                  Tip: listing and offers
                </summary>
                {(() => {
                  const cp = normaliseReportPricing(r);
                  const listAt = cp.askHigh;
                  const offerLow = cp.privateLow;
                  const offerHigh = Math.max(cp.privateSale, cp.askLow);
                  return (
                    <ul className="mt-3 space-y-1.5 text-[13px] leading-[1.55] text-[#E8E8E8]">
                      <li>• List at <strong className="tabular-nums">£{listAt.toLocaleString()}</strong> — small head-room without scaring buyers.</li>
                      <li>• Expect offers between <strong className="tabular-nums">£{offerLow.toLocaleString()}–£{offerHigh.toLocaleString()}</strong>.</li>
                      {reportPriceRange(r, cp.privateSale) ? (
                        <li>• Realistic private sales land in <strong className="tabular-nums">{headlinePrivateText(cp.privateSale, r)}</strong> — the lower end if you need a fast sale.</li>
                      ) : (
                        <li>• Don't drop below <strong className="tabular-nums">£{cp.privateSale.toLocaleString()}</strong> unless you need a fast sale.</li>
                      )}
                    </ul>
                  );
                })()}
              </details>
            )}

            {!offerFirst && valuedWith}
            {!valuationUnavailable && !locked && (
              <div className="grid grid-cols-2 gap-2 mt-5 pt-5 border-t border-border/60">
                <MiniTier label="Trade-in" tag="Estimate" tip="Our estimate of what a dealer would pay you today. Fastest, lowest." value={normaliseReportPricing(r).tradeIn} />
                <MiniTier label="Retail" tag="Estimate" tip="Our estimate of a dealer forecourt price. Includes their margin." value={normaliseReportPricing(r).retail} />
              </div>
            )}
          </div>

          {/* Condition score / specialist guidance — hidden on free locked view */}
          {!locked && <div className="lg:col-span-2 premium-card py-6 px-5 flex flex-col items-center justify-center text-center">
            {valuationUnavailable ? (
              <>
                <div className="text-xs  text-muted-foreground mb-4">Recommended route</div>
                <div className="rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-300">
                  {limitedData ? "Limited data" : "Specialist / auction"}
                </div>
                <p className="text-[11px] text-muted-foreground mt-4 max-w-[220px] leading-relaxed">
                  {limitedData
                    ? "Live listings were unavailable for this car, so we don't have enough data for a confident figure yet. Try again later, or ask a specialist dealer for a second opinion."
                    : "Cars like this are too rare for our system to value accurately. A specialist dealer or auction house will give you a much better idea."}
                </p>
              </>
            ) : (
              <>
                <div className="text-xs  text-muted-foreground mb-4">Condition score</div>
                {hasPhotos(v.photo_urls) ? (
                  <>
                    <div className="w-full max-w-[280px]">
                      <ConditionGauge score={r.conditionScore} label={r.conditionLabel} />
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-4 max-w-[200px] leading-relaxed">
                      Based on photos, mileage and history.
                    </p>
                  </>
                ) : (
                  <>
                    <Camera className="h-8 w-8 text-muted-foreground mb-3" aria-hidden />
                    <p className="text-sm text-foreground/90 max-w-[220px] leading-relaxed">No photos uploaded, so we haven't scored condition.</p>
                    {!isShared && !isGuest && (
                      <Button asChild variant="outline" size="sm" className="mt-4 min-h-[44px]">
                        <Link to={`/valuation/${v.id}/edit`}>Add photos for a condition score</Link>
                      </Button>
                    )}
                  </>
                )}
              </>
            )}
          </div>}
        </section>

        {enforcedPremium && !premium && !(r as any)?.valuationUnavailable && (
          <ReportCheckout valuationId={v.id} verifying={verifyingPayment} onPaid={() => { void checkPaid(); }} car={{ name: titleDisplay, registration: v.registration }} />
        )}
        {/* Not ready to pay: keep the free valuation by email (owner only; opt-in, one email). */}
        {offerFirst && !isShared && ((isGuest && isGuestValuation(v.id)) || (user && (v as any).user_id === user.id)) && Number(r?.values?.privateSale) > 0 && (
          <div className="mb-6 -mt-2"><EmailValuationBox valuationId={v.id} isGuest={isGuest} defaultEmail={user?.email || undefined} /></div>
        )}

        {/* What moved your price + how sure we are: free and Premium (free: below the offer, so the offer follows the price). */}
        {moversCard}
        {confidenceCard}
        {offerFirst && <div className="mb-4">{priceAlert}</div>}

        {/* Free report: the official records the homepage, /pricing and the FAQ promise are free (MOT history, mileage, tax, ULEZ, recalls). */}
        {locked && !valuationUnavailable && (
          <>
            {motHistorySection}
            <SectionBoundary>
              <VehicleInsights
                report={r}
                vehicle={{ make: v.make, model: v.model, year: v.year, mileage: v.mileage, mot_expiry: v.mot_expiry, service_notes: (v as any).service_notes ?? null }}
                isShared={isShared}
                freeTier
              />
            </SectionBoundary>
          </>
        )}

        {/* Affiliate (free/locked view): after "Why this price", below the price and the unlock offer. Unlocked reports show it once under MOT History. Only the reg is passed; no locked report data. */}
        {locked && !valuationUnavailable && <HistoryCheckButton registration={v.registration} placement={isShared ? "shared" : "report_free"} title={reportIntent === "buying" ? HISTORY_TITLE_BUYING : undefined} />}

        {/* Share my valuation (image card + native share sheet). While the report is locked it also carries the
            referral offer: a friend who values their car through the link unlocks this report free. Owners only. */}
        {!isShared && !valuationUnavailable && (isGuest || (user && (v as any).user_id === user.id)) && Number(r?.values?.privateSale) > 0 && (
          <SectionBoundary>
            <ShareCard
              valuationId={v.id}
              locked={enforcedPremium && !premium}
              onUnlocked={() => { void checkPaid(); }}
              card={{
                car: `${v.year} ${makeDisplay} ${modelDisplay}`.trim(),
                meta: v.mileage > 0 ? `About ${(Math.round(v.mileage / 1000) * 1000).toLocaleString("en-GB")} miles` : null,
                value: headlinePrivateText(normaliseReportPricing(r).privateSale, r),
                plate: v.registration,
              }}
            />
          </SectionBoundary>
        )}

        {!locked && (<>
        {/* "Does this sound right?" — optional owner feedback (signed-in owner or guest owner; never on share links). Signal only: never changes pricing. */}
        {!isShared && !valuationUnavailable && (isGuest || (user && (v as any).user_id === user.id)) && (
          <SectionBoundary>
            <ValuationFeedbackCard valuationId={v.id} isGuest={isGuest} />
          </SectionBoundary>
        )}

        {!isShared && (isGuest || (user && (v as any).user_id === user.id)) && !valuationUnavailable && !getSaleFeedback(v.report) && needsSaleFeedbackPrompt({ created_at: (v as any).created_at, private_value: (v as any).private_value, report: v.report }) && <SoldItBanner valuationId={v.id} hidden={soldReported} />}
        {isGuest && <GuestSavePrompt valuationId={v.id} />}
        <div id="r-details" className="scroll-mt-44" />
        {/* Honest analysis — max 2 bullets, punchy */}
        {(() => {
          const bullets = r.honestAnalysis
            .split(/(?<=[.!?])\s+/)
            .map(s => s.trim())
            .filter(Boolean)
            .slice(0, 2);
          return (
            <CollapsibleSection
              title="Honest Analysis"
              icon={Sparkles}
              preview={bullets[0]}
            >
              <ul className="space-y-2">
                {bullets.map((b, i) => (
                  <li key={i} className="flex gap-2.5 text-sm leading-snug text-foreground/90">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </CollapsibleSection>
          );
        })()}


        {/* Transparency: how the number was built, from stored figures only */}
        {(() => {
          const ex = explainValuation(r, { year: v.year, mileage: v.mileage });
          if (!ex) return null;
          const teaser = locked
            ? { ...ex, comps: ex.comps.slice(0, FREE_TEASER_COMPS), adjustments: [], steps: ex.steps.slice(0, 2) }
            : ex;
          return (
            <>
              <CollapsibleSection title="How we value your car" icon={Calculator} preview="Comparables, mileage and age corrections, and adjustments in plain English">
                <HowWeValue ex={teaser} />
              </CollapsibleSection>
            </>
          );
        })()}

        {/* Per-photo AI feedback — our moat made visible */}
        {!locked && r.photoInsights && r.photoInsights.length > 0 && v.photo_urls.length > 0 && (
          <PhotoFeedback insights={r.photoInsights} photoUrls={v.photo_urls} onSelectPhoto={setActivePhoto} onOpenLightbox={setLightboxIndex} />
        )}

        {/* What If Simulator — toggle fixable issues to see the upside */}
        {!valuationUnavailable && !isShared && !locked && r.photoInsights && r.photoInsights.length > 0 && (
          <WhatIfSimulator
            insights={r.photoInsights}
            privateSale={normaliseReportPricing(r).privateSale}
            range={displayPrivateRange(r).text}
            recommendedAskingPrice={
              r.recommendedAskingPrice ||
              r.recommendations?.recommendedAskingPrice ||
              r.recommendations.listingPrice
            }
            negotiationBuffer={r.negotiationBuffer || r.recommendations?.negotiationBuffer}
          />
        )}


        {!valuationUnavailable && (
          <CollapsibleSection
            title="Market Positioning"
            icon={TrendingUp}
            preview={r.marketPositioning}
          >
            <p className="text-sm leading-relaxed text-foreground/90">{r.marketPositioning}</p>
          </CollapsibleSection>
        )}





        {/* Strengths + Watch Points — collapsible */}
        {!valuationUnavailable && (() => {
          const latestMot = r.motHistory?.[0];
          const currentAdvisories = latestMot?.advisories ?? [];
          return (
            <>
              <CollapsibleSection
                title="Strengths"
                icon={Star}
                badge={
                  <span className="text-[11px] font-medium text-primary bg-primary/10 border border-primary/30 rounded-full px-2 py-0.5">
                    {r.strengths.length}
                  </span>
                }
                preview={r.strengths[0]}
              >
                <ul className="space-y-2">
                  {r.strengths.map(s => (
                    <li key={s} className="flex gap-2.5 text-sm leading-snug">
                      <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" /> {s}
                    </li>
                  ))}
                </ul>
              </CollapsibleSection>

              <CollapsibleSection
                title="Watch Points"
                icon={AlertTriangle}
                defaultOpen={currentAdvisories.length >= 3 || !!r.motHistory?.some((m: any) => m.result === "Fail")}
                badge={
                  currentAdvisories.length > 0 ? (
                    <span className="text-[11px] font-medium text-amber-400 bg-amber-400/10 border border-amber-400/30 rounded-full px-2 py-0.5">
                      {currentAdvisories.length}
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium text-emerald-400 bg-emerald-400/10 border border-emerald-400/30 rounded-full px-2 py-0.5">
                      Clean
                    </span>
                  )
                }
                preview={currentAdvisories.length > 0 ? currentAdvisories[0] : "No advisories on the latest MOT"}
              >
                {currentAdvisories.length === 0 ? (
                  <div className="flex items-start gap-2.5 text-sm leading-snug">
                    <Check className="h-4 w-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                    <span className="text-emerald-300">No advisories on the latest MOT</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-[11px] text-muted-foreground">These are from the most recent MOT only</p>
                    <ul className="space-y-2">
                      {currentAdvisories.map((a, i) => (
                        <li key={i} className="flex gap-2.5 text-sm leading-snug">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 mt-2 flex-shrink-0" /> {a}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CollapsibleSection>
            </>
          );
        })()}



        {/* Previously Rectified Advisories */}
        {r.motHistory && r.motHistory.length > 1 && (() => {
          const currentSet = new Set((r.motHistory[0]?.advisories ?? []).map(a => a.toLowerCase()));
          const oldAdvisories = Array.from(new Set(
            r.motHistory.slice(1).flatMap((m: any) => m.advisories ?? [])
              .filter((a: string) => !currentSet.has(a.toLowerCase()))
          ));
          if (oldAdvisories.length === 0) return null;
          return (
            <section className="mb-6 animate-fade-in-up">
              <button
                onClick={() => setShowOldAdvisories(s => !s)}
                className="w-full flex items-center justify-between gap-3 rounded-2xl border border-border/50 bg-card/50 px-5 py-4 text-left hover:bg-card/70 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <h2 className="text-sm font-semibold text-muted-foreground">Previously rectified advisories</h2>
                  <span className="text-[11px] text-muted-foreground bg-muted/40 border border-border/40 rounded-full px-2 py-0.5">{oldAdvisories.length}</span>
                </div>
                <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", showOldAdvisories && "rotate-180")} />
              </button>
              {showOldAdvisories && (
                <div className="mt-2 rounded-2xl border border-border/50 bg-card/50 p-5">
                  <p className="text-[11px] text-muted-foreground mb-3">These advisories appeared on earlier MOTs and are no longer present — likely fixed before the latest test.</p>
                  <ul className="space-y-2">
                    {oldAdvisories.map((a, i) => (
                      <li key={i} className="flex gap-2.5 text-sm leading-snug text-muted-foreground">
                        <Check className="h-4 w-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                        <span>{a}</span>
                        <span className="text-[11px] text-emerald-400/80 ml-auto shrink-0">Fixed on latest MOT</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })()}

        {/* Recommendations (seller view only) */}
        {!valuationUnavailable && !locked && !sellerHidden && (
          <CollapsibleSection
            title="Seller Recommendations"
            icon={Megaphone}
            preview={`Where to sell, what to highlight, what to prepare`}
            badge={
              <span className="text-[11px] font-medium text-muted-foreground bg-muted/40 border border-border/40 rounded-full px-2 py-0.5">
                3 guides
              </span>
            }
          >
            <div className="grid md:grid-cols-2 gap-6">
              <RecBlock title="Where to sell" items={r.recommendations.whereToSell} />
              <RecBlock title="What to highlight" items={r.recommendations.highlights} />
              <RecBlock title="Documents to prepare" items={r.recommendations.documents} />
            </div>
          </CollapsibleSection>
        )}

        <div id="r-mot" className="scroll-mt-44" />
        {/* MOT history */}
        {motHistorySection}

        {/* Affiliate: full vehicle history check via carVertical (plain link, disclosure beside it). Free, paid and shared views. */}
        {!valuationUnavailable && <HistoryCheckButton registration={v.registration} placement={isShared ? "shared" : "report"} title={reportIntent === "buying" ? HISTORY_TITLE_BUYING : undefined} />}

        {/* Sale feedback: placed after the detail sections (end of the reading flow) so it does not interrupt the report; real sale prices power /accuracy */}
        {!isShared && (isGuest || (user && (v as any).user_id === user.id)) && !valuationUnavailable && (
          <SectionBoundary>
            <SaleFeedbackCard valuationId={v.id} onSaved={() => setSoldReported(true)} />
          </SectionBoundary>
        )}

        {isGuest && <div className="mt-6"><GuestMarketingConsent /></div>}

        <div id="r-ownership" className="scroll-mt-44" />
        {!locked && (
          <SectionBoundary>
            <VehicleInsights
              report={r}
              vehicle={{ make: v.make, model: v.model, year: v.year, mileage: v.mileage, mot_expiry: v.mot_expiry, service_notes: (v as any).service_notes ?? null }}
              isShared={isShared}
            />
          </SectionBoundary>
        )}

        {isGuest && !reportPaid && (
          <div id="advert" className="scroll-mt-44">
            <GuestSavePrompt
              valuationId={v.id}
              variant="inline"
              reason="Create a free account to write your advert from this report, track your car's value and tell us what it sold for. Your report comes with you."
            />
          </div>
        )}

        {!valuationUnavailable && !isShared && !locked && !sellerHidden && (!isGuest || (reportPaid && !!peekGuestToken())) && (
          <div id="advert" className="scroll-mt-44">
            <AdvertCreator
              onAdvert={onAdvert}
              guestToken={isGuest ? peekGuestToken() : null}
              valuationId={v.id}
              vehicle={{ make: v.make, model: v.model, year: v.year, mileage: v.mileage, registration: v.registration, mot_expiry: v.mot_expiry }}
              report={{
                recommendations: { listingPrice: r.recommendations.listingPrice, highlights: r.recommendations.highlights },
                conditionScore: r.conditionScore,
                conditionLabel: r.conditionLabel,
                honestAnalysis: r.honestAnalysis,
                strengths: r.strengths,
              }}
              initialAdvert={(r as any).advert ?? null}
            />
          </div>
        )}

        </>)}

        <footer className="mt-12 pt-6 border-t border-border/40">
          <div className="text-xs text-muted-foreground font-semibold mb-2">Legal</div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Sources: {marketSourceLabel}, DVSA MOT history, AI photo analysis. Estimates are for guidance only — not financial advice or a guaranteed sale price. Always verify vehicle history and MOT independently before transacting.
          </p>
        </footer>
        </div>
        {!locked && (
        <aside className="hidden lg:block">
          <ReportNav variant="sidebar" sections={navSections} active={navActive} />
        </aside>
        )}
        </div>
        )}
      </main>
      {/* Sticky mobile CTA */}
      <div className="sm:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {locked && !valuationUnavailable ? (
          <Button asChild variant="hero" size="lg" className="w-full min-h-[48px]">
            <a href="#report-checkout" onClick={() => track("offer_click")}>{REPORT_CTA}</a>
          </Button>
        ) : isShared ? (
          <Button asChild variant="hero" size="lg" className="w-full min-h-[48px]">
            <Link to="/">Value your own car free</Link>
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" size="icon" className="h-12 w-12 shrink-0" onClick={downloadPdf} aria-label="Download PDF"><Download className="h-4 w-4" aria-hidden /></Button>
            <Button variant="outline" size="lg" className="flex-1 min-h-[48px] px-3" onClick={share}><Share2 className="h-4 w-4" aria-hidden /> Share</Button>
            {isGuest ? (
              <Button asChild variant="hero" size="lg" className="flex-1 min-h-[48px] px-3"><Link to="/auth?mode=signup" onClick={() => setReturnTo(`/valuation/${v.id}`)}>Save report</Link></Button>
            ) : sellerHidden ? (
              <Button variant="hero" size="lg" className="flex-1 min-h-[48px] px-3" onClick={downloadPdf}><Download className="h-4 w-4" aria-hidden /> Buyer PDF</Button>
            ) : !valuationUnavailable && (
              <Button asChild variant="hero" size="lg" className="flex-1 min-h-[48px] px-3"><a href={premiumView ? "#p-advert" : "#advert"}><Megaphone className="h-4 w-4" aria-hidden /> Write advert</a></Button>
            )}
          </div>
        )}
      </div>
      <Footer />

      {/* Fullscreen photo lightbox */}
      {lightboxIndex !== null && v && (
        <div
          className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center"
          onClick={() => setLightboxIndex(null)}
        >
          {/* Close */}
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            className="absolute top-4 right-4 z-10 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center transition-colors"
            aria-label="Close fullscreen photo"
          >
            <X className="h-5 w-5 text-white" />
          </button>

          {/* Prev */}
          {lightboxIndex > 0 && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setLightboxIndex(lightboxIndex - 1); }}
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center transition-colors"
              aria-label="Previous photo"
            >
              <ChevronLeft className="h-5 w-5 text-white" />
            </button>
          )}

          {/* Next */}
          {lightboxIndex < v.photo_urls.length - 1 && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setLightboxIndex(lightboxIndex + 1); }}
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-10 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center transition-colors"
              aria-label="Next photo"
            >
              <ChevronRight className="h-5 w-5 text-white" />
            </button>
          )}

          {/* Image */}
          <img
            src={v.photo_urls[lightboxIndex]}
            alt={`${v.make} ${v.model} photo ${lightboxIndex + 1}`}
            className="max-h-[85vh] max-w-[92vw] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />

          {/* Counter */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs  text-white/70 bg-black/40 backdrop-blur-sm rounded-full px-3 py-1">
            {lightboxIndex + 1} / {v.photo_urls.length}
          </div>
        </div>
      )}
    </div>
  );
}
