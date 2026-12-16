import { describe, expect, it, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PriceUnlock } from "@/components/tesla/CheckoutParts";
import { PREMIUM_CTA, MONEY_BACK } from "@/components/tesla/premium";
import { EMAIL_VALUATION_CONSENT, EmailValuationBox } from "@/components/EmailValuationBox";
import { CHECKOUT_SESSION_ID_RE, reusableSession } from "../../supabase/functions/_shared/checkoutReuse";
import { INTERNAL_USER_IDS, QA_SOURCES, markInternalSession, sourceCategory } from "@/lib/funnel";
import { VALUE_INDEX_DESCRIPTION, VALUE_INDEX_TITLE } from "@/data/valuePages";
import { getRouteMeta as routeMeta } from "@/data/routeMeta";

const read = (f: string) => readFileSync(f, "utf8");
afterEach(cleanup);

describe("conv-1 SEO", () => {
  it("/value hub and homepage meta", () => {
    expect(VALUE_INDEX_TITLE).toBe("How much is my car worth? Free valuation & UK prices | Valu8");
    expect(VALUE_INDEX_TITLE.length).toBeLessThanOrEqual(60);
    expect(VALUE_INDEX_DESCRIPTION).toMatch(/^Free car valuation by reg, plus typical UK asking prices by year for the \d+ most-advertised used car models\. See what your car is worth to sell\.$/);
    expect(VALUE_INDEX_DESCRIPTION.length).toBeLessThanOrEqual(155);
    const home = "Free car valuation online by reg, no email or sign-up needed: a UK private-sale price, official MOT history and similar adverts. Buying? Check an advert.";
    expect(routeMeta("/").description).toBe(home);
    expect(routeMeta("/").title).toBe("Free Car Valuation, No Email | Value My Car UK | Valu8");
    expect(read("index.html").split(home).length - 1).toBe(3);
  });
});

describe("conv-1 phone unlock under the price", () => {
  it("shows the CTA with placeholder teasers only", () => {
    const onUnlock = vi.fn();
    render(<PriceUnlock intent="selling" where="home" onUnlock={onUnlock} />);
    fireEvent.click(screen.getByRole("button", { name: PREMIUM_CTA }));
    expect(onUnlock).toHaveBeenCalled();
    const box = screen.getByTestId("price-unlock");
    expect(box.textContent).toContain(MONEY_BACK);
    // Only the fixed placeholder figure, never a real price.
    expect(box.textContent).toContain("£0,000");
    expect(box.textContent).not.toMatch(/£[1-9]\d{0,2},\d{3}/);
  });
  it("is wired under the price on the homepage result and the report", () => {
    expect(read("src/components/tesla/TeslaFlow.tsx")).toMatch(/<PremiumPreview intent=\{intent\}/);
    expect(read("src/pages/Report.tsx")).toMatch(/<PriceUnlock intent=\{reportIntent\} where="report"/);
    expect(read("src/components/ReportCheckout.tsx")).toContain("window.addEventListener(OPEN_CHECKOUT_EVENT, openSheet)");
    expect(read("src/styles/tesla.css")).toMatch(/@media \(max-width:767px\)\{\s*\.v8-pu\{display:block/);
  });
});

describe("conv-1 checkout sheet", () => {
  it("wallets come before the card form, includes are folded below", () => {
    const co = read("src/components/ReportCheckout.tsx");
    const form = co.slice(co.indexOf("<form onSubmit={onSubmit}"));
    expect(form.indexOf("<ExpressCheckoutElement")).toBeLessThan(form.indexOf("<PaymentElement"));
    expect(form.indexOf("<ExpressCheckoutElement")).toBeLessThan(form.indexOf('data-testid="money-back"'));
    expect(co).toContain("after={<CheckoutIncludes intent={intent} />}");
    expect(read("src/components/tesla/TeslaFlow.tsx")).toContain("after={<CheckoutIncludes intent={intent} />}");
    expect(read("src/components/tesla/CheckoutParts.tsx")).toMatch(/<details className="t8-wi t8-wi-fold"/);
  });
});

describe("conv-1 checkout session reuse", () => {
  const now = 1_800_000_000;
  const s = { object: "checkout.session", id: "cs_live_abcdefghijk", status: "open", client_secret: "cs_live_x_secret_y", client_reference_id: "v1", metadata: { kind: "full_report", intent: "selling" }, expires_at: now + 3600 };
  it("reuses only an open session for the same valuation and view", () => {
    expect(reusableSession(s, "v1", "selling", now)).toBe(true);
    expect(reusableSession({ ...s, status: "expired" }, "v1", "selling", now)).toBe(false);
    expect(reusableSession({ ...s, status: "complete" }, "v1", "selling", now)).toBe(false);
    expect(reusableSession(s, "v2", "selling", now)).toBe(false);
    expect(reusableSession(s, "v1", "buying", now)).toBe(false);
    expect(reusableSession({ ...s, expires_at: now + 60 }, "v1", "selling", now)).toBe(false);
    expect(reusableSession({ ...s, client_secret: null }, "v1", "selling", now)).toBe(false);
    expect(CHECKOUT_SESSION_ID_RE.test("cs_live_abcdefghijk")).toBe(true);
    expect(CHECKOUT_SESSION_ID_RE.test("cs_live_abc/../x")).toBe(false);
  });
  it("client sends the previous session id, except on Try again", () => {
    const co = read("src/components/ReportCheckout.tsx");
    expect(co).toContain("createCheckoutSession(valuationId, intent, attempt === 0)");
    expect(read("src/lib/checkoutPrefetch.ts")).toContain("reuse ? rememberedCheckoutSession(valuationId, intent)");
    const fn = read("supabase/functions/create-checkout-session/index.ts");
    expect(fn).toContain("reusableSession(prev, valuationId, intent)");
    expect(fn.indexOf("alreadyPaid: true")).toBeLessThan(fn.indexOf("const reuseId"));
  });
});

describe("conv-1 email me this valuation", () => {
  it("needs an address and a ticked consent box before anything is sent", async () => {
    render(<EmailValuationBox valuationId="00000000-0000-4000-8000-000000000000" isGuest />);
    const consent = screen.getByTestId("email-valuation-consent") as HTMLInputElement;
    expect(consent.checked).toBe(false);
    expect(screen.getByText(EMAIL_VALUATION_CONSENT, { exact: false })).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("you@example.com"), { target: { value: "a@b.co" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
  it("server requires consent and ownership, and respects suppressions", () => {
    const fn = read("supabase/functions/email-valuation/index.ts");
    expect(fn).toContain("b?.consent !== true");
    expect(fn).toContain("email_suppressions");
    expect(fn).toContain("Only the person who made this valuation can email it.");
    expect(fn).toContain("unsubUrl(");
    expect(read("supabase/config.toml")).toContain("[functions.email-valuation]");
  });
});

describe("conv-1 test traffic filtering", () => {
  it("QA sources and Tony's account are marked as tests", () => {
    expect(QA_SOURCES.has("v8qa") && QA_SOURCES.has("qa_test")).toBe(true);
    expect(sourceCategory("?utm_source=qa_test", "")).toBe("qa");
    expect(INTERNAL_USER_IDS.has("143decbf-1de0-445c-a610-e8375b2a771b")).toBe(true);
    expect(markInternalSession("someone-else")).toBe(false);
    expect(markInternalSession("143decbf-1de0-445c-a610-e8375b2a771b")).toBe(true);
  });
  it("views exclude v8qa, qa_test, qa_session and Tony's valuations", () => {
    const sql = read("supabase/migrations/20261129120000_exclude_test_traffic.sql");
    expect(sql).toMatch(/create or replace view public\.funnel_daily[\s\S]*'v8qa', 'qa_test'/);
    expect(sql).toMatch(/create or replace view public\.site_sessions[\s\S]*event = 'qa_session'/);
    expect(sql).toMatch(/create or replace view public\.valuations_real[\s\S]*143decbf-1de0-445c-a610-e8375b2a771b/);
  });
});
