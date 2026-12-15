import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EvidenceChips, PremiumPreview } from "@/components/tesla/CheckoutParts";
import { evidenceChips, evidenceFromReport } from "@/lib/resultEvidence";
import { MONEY_BACK, PREMIUM_CTA } from "@/components/tesla/premium";

afterEach(cleanup);

describe("result evidence", () => {
  it("reads advert count, MOT tests and stored confidence from the report", () => {
    const e = evidenceFromReport({
      engineVersion: "v2.2-ledger", marketConfidence: "Low",
      expertInsight: { sources: ["Priced from 1,091 comparable UK adverts collected by Valu8, plus our trained pricing model", "19 DVSA MOT records"] },
      motHistory: new Array(19).fill({}),
    });
    expect(e).toEqual({ adverts: 1091, motTests: 19, confidence: "Low" });
    expect(evidenceChips(e).map((c) => c.text)).toEqual(["1,091 UK adverts", "19 DVSA MOT tests", "Low confidence"]);
  });
  it("leaves out anything the report does not state", () => {
    expect(evidenceChips(evidenceFromReport({}))).toEqual([]);
    expect(evidenceFromReport(null)).toEqual({ adverts: null, motTests: null, confidence: null });
    // a confidence level is only trusted from the v2.2 engine
    expect(evidenceFromReport({ marketConfidence: "High" }).confidence).toBeNull();
  });
  it("shows the wide-range note only for low confidence, with a way to refine", () => {
    const onRefine = vi.fn();
    render(<EvidenceChips evidence={{ adverts: 40, motTests: 3, confidence: "Low" }} onRefine={onRefine} />);
    fireEvent.click(screen.getByRole("button", { name: /Add trim or photos/ }));
    expect(onRefine).toHaveBeenCalled();
    cleanup();
    render(<EvidenceChips evidence={{ adverts: 400, motTests: 3, confidence: "High" }} onRefine={onRefine} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("premium preview", () => {
  it("shows fixed placeholders only, the CTA and the exact refund wording", () => {
    const onUnlock = vi.fn();
    render(<PremiumPreview intent="selling" adverts={1091} onUnlock={onUnlock} />);
    fireEvent.click(screen.getByRole("button", { name: PREMIUM_CTA }));
    expect(onUnlock).toHaveBeenCalled();
    const box = screen.getByTestId("price-unlock");
    expect(box.textContent).toContain(MONEY_BACK);
    expect(box.textContent).toContain("£0,000");
    expect(box.textContent).not.toMatch(/£[1-9]\d{0,2},\d{3}/);
    // The report lists the closest few adverts, never all 1,091, so the offer must not promise the full list.
    expect(box.textContent).toContain("The closest matches from the 1,091 UK adverts we checked");
    expect(box.textContent).not.toContain("The 1,091 UK adverts we compared it with");
  });
  it("is wired on the home result with a sticky bar", () => {
    const flow = readFileSync("src/components/tesla/TeslaFlow.tsx", "utf8");
    expect(flow).toContain("<StickyUnlockBar");
    expect(flow).toContain("Condition · {grade.label}");
  });
});
