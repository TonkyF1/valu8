import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...a: any[]) => rpc(...a) } }));
vi.mock("@/lib/posthog", () => ({ posthog: { capture: vi.fn() } }));
const guest = vi.hoisted(() => ({ token: "a".repeat(64) as string | null }));
vi.mock("@/lib/guest", () => ({ peekGuestToken: () => guest.token }));

import { ReportRatingCard } from "@/components/ReportRatingCard";
import { COMMENT_MAX, isLowRating, normaliseRating, validateComment } from "@/lib/reportRating";
import { MONEY_BACK } from "@/components/tesla/premium";

const mk = (eligible: boolean, rating: any = null) => rpc.mockImplementation((fn: string, args: any) =>
  Promise.resolve(fn === "get_report_rating"
    ? { data: { eligible, rating }, error: null }
    : { data: { rating: args.p_rating, comment: args.p_comment }, error: null }));

beforeEach(() => { rpc.mockReset(); guest.token = "a".repeat(64); });

describe("rating helpers", () => {
  it("validates comments", () => {
    expect(validateComment("  ")).toEqual({ ok: true, value: null });
    expect(validateComment(" great ")).toEqual({ ok: true, value: "great" });
    expect(validateComment("x".repeat(COMMENT_MAX + 1)).ok).toBe(false);
  });
  it("parses only real ratings", () => {
    expect(normaliseRating({ rating: 4, comment: "ok" })).toEqual({ rating: 4, comment: "ok" });
    expect(normaliseRating({ rating: 6 })).toBeNull();
    expect(normaliseRating({ rating: "5" })).toBeNull();
    expect(normaliseRating(null)).toBeNull();
  });
  it("treats 1–3 as falling short", () => { expect(isLowRating(3)).toBe(true); expect(isLowRating(4)).toBe(false); });
});

describe("ReportRatingCard", () => {
  it("renders nothing until the server says the report was bought", async () => {
    mk(false);
    const { container } = render(<ReportRatingCard valuationId="v1" isGuest={false} />);
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(container.innerHTML).toBe("");
  });

  it("renders nothing for a guest without a token (cannot prove ownership)", () => {
    guest.token = null;
    const { container } = render(<ReportRatingCard valuationId="v1" isGuest />);
    expect(container.innerHTML).toBe("");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("shows 1–5 as plain numerals: no stars, no counts, no public score", async () => {
    mk(true);
    const { container } = render(<ReportRatingCard valuationId="v1" isGuest={false} />);
    await screen.findByText("Was your report useful?");
    for (const n of [1, 2, 3, 4, 5]) expect(screen.getByRole("button", { name: n + " out of 5" })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/★|☆|⭐|reviews?\b.*\d|\d+ (reviews|ratings)/i);
    expect(container.querySelector("svg")).toBeNull();
    expect(screen.queryByLabelText(/comment/i)).toBeNull(); // quiet until a number is picked
  });

  it("saves the rating and comment through the owner-checked RPC (signed-in: no guest token)", async () => {
    mk(true);
    render(<ReportRatingCard valuationId="v1" isGuest={false} />);
    fireEvent.click(await screen.findByRole("button", { name: "4 out of 5" }));
    fireEvent.change(screen.getByLabelText(/comment/i), { target: { value: "  Clear and fair  " } });
    fireEvent.click(screen.getByTestId("report-rating-submit"));
    await screen.findByTestId("report-rating-done");
    expect(rpc).toHaveBeenCalledWith("submit_report_rating", { p_valuation_id: "v1", p_rating: 4, p_comment: "Clear and fair", p_guest_token: null });
    expect(screen.getByText("Thank you.")).toBeInTheDocument();
  });

  it("sends the guest token for a guest owner", async () => {
    mk(true);
    render(<ReportRatingCard valuationId="v1" isGuest />);
    fireEvent.click(await screen.findByRole("button", { name: "5 out of 5" }));
    fireEvent.click(screen.getByTestId("report-rating-submit"));
    await screen.findByTestId("report-rating-done");
    expect(rpc).toHaveBeenCalledWith("submit_report_rating", expect.objectContaining({ p_rating: 5, p_comment: null, p_guest_token: "a".repeat(64) }));
  });

  it("shows the earlier rating on return, with Edit", async () => {
    mk(true, { rating: 2, comment: "meh" });
    render(<ReportRatingCard valuationId="v1" isGuest={false} />);
    await screen.findByTestId("report-rating-done");
    expect(screen.getByText("Edit")).toBeInTheDocument();
  });

  it("shows an error and keeps the form when saving fails", async () => {
    rpc.mockImplementation((fn: string) => Promise.resolve(fn === "get_report_rating" ? { data: { eligible: true, rating: null }, error: null } : { data: null, error: { message: "x" } }));
    render(<ReportRatingCard valuationId="v1" isGuest={false} />);
    fireEvent.click(await screen.findByRole("button", { name: "3 out of 5" }));
    fireEvent.click(screen.getByTestId("report-rating-submit"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save that");
    expect(screen.queryByTestId("report-rating-done")).toBeNull();
  });

  it("low ratings get an apology and the exact refund promise; high ratings do not", async () => {
    mk(true, { rating: 2, comment: null });
    const a = render(<ReportRatingCard valuationId="v1" isGuest={false} />);
    expect(await screen.findByTestId("report-rating-sorry")).toHaveTextContent(MONEY_BACK);
    a.unmount();
    mk(true, { rating: 5, comment: null });
    render(<ReportRatingCard valuationId="v1" isGuest={false} />);
    await screen.findByTestId("report-rating-done");
    expect(screen.queryByTestId("report-rating-sorry")).toBeNull();
  });

  it("shows no Trustpilot link until a profile URL is configured, then shows the SAME link to every rating (no review gating)", async () => {
    mk(true, { rating: 5, comment: null });
    const a = render(<ReportRatingCard valuationId="v1" isGuest={false} trustpilotUrl="" />);
    await screen.findByTestId("report-rating-done");
    expect(screen.queryByTestId("report-rating-public")).toBeNull();
    a.unmount();
    for (const rating of [1, 3, 5]) {
      mk(true, { rating, comment: null });
      const r = render(<ReportRatingCard valuationId="v1" isGuest={false} trustpilotUrl="https://www.trustpilot.com/evaluate/valu8.uk" />);
      const p = await screen.findByTestId("report-rating-public");
      expect(p.querySelector("a")).toHaveAttribute("href", "https://www.trustpilot.com/evaluate/valu8.uk");
      r.unmount();
    }
  });
});

describe("migration 20261217090000_report_ratings", () => {
  const sql = readFileSync("supabase/migrations/20261217090000_report_ratings.sql", "utf8");
  it("enables RLS and gives anon and the public nothing on either table", () => {
    expect(sql).toMatch(/ALTER TABLE public\.report_ratings ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/REVOKE ALL ON public\.report_ratings FROM PUBLIC, anon, authenticated/);
    expect(sql).toMatch(/ALTER TABLE public\.review_ask_optouts ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/REVOKE ALL ON public\.review_ask_optouts FROM PUBLIC, anon, authenticated/);
    expect(sql).not.toMatch(/GRANT[^;]*report_ratings[^;]*\bTO\b[^;]*\banon\b/);
    expect(sql).not.toMatch(/TO (anon|public)\b[^;]*USING/i);
  });
  it("only admins can read; the only direct insert is the owner of a paid report", () => {
    const policies = [...sql.matchAll(/CREATE POLICY "([^"]+)" ON public\.report_ratings\s+FOR (\w+) TO (\w+)/g)].map((m) => m.slice(1, 4));
    expect(policies).toEqual([["Admins can read report ratings", "SELECT", "authenticated"], ["Owners insert own report rating", "INSERT", "authenticated"]]);
    expect(sql).toMatch(/has_role\(auth\.uid\(\), 'admin'\)/);
    const ins = sql.slice(sql.indexOf('"Owners insert own report rating"'), sql.indexOf("-- True when a paid"));
    expect(ins).toMatch(/user_id = auth\.uid\(\)/);
    expect(ins).toMatch(/v\.user_id = auth\.uid\(\)/);
    expect(ins).toMatch(/report_purchases/);
    expect(ins).toMatch(/status = 'paid'/);
  });
  it("the RPC re-checks ownership and purchase and limits rating 1–5 and comment length", () => {
    expect(sql).toMatch(/rating smallint NOT NULL CHECK \(rating BETWEEN 1 AND 5\)/);
    expect(sql).toMatch(/char_length\(comment\) <= 1000/);
    const fn = sql.slice(sql.indexOf("FUNCTION public.submit_report_rating"), sql.indexOf("FUNCTION public.get_report_rating"));
    expect(fn).toMatch(/valuation_feedback_owner\(p_valuation_id, p_guest_token\)/);
    expect(fn).toMatch(/report_is_purchased\(p_valuation_id\)/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.submit_report_rating\(uuid, integer, text, text\) FROM PUBLIC/);
  });
});

describe("wiring", () => {
  const report = readFileSync("src/pages/Report.tsx", "utf8");
  it("shows the card only on bought, owned, non-shared Premium reports", () => {
    const line = report.split("\n").find((l) => l.includes("<ReportRatingCard")) ?? "";
    expect(line).toBeTruthy();
    const block = report.slice(report.indexOf("Private \"Was your report useful?\""), report.indexOf("<ReportRatingCard"));
    expect(block).toMatch(/!isShared && reportPaid && paidVia === "purchase"/);
    expect(block).toMatch(/isGuest \|\| \(user && \(v as any\)\.user_id === user\.id\)/);
  });
  it("leaves Marketing's files alone", () => {
    const src = readFileSync("src/components/ReportRatingCard.tsx", "utf8");
    expect(src).not.toMatch(/routeMeta|carValueContent|MODEL_PRICES|ShareResult/);
  });
  it("keeps the refund wording exactly", () => {
    expect(MONEY_BACK).toBe("Not useful? Email us within 14 days for a full refund.");
  });
});
