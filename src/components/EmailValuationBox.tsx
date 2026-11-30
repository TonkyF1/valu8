import { FormEvent, useId, useState } from "react";
import { z } from "zod";
import { Check, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { functionErrorBody, peekGuestToken } from "@/lib/guest";
import { ev } from "@/lib/analytics";

const emailSchema = z.string().trim().email().max(254);

/** Consent wording next to the unticked box (UK GDPR / PECR: a clear, specific, opt-in request for one email). */
export const EMAIL_VALUATION_CONSENT = "Yes, email me this valuation. Valu8 will use this address only to send it: no newsletters or marketing, and every email has an unsubscribe link.";

/**
 * "Email me this valuation": an opt-in box shown before checkout. Nothing is sent or stored unless the visitor
 * types an address and ticks the box; the email-valuation function then sends one copy and logs that send only.
 */
export function EmailValuationBox({ valuationId, defaultEmail, isGuest, className = "" }: { valuationId: string; defaultEmail?: string; isGuest: boolean; className?: string }) {
  const id = useId();
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) { setErr("Enter a valid email address."); return; }
    if (!consent) { setErr("Tick the box to confirm you'd like it emailed."); return; }
    setBusy(true); setErr(null);
    const to = parsed.data.toLowerCase();
    const { data, error } = await supabase.functions.invoke("email-valuation", {
      body: { valuationId, email: to, consent: true, guestToken: isGuest ? peekGuestToken() : undefined },
    });
    setBusy(false);
    if (error || !(data as { ok?: boolean } | null)?.ok) {
      const { body } = await functionErrorBody(error);
      setErr(typeof body?.error === "string" ? body.error : "We couldn't send that just now. Please try again.");
      return;
    }
    ev("email_valuation_sent");
    setSentTo(to);
  };

  if (sentTo) {
    return (
      <div className={`v8-ev ${className}`} data-testid="email-valuation" role="status">
        <p className="flex items-start gap-2 text-sm text-[#F7F5F3]"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00D6C8]" aria-hidden /> Sent to {sentTo}. It can take a minute; check your spam folder if it isn't there.</p>
      </div>
    );
  }

  return (
    <form className={`v8-ev ${className}`} data-testid="email-valuation" onSubmit={submit} aria-labelledby={`${id}-h`} noValidate>
      <p id={`${id}-h`} className="flex items-center gap-2 text-[15px] font-semibold text-[#F7F5F3]"><Mail className="h-4 w-4 text-[#00D6C8]" aria-hidden /> Email me this valuation</p>
      <p className="mt-1 text-[12.5px] leading-snug text-[#ADADAD]">Keep the free estimate for later. Free, one email.</p>
      <div className="mt-3 flex gap-2">
        <label htmlFor={`${id}-e`} className="sr-only">Your email</label>
        <input id={`${id}-e`} type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email}
          onChange={(e) => { setEmail(e.target.value); setErr(null); }}
          className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#1A1A1A] px-3 text-[15px] text-[#F7F5F3] placeholder:text-[#6B6B6B] focus:border-[#00D6C8]/60 focus:outline-none" />
        <button type="submit" disabled={busy} className="h-11 shrink-0 rounded-xl border border-[#00D6C8]/50 px-4 text-sm font-semibold text-[#F7F5F3] transition hover:bg-[#00D6C8]/10 disabled:opacity-60">
          {busy ? "Sending…" : "Send"}
        </button>
      </div>
      <label htmlFor={`${id}-c`} className="mt-3 flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-snug text-[#CFCFCF]">
        <input id={`${id}-c`} type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setErr(null); }}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[#00D6C8]" data-testid="email-valuation-consent" />
        <span>{EMAIL_VALUATION_CONSENT} <a href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-2 text-[#F7F5F3]">Privacy</a></span>
      </label>
      {err && <p className="mt-2 text-[12.5px] text-[#FDE047]" role="alert">{err}</p>}
    </form>
  );
}
