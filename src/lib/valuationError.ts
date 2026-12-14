/**
 * Why a valuation request failed, for the valuation_error analytics event (no plate, no personal data: a short reason
 * code and the HTTP status). Lets us tell a phone with no signal (network, status 0) from a bot-check rejection (403),
 * a daily limit (429) or the pricing function crashing (500, analyse_exception).
 */
export class ValuationError extends Error {
  readonly reason: string;
  readonly status: number;
  constructor(message: string, reason: string, status = 0) {
    super(message);
    this.name = "ValuationError";
    this.reason = reason;
    this.status = status;
  }
}

/** Reason code for a supabase.functions.invoke error that has no HTTP response (offline, blocked, timed out) or a relay failure. */
export function invokeFailKind(err: unknown): string {
  const n = String((err as any)?.name ?? "");
  if (/FetchError/i.test(n)) return "network";
  if (/RelayError/i.test(n)) return "relay";
  return "invoke_error";
}

const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "unknown";

/** Properties for ev("valuation_error", ...): { stage, reason, status }. Never throws. */
export function valuationErrorProps(e: unknown, stage: "first" | "refine"): { stage: string; reason: string; status: number } {
  if (e instanceof ValuationError) return { stage, reason: clean(e.reason), status: e.status };
  const status = Number((e as any)?.status ?? (e as any)?.context?.status);
  return { stage, reason: clean(String((e as any)?.code ?? (e instanceof Error ? "client_error" : "unknown"))), status: Number.isFinite(status) ? status : 0 };
}
