// carVertical at the "I'm Buying" choice (30 Nov 2026): compact strip under the buying/selling switch in the details step.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { render, fireEvent } from "@testing-library/react";
import { HistoryCheckButton, historyCheckHref, HISTORY_CHECK_DISCLOSURE, HISTORY_CHECK_COUPON_LINE } from "@/components/report/HistoryCheckButton";

const ev = vi.fn();
vi.mock("@/lib/analytics", () => ({ ev: (...a: unknown[]) => ev(...a) }));
const flow = readFileSync("src/components/tesla/TeslaFlow.tsx", "utf8");

describe("buying_select placement", () => {
  beforeEach(() => ev.mockClear());

  it("link carries sub1=valu8, sub2=buying_select and the reg as sub3", () => {
    expect(historyCheckHref("ab12 cde", "buying_select")).toBe(
      "https://www.carvertical.deal/4BZC6ZM/5DKLH2/?uid=22&source_id=AFF&sub1=valu8&sub2=buying_select&sub3=AB12CDE");
  });

  it("inline strip: logo, sponsored link, coupon line and disclosure; click logs the placement only", () => {
    const { getByRole, getByTestId, getByAltText } = render(<HistoryCheckButton variant="inline" registration="AB12 CDE" placement="buying_select" />);
    expect(getByTestId("history-check").getAttribute("data-variant")).toBe("inline");
    expect(getByAltText("carVertical")).toBeTruthy();
    const a = getByRole("link", { name: /Check history/ });
    expect(a.getAttribute("href")).toContain("&sub2=buying_select&sub3=AB12CDE");
    expect(a.getAttribute("rel")).toBe("sponsored noopener");
    expect(a.getAttribute("target")).toBe("_blank");
    expect(getByTestId("history-check").textContent).toContain(HISTORY_CHECK_COUPON_LINE);
    expect(getByTestId("history-check-disclosure").textContent).toBe(HISTORY_CHECK_DISCLOSURE);
    a.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(a);
    expect(ev).toHaveBeenCalledWith("history_check_click", { placement: "buying_select" });
    expect(JSON.stringify(ev.mock.calls)).not.toContain("AB12");
  });

  it("no reg: no sub3, generic label", () => {
    const { getByRole } = render(<HistoryCheckButton variant="inline" placement="buying_select" />);
    const a = getByRole("link", { name: /History check/ });
    expect(a.getAttribute("href")).not.toContain("sub3");
  });

  it("sits right under the details-step switch, only when buying", () => {
    const sw = flow.indexOf('<IntentSwitch size="sm" where="details" />');
    const strip = flow.indexOf('placement="buying_select"');
    expect(sw).toBeGreaterThan(0);
    expect(strip).toBeGreaterThan(sw);
    expect(flow.slice(sw, strip)).toMatch(/intent === "buying" && \(\s*<div data-testid="buying-select-cv">\s*<HistoryCheckButton variant="inline"/);
    // within the same .t8-intent block (before the fact grid)
    expect(strip).toBeLessThan(flow.indexOf('className="t8-factgrid'));
  });

  it("keeps the existing placements (result buyer card above Premium, seller line, nothing extra on the result)", () => {
    expect(flow).toContain('placement="home_result_buying"');
    expect(flow).toContain('placement="home_result"');
    expect((flow.match(/placement="buying_select"/g) ?? []).length).toBe(1);
    // the buying_select strip lives in the details section, which only renders before the result
    expect(stripAt(flow)).toBeGreaterThan(flow.indexOf("{hasCar && lookup && !refined && ("));
  });
});
const stripAt = (s: string) => s.indexOf('placement="buying_select"');
