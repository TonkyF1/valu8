import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";

const api = vi.hoisted(() => ({
  status: vi.fn(), submit: vi.fn(), proofUploaded: vi.fn(), notSold: vi.fn(), credits: vi.fn(), redeem: vi.fn(),
}));
vi.mock("@/lib/soldIt", async (orig) => ({ ...(await orig<typeof import("@/lib/soldIt")>()), soldItApi: api, uploadProof: vi.fn(async () => undefined) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn(async () => ({ data: null })) } } }));

import { SaleFeedbackCard } from "@/components/SaleFeedbackCard";
import { FreeCreditOffer } from "@/components/FreeCreditOffer";
import { SoldItBanner } from "@/components/SoldItBanner";
import { SoldItNudge } from "@/components/SoldItNudge";
import { SaleProofQueue } from "@/components/admin/SaleProofQueue";
import { accuracyLine, checkProofFile, SOLD_IT_TERMS } from "@/lib/soldIt";

beforeEach(() => { Object.values(api).forEach((f) => f.mockReset()); localStorage.clear(); });

describe("Sold it? card", () => {
  it("asks for price, month and buyer, never shows our estimate before the answer", async () => {
    api.status.mockResolvedValue({ report: null, credit: null });
    render(<SaleFeedbackCard valuationId="v1" />);
    expect(await screen.findByText("Sold it?")).toBeTruthy();
    expect(screen.getByText("Tell us what you got. Get your next Premium Report free.")).toBeTruthy();
    for (const c of ["Private buyer", "Dealer", "Part-exchange", "Buying service"]) expect(screen.getByRole("button", { name: c })).toBeTruthy();
    expect(screen.getByText(SOLD_IT_TERMS)).toBeTruthy();
    expect(screen.queryByText(/We estimated/)).toBeNull();
  });

  it("needs a buyer type, then shows the thank-you with the accuracy line and status", async () => {
    api.status.mockResolvedValue({ report: null, credit: null });
    api.submit.mockResolvedValue({ status: "checking", accuracyPct: -4.1, estimate: 8600, basis: "private", upload: null, notEligibleReason: null });
    const onSaved = vi.fn();
    render(<SaleFeedbackCard valuationId="v1" onSaved={onSaved} />);
    fireEvent.change(await screen.findByLabelText("Sale price in pounds"), { target: { value: "8,250" } });
    fireEvent.click(screen.getByTestId("sold-it-submit"));
    expect((await screen.findByRole("alert")).textContent).toBe("Choose who bought it");
    fireEvent.click(screen.getByRole("button", { name: "Private buyer" }));
    fireEvent.click(screen.getByTestId("sold-it-submit"));
    expect(await screen.findByText("Thank you.")).toBeTruthy();
    expect(screen.getByText("You sold for £8,250. We estimated £8,600, so we were 4% out.")).toBeTruthy();
    expect(screen.getByTestId("sold-it-status").textContent).toMatch(/checking the sale/);
    expect(api.submit).toHaveBeenCalledWith("v1", { salePrice: "8,250", soldOn: null, soldTo: "private", proofType: null });
    expect(onSaved).toHaveBeenCalled();
  });

  it("shows the credit date once verified, and asks for proof when needed", async () => {
    api.status.mockResolvedValue({ report: { status: "verified", salePrice: 8250, soldOn: null, soldTo: "private", estimate: 8600, accuracyPct: -4.1, proofReceived: true, notEligibleReason: null }, credit: { expiresAt: "2027-12-16T12:00:00Z" } });
    const { unmount } = render(<SaleFeedbackCard valuationId="v1" />);
    expect((await screen.findByTestId("sold-it-status")).textContent).toBe("Verified. Your next Premium Report is free until 16 December 2027.");
    unmount();
    api.status.mockResolvedValue({ report: { status: "needs_proof", salePrice: 8250, soldOn: null, soldTo: "dealer", estimate: null, accuracyPct: null, proofReceived: false, notEligibleReason: null }, credit: null });
    render(<SaleFeedbackCard valuationId="v1" />);
    expect(await screen.findByRole("button", { name: "Add proof" })).toBeTruthy();
  });
});

describe("free credit at checkout", () => {
  it("renders nothing without a credit", async () => {
    api.credits.mockResolvedValue({ credit: null });
    const { container } = render(<FreeCreditOffer valuationId="v2" />);
    await waitFor(() => expect(api.credits).toHaveBeenCalled());
    expect(container.innerHTML).toBe("");
  });
  it("uses the credit on this car", async () => {
    api.credits.mockResolvedValue({ credit: { expiresAt: "2027-12-16T12:00:00Z" } });
    api.redeem.mockResolvedValue({ ok: true });
    const onUnlocked = vi.fn();
    render(<FreeCreditOffer valuationId="v2" onUnlocked={onUnlocked} />);
    fireEvent.click(await screen.findByRole("button", { name: "Use it on this car" }));
    await waitFor(() => expect(onUnlocked).toHaveBeenCalled());
    expect(api.redeem).toHaveBeenCalledWith("v2");
  });
});

describe("prompts", () => {
  it("banner shows only when nothing is reported, and Not yet dismisses it", async () => {
    api.status.mockResolvedValue({ report: null, credit: null });
    api.notSold.mockResolvedValue({ ok: true });
    render(<SoldItBanner valuationId="v3" />);
    expect(await screen.findByText("Still yours?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Not yet" }));
    expect(screen.queryByText("Still yours?")).toBeNull();
    expect(localStorage.getItem("valu8_sold_banner_dismissed_v3")).toBe("1");
  });
  it("dashboard nudge links to the card", () => {
    render(<MemoryRouter><SoldItNudge valuationId="v4" model="Golf" /></MemoryRouter>);
    expect(screen.getByText("Sold your Golf?")).toBeTruthy();
    expect(screen.getByTestId("sold-it-nudge").getAttribute("href")).toBe("/valuation/v4#sale-feedback");
  });
  it("admin can't verify without a proof to look at", () => {
    const row = { valuation_id: "v5", car: "2018 Volkswagen Golf", mileage: 52000, sale_price: 9100, sold_on: "2026-12-01", sold_to: "dealer" as const,
      estimate_at_time: 9000, estimate_basis: "trade" as const, flags: [], status: "needs_proof", not_eligible_reason: null, proofUrl: null,
      proof_uploaded_at: null, proof_deleted_at: null, created_at: "2026-12-10T10:00:00Z", accuracyPct: 1.1 };
    render(<MemoryRouter><SaleProofQueue initial={{ rows: [row], accuracy: { verified: { count: 0, medianAbsPct: null }, selfReported: { count: 1, medianAbsPct: 4.2 } } }} /></MemoryRouter>);
    expect((screen.getByRole("button", { name: "Verify" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("helpers and copy rules", () => {
  it("accuracy line and proof checks", () => {
    expect(accuracyLine(8600, 8600, 0)).toBe("You sold for £8,600. We estimated £8,600, so we were right on it.");
    expect(accuracyLine(8600, null, null)).toBeNull();
    expect(checkProofFile(new File(["x"], "a.html", { type: "text/html" }))).toMatch(/photo/);
    expect(checkProofFile(new File(["x"], "a.jpg", { type: "image/jpeg" }))).toBeNull();
  });
  it("no accuracy claims; refund line untouched; contact is hello@valu8.uk only", () => {
    for (const f of ["src/components/SaleFeedbackCard.tsx", "src/components/SoldItBanner.tsx", "src/components/SoldItNudge.tsx", "src/components/FreeCreditOffer.tsx", "src/lib/soldIt.ts", "supabase/functions/_shared/emailTemplates.ts"]) {
      const s = readFileSync(f, "utf8");
      expect(s).not.toMatch(/most accurate|more accurate|guaranteed (price|value)/i);
      expect((s.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []).map((e) => e.replace(/\.+$/, "")).filter((e) => e !== "hello@valu8.uk")).toEqual([]);
    }
    expect(readFileSync("src/components/tesla/premium.ts", "utf8")).toContain("Not useful? Email us within 14 days for a full refund.");
  });
});
