/**
 * £2.99 checkout: the confirm() call and the anonymous diagnostics logged when it fails.
 * Pure (no React, no Stripe import) so the rules can be tested.
 *
 * return_url rule, read from Stripe.js itself (release "endive", custom-checkout chunk, flag returnUrlOverride
 * "disallowed"): a session created WITH return_url must be confirmed WITHOUT returnUrl, otherwise confirm() throws
 * "You cannot provide `returnUrl` to confirm() when `return_url` was already provided when creating the Checkout
 * Session." A session with neither throws "You must provide a `returnUrl` on confirm() or `return_url` when
 * initializing the Checkout Session." Both are thrown (rejected promise), not returned as { type: "error" }.
 * create-checkout-session always sets return_url, so confirm() carries no returnUrl; the one retry below only
 * covers a session that somehow has none.
 */

export type CheckoutPhase = "start" | "initialize" | "express_confirm" | "card_confirm";

/** Fixed list: the only "what went wrong" text that is ever logged. The Stripe message itself is never sent. */
export type CheckoutErrorCategory =
  | "return_url_conflict" | "return_url_missing" | "return_url_invalid"
  | "declined" | "card_expired" | "authentication" | "incomplete_form" | "email"
  | "session_closed" | "network" | "other";

/** Everything checkout_error may carry. No message, id, secret, email, name or registration. */
export type CheckoutErrorProps = {
  phase: CheckoutPhase;
  /** "result" = Stripe returned an error; "exception" = the call threw; "http" / "network" = our own start request. */
  kind: "result" | "exception" | "http" | "network";
  category: CheckoutErrorCategory;
  code?: string;
  type?: string;
  decline?: string;
  status?: number;
  retried?: boolean;
};

const text = (v: unknown): string => (typeof v === "string" ? v : "");
const messageOf = (err: unknown): string => text((err as { message?: unknown } | null | undefined)?.message);

/**
 * True only when Stripe says the session has no return address at all, the one case where we add our own.
 * "Cannot provide" (the session already has one), an invalid URL and manual-approval messages are not this case.
 */
export function needsReturnUrl(message: unknown): boolean {
  const m = text(message);
  return /return_?url/i.test(m)
    && /must provide|is required|required to confirm|has no return_?url|missing/i.test(m)
    && !/cannot provide|already provided|invalid|absolute|approv/i.test(m);
}

/** Sort a Stripe (or network) message into a fixed category. Only the category is logged. */
export function checkoutErrorCategory(message: unknown): CheckoutErrorCategory {
  const m = text(message).toLowerCase();
  if (!m) return "other";
  if (/return_?url/.test(m)) {
    if (/cannot provide|already provided/.test(m)) return "return_url_conflict";
    if (needsReturnUrl(m)) return "return_url_missing";
    return "return_url_invalid";
  }
  if (/expired card|card (has|is) expired|expiry|expiration/.test(m)) return "card_expired";
  if (/declin|insufficient|do not honou?r|not supported|was not accepted|payment failed/.test(m)) return "declined";
  if (/authenticat|3d ?secure|verification/.test(m)) return "authentication";
  if (/session.*(expired|complete|no longer|closed)|already (been )?(paid|complete)/.test(m)) return "session_closed";
  if (/network|failed to fetch|load failed|timed? ?out|connection|offline/.test(m)) return "network";
  if (/e-?mail/.test(m)) return "email";
  if (/incomplete|is required|required field|is missing|is invalid|please (fill|enter|provide|complete)/.test(m)) return "incomplete_form";
  return "other";
}

/**
 * A short machine identifier such as card_declined, paymentFailed, IntegrationError; anything else is dropped.
 * Stripe object ids and secrets (cs_live_…, pi_…, …_secret_…) carry a long letter-and-digit run, which no error code has.
 */
function ident(v: unknown): string | undefined {
  const s = text(v);
  if (!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(s) || /secret/i.test(s)) return undefined;
  if (s.split("_").some((part) => part.length >= 12 && /\d/.test(part))) return undefined;
  return s;
}

/** The safe, non-personal properties for a failed confirm or initialise. Built field by field, never spread from the error. */
export function checkoutErrorProps(phase: CheckoutPhase, err: unknown, kind: "result" | "exception", retried = false): CheckoutErrorProps {
  const e = (err ?? {}) as { code?: unknown; type?: unknown; name?: unknown; paymentFailed?: { declineCode?: unknown } | null; decline_code?: unknown };
  const out: CheckoutErrorProps = { phase, kind, category: checkoutErrorCategory(messageOf(err)) };
  const code = ident(e.code);
  const type = ident(e.type) ?? (kind === "exception" ? ident(e.name) : undefined);
  const decline = ident(e.paymentFailed?.declineCode) ?? ident(e.decline_code);
  if (code) out.code = code;
  if (type) out.type = type;
  if (decline) out.decline = decline;
  if (out.category === "other" && (code === "paymentFailed" || decline)) out.category = "declined";
  if (retried) out.retried = true;
  return out;
}

/** Our own "could not start the checkout" failure (create-checkout-session): HTTP status only. */
export function checkoutStartErrorProps(fnErr: unknown): CheckoutErrorProps {
  const status = Number((fnErr as { context?: { status?: unknown } } | null | undefined)?.context?.status);
  if (Number.isInteger(status) && status >= 100 && status <= 599) return { phase: "start", kind: "http", category: "other", status };
  return { phase: "start", kind: fnErr ? "network" : "http", category: fnErr ? "network" : "other" };
}

type ConfirmResult = { type: "success" } | { type: "error"; error: { message?: string; code?: string | null } };
export type ConfirmOutcome =
  | { ok: true }
  | { ok: false; kind: "result" | "exception"; message: string; props: CheckoutErrorProps };

/**
 * Confirm the payment. Card: confirm({}). Apple Pay / Google Pay: confirm({ expressCheckoutConfirmEvent }).
 * Never sends returnUrl first; retries once with ours only when Stripe reports the session has none.
 */
export async function confirmCheckout(
  checkout: { confirm: (args?: Record<string, unknown>) => Promise<unknown> },
  opts: { expressCheckoutConfirmEvent?: unknown; returnUrl: () => string },
): Promise<ConfirmOutcome> {
  const phase: CheckoutPhase = opts.expressCheckoutConfirmEvent ? "express_confirm" : "card_confirm";
  const base = opts.expressCheckoutConfirmEvent ? { expressCheckoutConfirmEvent: opts.expressCheckoutConfirmEvent } : {};
  const attempt = async (extra?: { returnUrl: string }): Promise<{ err: unknown; kind: "result" | "exception" } | null> => {
    try {
      const r = (await checkout.confirm({ ...base, ...extra })) as ConfirmResult | null | undefined;
      return r?.type === "error" ? { err: r.error, kind: "result" } : null;
    } catch (e) {
      return { err: e, kind: "exception" };
    }
  };
  let failed = await attempt();
  let retried = false;
  if (failed && needsReturnUrl(messageOf(failed.err))) {
    retried = true;
    failed = await attempt({ returnUrl: opts.returnUrl() });
  }
  if (!failed) return { ok: true };
  return { ok: false, kind: failed.kind, message: messageOf(failed.err), props: checkoutErrorProps(phase, failed.err, failed.kind, retried) };
}

const PHASES: readonly string[] = ["start", "initialize", "express_confirm", "card_confirm"];
const KINDS: readonly string[] = ["result", "exception", "http", "network"];
const CATEGORIES: readonly string[] = ["return_url_conflict", "return_url_missing", "return_url_invalid", "declined", "card_expired",
  "authentication", "incomplete_form", "email", "session_closed", "network", "other"];

/**
 * Last gate before a checkout_error event is saved: keeps only the fields above, each re-checked against its fixed
 * list or the identifier rule. Any other key (message, id, email, registration…) is dropped whatever the caller passed.
 */
export function allowlistCheckoutErrorProps(p: unknown): Record<string, string | number | boolean> {
  const src = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
  const out: Record<string, string | number | boolean> = {};
  const pick = (key: string, list: readonly string[]) => { const v = text(src[key]); if (list.includes(v)) out[key] = v; };
  pick("phase", PHASES); pick("kind", KINDS); pick("category", CATEGORIES);
  for (const key of ["code", "type", "decline"]) { const v = ident(src[key]); if (v) out[key] = v; }
  const status = src.status;
  if (typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599) out.status = status;
  if (src.retried === true) out.retried = true;
  return out;
}
