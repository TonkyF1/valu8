/** Commercial-readiness regressions: the refund route, advert text on every paid surface, and the promised selling tips. */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PremiumView } from "@/components/report/PremiumView";
import { AdvertCreator } from "@/components/AdvertCreator";
import { MONEY_BACK, PREMIUM_INCLUDES, REFUND_EMAIL, REFUND_HOW, REFUND_TIMING, refundMailto } from "@/components/tesla/premium";
import { DEFAULT_DOCUMENTS, DEFAULT_HIGHLIGHTS, DEFAULT_WHERE_TO_SELL, reportAdvert, sellerTips } from "@/lib/premiumPlan";
import { CONTACT_EMAIL } from "@/lib/site";
import { downloadPremiumPdf } from "@/lib/pdfPremium";
import { accountAdvertAllowed, advertAccess, advertUserText, conditionKnown, savedAdvert, type AdvertRequest } from "../../supabase/functions/_shared/advertRequest";
import type { ValuationReport } from "@/lib/valuation";

const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/lib/posthog", () => ({ posthog: { capture: vi.fn() } }));
vi.mock("@/lib/analytics", async (orig) => ({ ...(await orig() as object), ev: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn(), loading: vi.fn() } }));

const pdfText: string[] = [];
vi.mock("jspdf", () => {
  class FakeDoc {
    internal = { pageSize: { getWidth: () => 595, getHeight: () => 842 } };
    constructor() {
      return new Proxy(this, {
        get(t, p) {
          if (p in t) return (t as any)[p];
          if (p === "text") return (s: string | string[]) => { pdfText.push(...(Array.isArray(s) ? s : [s])); };
          if (p === "splitTextToSize") return (s: string) => [s];
          if (p === "getTextWidth") return (s: string) => s.length * 5;
          if (p === "getNumberOfPages") return () => 1;
          return () => undefined;
        },
      });
    }
  }
  return { default: FakeDoc };
});
beforeAll(() => {
  (URL as any).createObjectURL = () => "blob:x";
  (URL as any).revokeObjectURL = () => undefined;
  HTMLAnchorElement.prototype.click = () => undefined;
});
beforeEach(() => { invoke.mockReset(); pdfText.length = 0; cleanup(); });

const base = {
  values: { privateSale: 7700, dealerTradeIn: 6400, dealerRetail: 9100 },
  valueRange: { privateSaleLow: 7500, privateSaleHigh: 7900 },
  marketConfidence: "Medium", conditionScore: 0, conditionLabel: "", motHistory: [], motSource: "dvsa",
  comparableListings: [], strengths: [], watchPoints: [],
  recommendations: { recommendedAskingPrice: 7950, listingPrice: 7950, documents: [], highlights: [], whereToSell: [] }, marketPositioning: "",
} as unknown as ValuationReport;
const ADVERTS = { short: "2018 Ford Fiesta, 42,000 miles. £7,950.", medium: "I'm selling my 2018 Ford Fiesta.\n42,000 miles, MOT until June.\nViewings welcome.", full: "Full advert text." };
const car = { id: "7c1f6a0e-2b1d-4c53-9a0f-1d2e3f4a5b6c", make: "Ford", model: "Fiesta", year: 2018, mileage: 42000, registration: "AB18 CDE", photo_urls: [], created_at: "2026-12-10T10:00:00Z" };

const view = (o: { r?: ValuationReport; intent?: "selling" | "buying"; isShared?: boolean; openedVia?: "purchase" | "referral" | "admin"; advert?: boolean } = {}) => render(
  <MemoryRouter>
    <PremiumView v={car} r={o.r ?? base} title="2018 Ford Fiesta" intent={o.intent ?? "selling"} onIntent={() => undefined} tier="Medium" motExpired={null}
      movers={null} confidence={null} onPdf={() => undefined} onSelectPhoto={() => undefined} onOpenLightbox={() => undefined}
      isShared={o.isShared} openedVia={o.openedVia} advert={o.advert === false ? undefined : <div data-testid="advert-slot" />} />
  </MemoryRouter>,
);

describe("refund promise: one real route, the same everywhere", () => {
  it("names the published contact address and the details Terms asks for", () => {
    expect(REFUND_EMAIL).toBe(CONTACT_EMAIL);
    expect(REFUND_HOW).toBe(`Email ${CONTACT_EMAIL} within 14 days of buying, with the car's registration or the email address you paid with. You don't need to give a reason.`);
    const terms = readFileSync("src/pages/Terms.tsx", "utf8");
    expect(terms).toMatch(/within 14 days of buying for a full refund\. Include the car's registration or the email address you paid with\. You don't need to give a reason\./);
    expect(terms).toContain(REFUND_TIMING);
    expect(MONEY_BACK).toMatch(/within 14 days for a full refund/);
    // The static (pre-rendered) terms carry the same promise and address.
    expect(readFileSync("src/data/staticPageContent.ts", "utf8")).toMatch(/hello@valu8\.uk<\/a> within 14 days of buying for a full refund/);
  });
  it("the pricing FAQ says how to claim it, not just that it exists", () => {
    const pricing = readFileSync("src/pages/Pricing.tsx", "utf8");
    expect(pricing).toContain('{ q: "Can I get a refund?", a: `Yes. ${REFUND_HOW} ${REFUND_TIMING}` }');
  });
  it("the refund link only opens the buyer's own email app, with the plate in the subject", () => {
    expect(refundMailto("ab18 cde")).toBe(`mailto:${CONTACT_EMAIL}?subject=Refund%20request%3A%20AB18CDE`);
    expect(refundMailto(null)).toBe(`mailto:${CONTACT_EMAIL}?subject=Refund%20request`);
  });
  it("the webhook can trace a refund request: the purchase keeps the plate and the payer's email", () => {
    const src = readFileSync("supabase/functions/stripe-webhook/index.ts", "utf8");
    expect(src).toContain("registration: obj.metadata?.reg ?? null,");
    expect(src).toContain("customer_email: obj.customer_details?.email ?? null,");
  });
  it("a paid report tells its buyer how to get the refund; a referral unlock or a shared link doesn't", () => {
    view({ openedVia: "purchase" });
    const note = screen.getByTestId("premium-refund");
    expect(note.textContent).toContain(`Email ${CONTACT_EMAIL} within 14 days of buying for a full refund`);
    expect(note.querySelector("a")?.getAttribute("href")).toBe(refundMailto(car.registration));
    cleanup();
    view({ openedVia: "referral" });
    expect(screen.queryByTestId("premium-refund")).toBeNull();
    cleanup();
    view({ openedVia: "purchase", isShared: true });
    expect(screen.queryByTestId("premium-refund")).toBeNull();
  });
});

describe("advert text: on every paid seller surface, never made up", () => {
  it("the offer still promises it", () => expect(PREMIUM_INCLUDES).toContain("Advert text ready to post"));

  it("the seller view shows the advert section on the owner's page and on a shared link; the buyer view never does", () => {
    view({});
    expect(document.getElementById("p-advert")).toBeTruthy();
    cleanup();
    view({ isShared: true });
    expect(document.getElementById("p-advert")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Advert text" })).toBeTruthy();
    cleanup();
    view({ intent: "buying" });
    expect(document.getElementById("p-advert")).toBeNull();
    cleanup();
    view({ isShared: true, advert: false });
    expect(document.getElementById("p-advert")).toBeNull();
  });

  it("a shared link keeps the buying / selling switch, so a buyer who paid reaches the buying plan there", () => {
    view({ isShared: true, intent: "buying" });
    expect(screen.getByTestId("plan-opening").textContent).toMatch(/£\d/);
    expect(readFileSync("src/components/report/PremiumView.tsx", "utf8")).not.toContain("{!isShared && <IntentSwitch");
    // The redirect to the shared view keeps ?intent= and ?session_id=.
    expect(readFileSync("src/pages/Report.tsx", "utf8")).toContain("navigate(`/shared/${id}${location.search}${location.hash}`, { replace: true })");
  });

  const props = { valuationId: car.id, vehicle: { make: "Ford", model: "Fiesta", year: 2018, mileage: 42000 }, report: { recommendations: { listingPrice: 7950, highlights: [] }, conditionScore: 0, conditionLabel: "", honestAnalysis: "", strengths: [] } };

  it("link view with an advert already kept: shows it to copy, with no rewrite or save", () => {
    render(<AdvertCreator {...props} linkView initialAdvert={{ adverts: ADVERTS, location: "Leeds" }} />);
    expect((screen.getByLabelText("Advert text") as HTMLTextAreaElement).value).toBe(ADVERTS.medium);
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Regenerate/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Save advert/ })).toBeNull();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("link view with none yet: asks the server to write the first one from the stored valuation, sending no figures", async () => {
    invoke.mockResolvedValue({ data: { advert: ADVERTS, location: "", saved: true }, error: null });
    const onAdvert = vi.fn();
    render(<AdvertCreator {...props} linkView guestToken={"a".repeat(64)} onAdvert={onAdvert} />);
    fireEvent.click(screen.getByRole("button", { name: "Write the advert" }));
    await waitFor(() => expect(onAdvert).toHaveBeenCalled());
    expect(invoke).toHaveBeenCalledWith("generate-advert", { body: { valuationId: car.id, linkView: true } });
    expect(screen.queryByLabelText("Your location (optional)")).toBeNull();
    expect(onAdvert.mock.calls[0][0].adverts).toEqual(ADVERTS);
    expect((screen.getByLabelText("Advert text") as HTMLTextAreaElement).value).toBe(ADVERTS.medium);
  });

  it("server rules: unpaid gets nothing, a link viewer never rewrites, only the owning guest can", () => {
    expect(advertAccess({ guestOwner: true, paid: false, hasSaved: false })).toBe("not_paid");
    expect(advertAccess({ guestOwner: false, paid: false, hasSaved: true })).toBe("not_paid");
    expect(advertAccess({ guestOwner: true, paid: true, hasSaved: true })).toBe("owner");
    expect(advertAccess({ guestOwner: false, paid: true, hasSaved: true })).toBe("link_saved");
    expect(advertAccess({ guestOwner: false, paid: true, hasSaved: false })).toBe("link_first");
    const fn = readFileSync("supabase/functions/generate-advert/index.ts", "utf8");
    expect(fn.indexOf('if (access === "not_paid") return json(')).toBeLessThan(fn.indexOf("advertRequestFromValuation(row, access"));
    expect(fn.indexOf('if (access === "link_saved") return json(')).toBeLessThan(fn.indexOf("const aiStart = Date.now();"));
    expect(fn).toContain("if (already) return json({ advert: already.adverts, location: already.location, saved: true });");
    // The no-account paths never take figures from the browser.
    expect(fn).toContain("const built = advertRequestFromValuation(row, access");
  });

  it("signed-in callers: own valuation only, paid while the paywall is on; admins anywhere; checked before the AI call", () => {
    const on = { paywallOn: true, isAdmin: false };
    expect(accountAdvertAllowed({ ...on, isOwner: true, paid: true })).toBe(true);
    expect(accountAdvertAllowed({ ...on, isOwner: true, paid: false })).toBe(false);
    expect(accountAdvertAllowed({ ...on, isOwner: false, paid: true })).toBe(false);
    expect(accountAdvertAllowed({ isOwner: true, paid: false, isAdmin: false, paywallOn: false })).toBe(true);
    expect(accountAdvertAllowed({ isOwner: false, paid: false, isAdmin: false, paywallOn: false })).toBe(false);
    expect(accountAdvertAllowed({ isOwner: false, paid: false, isAdmin: true, paywallOn: true })).toBe(true);
    const fn = readFileSync("supabase/functions/generate-advert/index.ts", "utf8");
    const ai = fn.indexOf("const aiStart = Date.now();");
    expect(fn.indexOf("if (!accountAdvertAllowed({ isOwner, isAdmin, paid, paywallOn })) {")).toBeGreaterThan(0);
    expect(fn.indexOf("if (!accountAdvertAllowed({ isOwner, isAdmin, paid, paywallOn })) {")).toBeLessThan(ai);
    // Every path to the AI passes one of the two access checks: there is exactly one AI call, after both.
    expect(fn.match(/await fetch\(/g)).toHaveLength(1);
    expect(fn.indexOf('if (access === "not_paid")')).toBeLessThan(ai);
    // A link viewer's words never reach the kept advert.
    expect(fn).toContain('advertRequestFromValuation(row, access === "owner" ? raw?.location : undefined)');
    expect(fn).toContain('location: guestValuation.firstOnly ? "" : cleanLocation(raw?.location) ?? ""');
    // The signed-in page sends the valuation it is writing for.
    expect(readFileSync("src/components/AdvertCreator.tsx", "utf8")).toMatch(/: \{\n\s+valuationId,\n\s+make: vehicle\.make,/);
  });

  it("an advertising failure can't fail or stall the payment handler", () => {
    const wh = readFileSync("supabase/functions/stripe-webhook/index.ts", "utf8");
    expect(wh).toContain("} catch { /* advertising only: never fails the webhook */ }");
    expect(wh.indexOf('from("report_purchases").upsert')).toBeLessThan(wh.indexOf("await sendMetaPurchase({"));
    expect(readFileSync("supabase/functions/_shared/metaCapi.ts", "utf8")).toContain("signal: AbortSignal.timeout(5000),");
  });

  it("reads back only a real kept advert", () => {
    expect(savedAdvert({ advert: { adverts: ADVERTS, location: "Leeds" } })).toMatchObject({ adverts: ADVERTS, location: "Leeds" });
    expect(savedAdvert({ advert: { adverts: { short: " ", medium: "", full: "" } } })).toBeNull();
    expect(savedAdvert({})).toBeNull();
    expect(reportAdvert({ advert: { adverts: ADVERTS } })).toEqual(ADVERTS);
    expect(reportAdvert({ advert: {} })).toBeNull();
  });

  it("the writer is never handed a condition the valuation doesn't have", () => {
    const req: AdvertRequest = { make: "Ford", model: "Fiesta", year: 2018, mileage: 42000, price: 7950, conditionScore: 0, conditionLabel: "Not scored", honestAnalysis: "", strengths: [], highlights: [] };
    expect(conditionKnown(req)).toBe(false);
    const none = advertUserText(req);
    expect(none).toContain("Condition: not assessed (no photos were checked). Do not describe or rate the car's condition.");
    expect(none).not.toMatch(/\d\/10/);
    expect(none).toContain("- none provided. Do not invent any.");
    expect(none).toContain("MOT expiry: not provided");
    const scored = advertUserText({ ...req, conditionScore: 8, conditionLabel: "Good", strengths: ["Full history"], motExpiry: "2027-03-01" });
    expect(scored).toContain("Condition: Good (8/10)");
    expect(scored).toContain("- Full history");
    expect(readFileSync("supabase/functions/generate-advert/index.ts", "utf8")).toContain('never state or imply a condition rating that was not given');
  });

  it("the seller PDF carries the kept advert word for word, or says it isn't written yet; the buyer PDF has none", async () => {
    await downloadPremiumPdf(car, base, { intent: "selling", advert: ADVERTS });
    let t = pdfText.join("\n");
    expect(t).toContain("YOUR ADVERT TEXT");
    for (const line of ADVERTS.medium.split("\n")) expect(t).toContain(line);
    expect(t).not.toContain("Not written yet");
    pdfText.length = 0;
    await downloadPremiumPdf(car, base, { intent: "selling", advert: null });
    t = pdfText.join("\n");
    expect(t).toContain("YOUR ADVERT TEXT");
    expect(t).toMatch(/Not written yet\. Open the Advert section of your online report/);
    pdfText.length = 0;
    await downloadPremiumPdf(car, base, { intent: "buying", advert: ADVERTS });
    expect(pdfText.join("\n")).not.toContain("YOUR ADVERT TEXT");
    expect(readFileSync("src/pages/Report.tsx", "utf8")).toContain("advert: reportAdvert(r) }");
  });
});

describe("selling tips: where to sell, what to highlight, documents — none ever missing", () => {
  it("uses the report's own lists first, then its strengths, then a general list", () => {
    expect(sellerTips(base)).toEqual({ highlight: DEFAULT_HIGHLIGHTS, documents: DEFAULT_DOCUMENTS, whereToSell: DEFAULT_WHERE_TO_SELL });
    expect(sellerTips({ ...base, strengths: ["Six MOT passes in a row"] } as ValuationReport).highlight).toEqual(["Six MOT passes in a row"]);
    const own = { ...base, recommendations: { ...base.recommendations, highlights: ["Low miles"], documents: ["V5C"], whereToSell: ["Auto Trader"] } } as ValuationReport;
    expect(sellerTips(own)).toEqual({ highlight: ["Low miles"], documents: ["V5C"], whereToSell: ["Auto Trader"] });
    // The general lists make no claim about this particular car.
    expect([...DEFAULT_HIGHLIGHTS, ...DEFAULT_WHERE_TO_SELL].join(" ")).not.toMatch(/excellent|full service history|one owner|low mileage|£\d/i);
  });
  it("the report and the PDF show all three for a report with empty lists", async () => {
    view({});
    const text = screen.getByTestId("premium-view").textContent ?? "";
    for (const h of ["What to highlight", "Documents to have ready", "Where to sell"]) expect(text).toContain(h);
    for (const x of [...DEFAULT_HIGHLIGHTS, ...DEFAULT_DOCUMENTS, ...DEFAULT_WHERE_TO_SELL]) expect(text).toContain(x);
    await downloadPremiumPdf(car, base, { intent: "selling" });
    const t = pdfText.join("\n");
    expect(t).toContain(`Highlight: ${DEFAULT_HIGHLIGHTS[0]}`);
    expect(t).toContain(`Have ready: ${DEFAULT_DOCUMENTS[0]}`);
  });
  it("the PDF says so when the latest MOT has no advisories, instead of leaving repair costs out", async () => {
    const r = { ...base, motHistory: [{ date: "2026-06-01", result: "Pass", mileage: 42000, advisories: [], failures: [] }] } as unknown as ValuationReport;
    await downloadPremiumPdf(car, r, { intent: "selling" });
    expect(pdfText.join("\n")).toContain("The latest MOT has no advisories, so there are no repair costs to estimate.");
  });
});
