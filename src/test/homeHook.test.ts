import { describe, expect, it } from "vitest";
import { HOME_FIGURES, HOME_MAKES, HOME_REFUND_LINE, HOME_STATS, SAMPLE, homeMakeHref, roundDownThousands } from "@/data/homeHook";
import { MONEY_BACK } from "@/components/tesla/premium";
import { staticPageBodyHtml } from "@/data/staticPageContent";
import { MAKE_PAGES } from "@/data/makePages";

describe("homepage hook sections", () => {
  it("uses the exact refund line", () => {
    expect(HOME_REFUND_LINE).toBe(MONEY_BACK);
    expect(HOME_REFUND_LINE).toBe("Not useful? Email us within 14 days for a full refund.");
  });
  it("rounds live figures down, never up", () => {
    expect(roundDownThousands(151174)).toBe("151,000+");
    expect(HOME_FIGURES[0].value).toBe(roundDownThousands(HOME_STATS.advertsTotal));
  });
  it("labels the sample as an example with ordered, real-looking ranges", () => {
    expect(SAMPLE.title.startsWith("Example: ")).toBe(true);
    const [t, p, d] = SAMPLE.rows;
    expect(t.hi).toBeLessThan(d.lo);
    expect(p.lo).toBeLessThan(p.hi);
    expect(p.tier).toBe("Free");
    expect(SAMPLE.comps).toBeGreaterThan(0);
  });
  it("links only to real make hubs", () => {
    const real = new Set(MAKE_PAGES.map((m) => m.path));
    for (const m of HOME_MAKES) expect(real.has(homeMakeHref(m))).toBe(true);
  });
  it("prerenders the new sections with one H1", () => {
    const html = staticPageBodyHtml("/")!;
    expect(html.match(/<h1>/g)?.length).toBe(1);
    for (const h of ["Sample valuation", "Why trust Valu8", "Car values by make"]) expect(html).toContain(`<h2>${h}</h2>`);
    for (const href of ["/value/ford", "/value/volkswagen", "/value/bmw", "/trade"]) expect(html).toContain(`href="${href}"`);
    expect(html).toContain("151,000+");
    expect(html).toContain("ZC283979");
    expect(html).toMatch(/no email/i);
    expect(html).not.toMatch(/partner/i);
    expect(html).not.toMatch(/★|stars?\b|reviews?\b/i);
  });
});
