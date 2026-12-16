// Valu8 — client for the "Sold it?" incentive (sale-report edge function). A verified sale earns one free
// Premium Report credit for the owner's next car. Ownership is the signed-in user or this browser's guest token.
import { supabase } from "@/integrations/supabase/client";
import { peekGuestToken } from "@/lib/guest";
import type { SoldTo } from "@/lib/saleFeedback";

export type SoldItStatus = "verified" | "checking" | "needs_proof" | "not_eligible" | "rejected";
export type NotEligibleReason = "trader" | "car_already_rewarded" | "yearly_cap" | "no_owner";

export interface SaleReportView {
  status: SoldItStatus; salePrice: number; soldOn: string | null; soldTo: SoldTo; estimate: number | null;
  accuracyPct: number | null; proofReceived: boolean; notEligibleReason: NotEligibleReason | null;
}
export interface CreditView { expiresAt: string; redeemed?: boolean }
export interface SubmitResult {
  status: SoldItStatus; accuracyPct: number | null; estimate: number | null; basis: "private" | "trade";
  upload: { path: string; token: string } | null; notEligibleReason: NotEligibleReason | null;
}

/** Shown next to the offer wherever it appears (significant conditions sit beside a "free" claim). */
export const SOLD_IT_TERMS = "One per car. Free once we've verified the sale. Credit lasts 12 months.";
export const PROOF_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf";
export const PROOF_MAX_BYTES = 8 * 1024 * 1024;

export const NOT_ELIGIBLE_COPY: Record<NotEligibleReason, string> = {
  trader: "Thanks. Free reports are for private sellers. Trading cars? Email hello@valu8.uk about our trade offer.",
  car_already_rewarded: "Thanks. This car has already earned a free Premium Report.",
  yearly_cap: "Thanks. You've had the most free reports we give in a year (3).",
  no_owner: "Thanks. Sign in to claim a free Premium Report.",
};

export class SoldItError extends Error {}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const guestToken = peekGuestToken();
  const { data, error } = await supabase.functions.invoke("sale-report", { body: { ...body, ...(guestToken ? { guestToken } : {}) } });
  const d = data as any;
  if (error || d?.error) {
    let msg = d?.error as string | undefined;
    try { if (!msg && (error as any)?.context?.json) msg = (await (error as any).context.json())?.error; } catch { /* ignore */ }
    throw new SoldItError(msg || "Couldn't save that. Please try again.");
  }
  return d as T;
}

export const soldItApi = {
  status: (valuationId: string) => call<{ report: SaleReportView | null; credit: CreditView | null }>({ action: "status", valuationId }),
  submit: (valuationId: string, s: { salePrice: string; soldOn: string | null; soldTo: SoldTo; proofType: string | null }) =>
    call<SubmitResult>({ action: "submit", valuationId, ...s }),
  proofUploaded: (valuationId: string) => call<{ status: SoldItStatus }>({ action: "proof", valuationId }),
  notSold: (valuationId: string) => call<{ ok: boolean }>({ action: "not_sold", valuationId }),
  credits: () => call<{ credit: CreditView | null }>({ action: "credits" }),
  redeem: (valuationId: string) => call<{ ok: boolean; reason?: string }>({ action: "redeem", valuationId }),
};

/** Upload straight to the private bucket with the one-time signed URL the function issued. */
export async function uploadProof(upload: { path: string; token: string }, file: File): Promise<void> {
  const { error } = await supabase.storage.from("sale-proofs").uploadToSignedUrl(upload.path, upload.token, file, { contentType: file.type, upsert: false });
  if (error) throw new SoldItError("The proof didn't upload. Please try again.");
}

export function checkProofFile(file: File | null): string | null {
  if (!file) return null;
  if (!PROOF_ACCEPT.split(",").includes(file.type)) return "Upload a photo (JPG, PNG, HEIC) or a PDF.";
  if (file.size > PROOF_MAX_BYTES) return "That file is over 8 MB. Try a smaller photo.";
  return null;
}

/** "we were 4% out" / "right on our estimate". */
export function accuracyLine(salePrice: number, estimate: number | null, pct: number | null): string | null {
  if (!estimate || pct === null) return null;
  const gbp = (n: number) => "£" + Math.round(n).toLocaleString("en-GB");
  const tail = Math.abs(pct) < 0.5 ? "so we were right on it." : "so we were " + Math.round(Math.abs(pct)) + "% out.";
  return "You sold for " + gbp(salePrice) + ". We estimated " + gbp(estimate) + ", " + tail;
}

export const ukDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Returning-owner banner: dismissed per valuation in this browser. */
const DISMISS = "valu8_sold_banner_dismissed_";
export const bannerDismissed = (id: string) => { try { return localStorage.getItem(DISMISS + id) === "1"; } catch { return false; } };
export const dismissBanner = (id: string) => { try { localStorage.setItem(DISMISS + id, "1"); } catch { /* storage blocked */ } };
