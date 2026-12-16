// Valu8 — DVLA Vehicle Enquiry Service: date of the last V5C (logbook) issued, used to confirm a reported sale.
// OFF unless SOLD_IT_DVLA_CHECK=on AND DVLA_VES_API_KEY is set. Valu8 does not call DVLA VES anywhere else today
// (lookups use DVSA MOT history + Vehicle Data Global), so this needs its own (free) DVLA API key before it is switched on.
declare const Deno: { env: { get(name: string): string | undefined } };

export const DVLA_VES_URL = "https://driver-vehicle-licensing.api.gov.uk/vehicle-enquiry/v1/vehicles";

export function dvlaCheckEnabled(get: (k: string) => string | undefined = (k) => Deno.env.get(k)): boolean {
  return (get("SOLD_IT_DVLA_CHECK") ?? "").toLowerCase() === "on" && !!get("DVLA_VES_API_KEY");
}

/** Returns dateOfLastV5CIssued (YYYY-MM-DD) or null. Never throws; never logs the key or the registration. */
export async function fetchLastV5cDate(reg: string, f: typeof fetch = fetch): Promise<string | null> {
  const key = Deno.env.get("DVLA_VES_API_KEY");
  if (!key || !reg) return null;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await f(DVLA_VES_URL, {
      method: "POST", signal: ctrl.signal,
      headers: { "x-api-key": key, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ registrationNumber: reg }),
    });
    if (!r.ok) { await r.text().catch(() => ""); return null; }
    const j = await r.json().catch(() => null);
    const d = j?.dateOfLastV5CIssued;
    return typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null;
  } catch { return null; } finally { clearTimeout(t); }
}
