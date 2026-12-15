/** Every promise on the £2.99 offer has a matching section in the paid report, with an honest fallback when evidence is thin. */
import { beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PremiumView, DEFAULT_DOCUMENTS, buyerSpots, PREMIUM_SECTIONS } from "@/components/report/PremiumView";
import { ADVERTS_ARE_ASKING, AFTER_PAY, MONEY_BACK, PREMIUM_INCLUDES, PREMIUM_INCLUDES_BUYING, advertsTick, unlockLine } from "@/components/tesla/premium";
import { REPORT_ADDS, REPORT_ADDS_BUYING } from "@/components/ReportCheckout";
import { CheckoutIntro } from "@/components/tesla/CheckoutParts";
import { downloadPremiumPdf } from "@/lib/pdfPremium";
import type { ValuationReport } from "@/lib/valuation";

vi.mock("@/lib/analytics", async (orig) => ({ ...(await orig() as object), ev: vi.fn() }));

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

const base = {
  values: { privateSale: 7700, dealerTradeIn: 6400, dealerRetail: 9100 },
  valueRange: { privateSaleLow: 7500, privateSaleHigh: 7900 },
  marketConfidence: "Medium", conditionScore: 0, conditionLabel: "", motHistory: [], motSource: "dvsa",
  comparableListings: [], strengths: [], watchPoints: [],
  recommendations: { recommendedAskingPrice: 7950, listingPrice: 7950, documents: [], highlights: [], whereToSell: [] }, marketPositioning: "",
} as unknown as ValuationReport;
const rich = {
  ...base,
  comparableListings: [
    { price: 7995, mileage: 41000, year: 2018, source: "Private UK advert (Valu8 data)" },
    { price: 8250, mileage: 39500, year: 2018, trim: "Titanium", source: "Dealer UK advert (Valu8 data)" },
    { price: 0, mileage: 1, year: 2018 },
  ],
  strengths: ["Six MOT passes in a row"], watchPoints: ["Two advisories for tyre wear on the latest MOT"],
  motHistory: [{ date: "2026-06-01", result: "Pass", mileage: 42000, advisories: [], failures: [] }],
} as unknown as ValuationReport;
const car = { id: "7c1f6a0e-2b1d-4c53-9a0f-1d2e3f4a5b6c", make: "Ford", model: "Fiesta", year: 2018, mileage: 42000, registration: "AB18CDE", photo_urls: [], created_at: "2026-12-10T10:00:00Z" };

const view = (r: ValuationReport, intent: "selling" | "buying", advertsTotal?: number | null) => render(
  <MemoryRouter>
    <PremiumView v={car} r={r} title="2018 Ford Fiesta" intent={intent} onIntent={() => undefined} tier="Medium" motExpired={null}
      movers={null} confidence={null} onPdf={() => undefined} onSelectPhoto={() => undefined} onOpenLightbox={() => undefined} advertsTotal={advertsTotal} />
  </MemoryRouter>,
);

describe("offer copy says only what the report holds", () => {
  it("one list per view, used by every placement", () => {
    expect(REPORT_ADDS).toBe(PREMIUM_INCLUDES);
    expect(REPORT_ADDS_BUYING).toBe(PREMIUM_INCLUDES_BUYING);
    const pricing = readFileSync("src/pages/Pricing.tsx", "utf8");
    expect(pricing).toContain("PREMIUM_INCLUDES_BUYING");
    expect(pricing).not.toMatch(/Full seller report|negotiation buffer|shareable report/);
    for (const f of ["src/pages/Pricing.tsx", "src/components/Footer.tsx", "src/components/Layout.tsx", "src/data/routeMeta.ts", "src/data/carValueContent.ts", "src/data/guides.ts", "src/data/staticPageContent.ts"]) expect(readFileSync(f, "utf8"), f).not.toContain("Full seller report");
  });
  it("never promises the whole advert list or sold prices", () => {
    expect(advertsTick(1091)).toBe("The closest matches from the 1,091 UK adverts we checked");
    expect(advertsTick(null)).toBe("The closest UK adverts we compared it with");
    const all = [...PREMIUM_INCLUDES, ...PREMIUM_INCLUDES_BUYING, advertsTick(240), unlockLine("buying"), unlockLine("selling"), AFTER_PAY].join(" ");
    expect(all).not.toMatch(/sold for|sold price|sale price|guarantee|accurate to|\d+% accura/i);
    expect(ADVERTS_ARE_ASKING).toMatch(/asking prices from adverts, not sold prices/);
    const co = readFileSync("src/components/ReportCheckout.tsx", "utf8");
    expect(co).not.toMatch(/12 similar cars|First line visible/);
    // No countdowns or fake urgency anywhere in the offer.
    for (const f of ["src/components/ReportCheckout.tsx", "src/components/tesla/CheckoutParts.tsx", "src/components/tesla/premium.ts", "src/pages/Pricing.tsx"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/countdown|only \d+ left|offer ends|limited time|hurry/i);
    }
  });
  it("the checkout says what unlocks, what happens next and the refund promise", () => {
    render(<CheckoutIntro car={{ name: "2018 Ford Fiesta", registration: "AB18CDE" }} intent="buying" />);
    expect(screen.getByTestId("checkout-unlocks").textContent).toBe(unlockLine("buying"));
    cleanup();
    const co = readFileSync("src/components/ReportCheckout.tsx", "utf8");
    expect(co).toContain('data-testid="after-pay"');
    expect(co).toContain('data-testid="money-back"');
    expect(MONEY_BACK).toBe("Not useful? Email us within 14 days for a full refund.");
    // The refund promise matches the published terms.
    expect(readFileSync("src/pages/Terms.tsx", "utf8")).toMatch(/within 14 days of buying for a full refund/);
  });
});

describe("the paid report delivers each promise, or says why it can't", () => {
  it("seller: lists the closest adverts as asking prices, with the total they came from", () => {
    view(rich, "selling", 240);
    const table = screen.getByTestId("premium-comps");
    expect(table.querySelectorAll("tbody tr")).toHaveLength(2); // the £0 row is dropped
    expect(table.textContent).toContain("Asking price");
    expect(table.textContent).toContain("Private advert");
    expect(table.textContent).toContain("Dealer advert");
    expect(screen.getByTestId("premium-comps-total").textContent).toContain("240 UK adverts");
    expect(screen.getByTestId("premium-comps-note").textContent).toBe(ADVERTS_ARE_ASKING);
    expect(screen.getByRole("heading", { name: "The 2 closest UK adverts we compared" })).toBeTruthy();
    expect(screen.getByTestId("premium-view").textContent).not.toMatch(/sold for|recently sold/i);
    cleanup();
  });
  it("no close adverts: an honest note instead of a missing or made-up section", () => {
    view(base, "selling", null);
    expect(screen.queryByTestId("premium-comps")).toBeNull();
    expect(screen.getByTestId("premium-comps-none").textContent).toMatch(/didn't find adverts close enough.*never show made-up adverts or sold prices/);
    cleanup();
    view(base, "buying", 37);
    expect(screen.getByTestId("premium-comps-none").textContent).toContain("worked out from 37 UK adverts, but none were close enough");
    cleanup();
  });
  it("seller: shows what a buyer will spot, from the report's own points only", () => {
    view(rich, "selling");
    expect(screen.getByTestId("spot-watch").textContent).toContain("Two advisories for tyre wear on the latest MOT");
    expect(screen.getByTestId("spot-strengths").textContent).toContain("Six MOT passes in a row");
    expect(screen.getByTestId("premium-view").textContent).toContain("No photos were added, so visible condition isn't assessed");
    cleanup();
    view(base, "selling");
    expect(screen.getByRole("heading", { name: "What a buyer will spot" })).toBeTruthy();
    expect(screen.getByTestId("premium-view").textContent).toContain("Nothing stood out from the records we hold for this car.");
    cleanup();
    expect(buyerSpots({ watchPoints: ["a", "", null as any], strengths: undefined as any })).toEqual({ watch: ["a"], strengths: [] });
  });
  it("buyer: plan, asking price check and checklist; no seller-only section", () => {
    view(rich, "buying");
    expect(screen.getByTestId("plan-opening").textContent).toMatch(/£\d/);
    expect(screen.getByTestId("plan-range").textContent).toMatch(/£\d.*£\d/);
    expect(screen.getByTestId("report-asking")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "What a buyer will spot" })).toBeNull();
    cleanup();
  });
  it("seller: plan figures, and the documents list never comes up empty", () => {
    view(base, "selling");
    expect(screen.getByTestId("plan-advertise").textContent).toMatch(/£\d/);
    expect(screen.getByTestId("plan-lowest").textContent).toMatch(/£\d/);
    for (const d of DEFAULT_DOCUMENTS) expect(screen.getByTestId("premium-view").textContent).toContain(d);
    cleanup();
  });
  it("no advisories on the latest MOT: says so instead of leaving repair costs blank", () => {
    view(rich, "selling");
    expect(screen.getByTestId("premium-no-advisories").textContent).toContain("no advisories");
    cleanup();
  });
  it("the PDF download is reachable on every screen size", () => {
    const src = readFileSync("src/pages/Report.tsx", "utf8");
    expect(src).toContain('onPdf={downloadPdf}');
    expect(src).toContain('aria-label="Download PDF"');
  });
  it("section nav matches what is rendered", () => {
    expect(PREMIUM_SECTIONS.map((s) => s.id)).toContain("p-spot");
    view(rich, "selling");
    for (const id of ["p-price", "p-plan", "p-why", "p-comps", "p-spot", "p-mot", "p-mileage", "p-running", "p-checklist"]) expect(document.getElementById(id), id).toBeTruthy();
    cleanup();
  });
});

describe("the Premium PDF carries the same labelling", () => {
  it("adverts are asking prices, with the total; and an honest line when there are none", async () => {
    pdfText.length = 0;
    await downloadPremiumPdf(car, rich, { intent: "selling", advertsTotal: 240 });
    const t = pdfText.join("\n");
    expect(t).toContain("THE 2 CLOSEST UK ADVERTS WE COMPARED");
    expect(t).toContain("ASKING PRICE");
    expect(t).toContain("worked out from 240 UK adverts");
    expect(t).toContain("not sold prices");
    expect(t).toContain("A buyer will spot: Two advisories for tyre wear on the latest MOT");
    expect(t).toContain(`Have ready: ${DEFAULT_DOCUMENTS[0]}`);
    pdfText.length = 0;
    await downloadPremiumPdf(car, base, { intent: "buying" });
    expect(pdfText.join("\n")).toMatch(/didn't find adverts close enough.*never show made-up adverts or sold prices/);
  });
});
