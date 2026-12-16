import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import {
  parseReviewAskMode, reviewAskWindow, reviewAskDecision, REVIEW_ASK_AFTER_DAYS, REVIEW_ASK_MAX_AGE_DAYS, REVIEW_ASK_TEMPLATE,
} from "../../supabase/functions/_shared/reviewAsk";
import { buildReviewAskEmail } from "../../supabase/functions/_shared/emailTemplates";
import { FROM, REPLY_TO, makeUnsubToken, readUnsubToken, unsubUrl } from "../../supabase/functions/_shared/email";

const dispatch = readFileSync("supabase/functions/email-dispatch/index.ts", "utf8");

describe("review-ask switch (REVIEW_ASK_EMAILS) defaults OFF", () => {
  it("is off unless exactly 'on' or 'dry_run'", () => {
    for (const v of [undefined, null, "", "off", "OFF", "true", "1", "yes", "enabled", "onn", " no "]) expect(parseReviewAskMode(v as any)).toBe("off");
    expect(parseReviewAskMode("on")).toBe("on");
    expect(parseReviewAskMode(" ON ")).toBe("on");
    expect(parseReviewAskMode("dry_run")).toBe("dry_run");
  });
  it("off returns before any database query or send in email-dispatch", () => {
    const fn = dispatch.slice(dispatch.indexOf("async function runReviewAsks"), dispatch.indexOf("Deno.serve"));
    const off = fn.indexOf('if (mode === "off") return');
    expect(off).toBeGreaterThan(0);
    for (const needle of ['admin.from("report_purchases")', "sendEmail(", 'admin.from("email_log")']) expect(fn.indexOf(needle)).toBeGreaterThan(off);
    expect(fn).toMatch(/Deno\.env\.get\("REVIEW_ASK_EMAILS"\)/);
  });
  it("dry_run never sends or logs", () => {
    const fn = dispatch.slice(dispatch.indexOf("async function runReviewAsks"), dispatch.indexOf("Deno.serve"));
    expect(fn.indexOf('mode === "dry_run"')).toBeLessThan(fn.indexOf("sendEmail("));
    expect(fn.indexOf('mode === "dry_run"')).toBeLessThan(fn.indexOf('insert({ template: REVIEW_ASK_TEMPLATE'));
  });
  it("only runs from the existing daily followups cron, after the follow-ups, and never breaks them", () => {
    expect(dispatch).toMatch(/const reviewAsks = await runReviewAsks\(\)\.catch/);
    expect(dispatch.indexOf("runFollowups();")).toBeLessThan(dispatch.indexOf("await runReviewAsks()"));
  });
  it("only looks at live paid purchases", () => {
    expect(dispatch).toMatch(/\.eq\("status", "paid"\)\.eq\("livemode", true\)/);
  });
});

describe("timing and eligibility", () => {
  it("asks 3 days after, never for purchases older than 10 days", () => {
    expect(REVIEW_ASK_AFTER_DAYS).toBe(3);
    const now = Date.parse("2026-12-20T12:00:00Z");
    const w = reviewAskWindow(now);
    expect(w.to).toBe("2026-12-17T12:00:00.000Z");
    expect(w.from).toBe(new Date(now - REVIEW_ASK_MAX_AGE_DAYS * 86400_000).toISOString());
  });
  const ok = { to: "a@b.co", rated: false, suppressed: false, optedOut: false, alreadyAsked: false, mailedThisRun: false };
  it("sends once per customer and respects every opt-out", () => {
    expect(reviewAskDecision(ok)).toEqual({ send: true });
    expect(reviewAskDecision({ ...ok, to: null })).toEqual({ send: false, reason: "no_email" });
    expect(reviewAskDecision({ ...ok, rated: true })).toEqual({ send: false, reason: "already_rated" });
    expect(reviewAskDecision({ ...ok, suppressed: true })).toEqual({ send: false, reason: "suppressed" });
    expect(reviewAskDecision({ ...ok, optedOut: true })).toEqual({ send: false, reason: "opted_out" });
    expect(reviewAskDecision({ ...ok, alreadyAsked: true })).toEqual({ send: false, reason: "already_asked" });
    expect(reviewAskDecision({ ...ok, mailedThisRun: true })).toEqual({ send: false, reason: "duplicate_in_run" });
  });
  it("the once-per-customer check is by recipient address, not by report", () => {
    expect(dispatch).toMatch(/eq\("template", REVIEW_ASK_TEMPLATE\)\.eq\("recipient", to\)/);
    expect(REVIEW_ASK_TEMPLATE).toBe("review-ask");
  });
});

describe("email", () => {
  beforeAll(() => { (globalThis as any).Deno = { env: { get: (k: string) => (k === "EMAIL_UNSUB_SECRET" ? "test-secret" : undefined) } }; });
  const item = { id: "e4e01756-511a-445b-bc0f-cff1dc999c28", make: "MINI", model: "Cooper", year: 2017, mileage: 82167, registration: "HJ67 VLL" };
  const m = buildReviewAskEmail(item, { unsubscribe: "https://valu8.uk/unsubscribe?token=GLOBAL", optOut: "https://valu8.uk/unsubscribe?token=REVIEWS" });

  it("is sent from reports@notify.valu8.uk with Reply-To hello@valu8.uk", () => {
    expect(FROM).toBe("Valu8 <reports@notify.valu8.uk>");
    expect(REPLY_TO).toBe("hello@valu8.uk");
    expect(readFileSync("supabase/functions/_shared/email.ts", "utf8")).toMatch(/reply_to: REPLY_TO/);
    expect(dispatch).toMatch(/await sendEmail\(\{ to: to!, subject: m\.subject/); // the shared Resend sender
  });
  it("asks 'Was your Valu8 report useful?' with one rate button to the report", () => {
    expect(m.subject).toBe("Was your Valu8 report useful?");
    expect(m.html).toContain("Was your Valu8 report useful?");
    expect(m.html).toContain("https://valu8.uk/valuation/" + item.id + "?utm_source=email&amp;utm_medium=email&amp;utm_campaign=review_ask#rate");
    expect(m.text).toContain("Rate your report: https://valu8.uk/valuation/" + item.id);
  });
  it("carries the global unsubscribe AND a 'Don't ask me again' link", () => {
    for (const s of [m.html, m.text]) { expect(s).toContain("token=GLOBAL"); expect(s).toContain("token=REVIEWS"); }
    expect(m.html).toContain("Don't ask me again".replace("'", "&#39;"));
    expect(m.text).toContain("Don't ask me again");
  });
  it("is neutral: no incentive, no fake stars or counts, no public-review steering, no refund line", () => {
    for (const s of [m.html, m.text]) {
      expect(s).not.toMatch(/★|☆|⭐|trustpilot|discount|free|prize|refund|5-star|five-star/i);
      expect(s).not.toMatch(/\d+ (reviews|ratings|customers)/i);
    }
  });
  it("the 'don't ask again' token is scoped and cannot be forged from a plain unsubscribe token", async () => {
    const scoped = await readUnsubToken(await makeUnsubToken({ e: "A@B.co", u: "u1", s: "reviews" }));
    expect(scoped).toMatchObject({ e: "a@b.co", s: "reviews" });
    const plain = await readUnsubToken(await makeUnsubToken({ e: "a@b.co" }));
    expect(plain?.s).toBeUndefined();
    const tok = await makeUnsubToken({ e: "a@b.co" });
    const [body, sig] = tok.split(".");
    const forged = btoa(JSON.stringify({ e: "a@b.co", s: "reviews" })).replace(/=+$/, "") + "." + sig;
    expect(await readUnsubToken(forged)).toBeNull();
    expect(body).toBeTruthy();
    expect(unsubUrl("t")).toBe("https://valu8.uk/unsubscribe?token=t");
  });
  it("email-unsubscribe keeps a review opt-out separate from the global suppression list", () => {
    const src = readFileSync("supabase/functions/email-unsubscribe/index.ts", "utf8");
    const block = src.slice(src.indexOf('p.s === "reviews"'), src.indexOf('from("email_suppressions")'));
    expect(block).toMatch(/review_ask_optouts/);
    expect(block).not.toMatch(/email_suppressions|profiles|guest_marketing_consents/);
  });
});
