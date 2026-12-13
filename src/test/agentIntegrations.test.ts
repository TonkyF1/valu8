import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import { toValuationDetail, toValuationListItem, type McpValuationRow } from "@/lib/mcp/valuation";
import { getRouteMeta } from "@/data/routeMeta";

const row: McpValuationRow = {
  id: "2ff70698-bf28-4ec3-8a7b-7e06f414930c",
  make: "Ford",
  model: "Fiesta",
  year: 2014,
  mileage: 68000,
  registration: "AB14CDE",
  mot_expiry: "2027-04-01",
  private_value: 2700,
  condition_score: 7.2,
  created_at: "2026-12-01T10:00:00.000Z",
  report: {
    values: { privateSale: 2700, dealerTradeIn: 2100, dealerRetail: 3900 },
    priceRange: { low: 2200, high: 3700, mid: 2700, rule: "old-range-1" },
    recommendedAskingPrice: 2995,
    negotiationBuffer: 200,
    motHistory: [{
      date: "2026-04-02",
      result: "Pass",
      mileage: 67500,
      expiryDate: "2027-04-01",
      advisories: ["Front tyre worn close to legal limit"],
    }],
  },
};

describe("OAuth return paths", () => {
  it("preserves a same-origin consent path, query and fragment", () => {
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc#review"))
      .toBe("/.lovable/oauth/consent?authorization_id=abc#review");
  });

  it.each(["//outside.invalid/path", "/\\outside.invalid/", "https://outside.invalid", "/safe\u0000bad"])(
    "rejects an unsafe return path: %s",
    (value) => expect(oauthReturnPath(value)).toBe("/"),
  );

  it("uses the validated return path for password, email and Google sign-in", () => {
    const source = readFileSync("src/pages/Auth.tsx", "utf8");
    expect(source.match(/emailRedirectTo: new URL\(postAuthPath\(\), window\.location\.origin\)\.href/g)).toHaveLength(2);
    expect(source).toContain("redirect_uri: nextPath ? new URL(nextPath, window.location.origin).href : window.location.origin");
    expect(source).toContain("navigate(postAuthPath())");
  });
});

describe("valuation integration output", () => {
  it("uses the same displayed private-sale range as the report", () => {
    expect(toValuationListItem(row).privateSale).toEqual({
      estimatedValueGbp: 2700,
      rangeGbp: { low: 2200, high: 3700 },
      valuationUnavailable: false,
    });
  });

  it("includes the free MOT summary without exposing paid report fields", () => {
    const detail = toValuationDetail(row);
    expect(detail.mot).toEqual({
      expiryDate: "2027-04-01",
      recordedTests: 1,
      latestTest: {
        date: "2026-04-02",
        result: "Pass",
        mileageMiles: 67500,
        advisories: ["Front tyre worn close to legal limit"],
      },
    });
    const serialized = JSON.stringify(detail);
    expect(serialized).not.toContain("dealerTradeIn");
    expect(serialized).not.toContain("dealerRetail");
    expect(serialized).not.toContain("recommendedAskingPrice");
    expect(serialized).not.toContain("negotiationBuffer");
  });
});

describe("agent integration registration", () => {
  it("keeps the consent page out of search indexes and registers its app route", () => {
    expect(getRouteMeta("/.lovable/oauth/consent")).toMatchObject({ noindex: true, inSitemap: false });
    expect(readFileSync("src/App.tsx", "utf8")).toContain('<Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />');
  });
});
