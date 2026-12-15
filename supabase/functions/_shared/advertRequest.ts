// Valu8 — build the generate-advert input from a stored valuation (guest path), never from client-sent figures.
export interface AdvertRequest {
  make: string;
  model: string;
  year: number;
  mileage: number;
  registration?: string;
  motExpiry?: string;
  location?: string;
  price: number;
  conditionScore: number;
  conditionLabel: string;
  honestAnalysis: string;
  strengths: string[];
  highlights?: string[];
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const strList = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : []);

/** Location is the only free text a guest sends: short, single line, letters/digits/basic punctuation. */
export function cleanLocation(v: unknown): string | undefined {
  const s = str(v, 60).replace(/[^\p{L}\p{N} ,.'()-]/gu, "").trim();
  return s || undefined;
}

export function advertRequestFromValuation(row: any, location?: unknown): AdvertRequest | null {
  const r = row?.report ?? {};
  const rec = r.recommendations ?? {};
  const price = Number(rec.recommendedAskingPrice ?? rec.listingPrice);
  const year = Number(row?.year);
  if (!row?.make || !row?.model || !year || !(price > 0)) return null;
  return {
    make: str(row.make, 40),
    model: str(row.model, 60),
    year,
    mileage: Math.max(0, Math.round(Number(row.mileage) || 0)),
    registration: str(row.registration, 10) || undefined,
    motExpiry: str(row.mot_expiry, 30) || undefined,
    location: cleanLocation(location),
    price: Math.round(price),
    conditionScore: Number(r.conditionScore) || 0,
    conditionLabel: str(r.conditionLabel, 40) || "Not scored",
    honestAnalysis: str(r.honestAnalysis, 1200),
    strengths: strList(r.strengths, 8, 160),
    highlights: strList(rec.highlights, 8, 120),
  };
}

/** The advert already kept on a valuation (report.advert), or null when none has been written. */
export function savedAdvert(report: any): { adverts: { short: string; medium: string; full: string }; location: string; savedAt?: string } | null {
  const a = report?.advert?.adverts;
  if (!a || typeof a !== "object") return null;
  const adverts = { short: str2(a.short), medium: str2(a.medium), full: str2(a.full) };
  if (!adverts.short && !adverts.medium && !adverts.full) return null;
  return { adverts, location: typeof report.advert.location === "string" ? report.advert.location : "", savedAt: typeof report.advert.savedAt === "string" ? report.advert.savedAt : undefined };
}
const str2 = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 6000) : "");

/**
 * Who may have an advert written for a valuation without a signed-in account.
 *  - owner: the guest who made it (token matches) and has the paid report: write and rewrite, within the daily cap.
 *  - link:  anyone holding the link to a paid report (a paying guest on another device, or a shared link): gets the
 *           advert already kept with the report, or has the first one written. Never rewrites an existing advert.
 */
export function advertAccess(o: { guestOwner: boolean; paid: boolean; hasSaved: boolean }): "owner" | "link_saved" | "link_first" | "not_paid" {
  if (!o.paid) return "not_paid";
  if (o.guestOwner) return "owner";
  return o.hasSaved ? "link_saved" : "link_first";
}

/**
 * A signed-in caller may have an advert written only for their own valuation, and only once its report is paid
 * for (or while the report paywall is off). Admins may for any valuation, as on the report page.
 */
export function accountAdvertAllowed(o: { isOwner: boolean; isAdmin: boolean; paid: boolean; paywallOn: boolean }): boolean {
  if (o.isAdmin) return true;
  if (!o.isOwner) return false;
  return o.paid || !o.paywallOn;
}

/** A real 1-10 condition score with a label. Anything else means the photos were never assessed. */
export function conditionKnown(body: Pick<AdvertRequest, "conditionScore" | "conditionLabel">): boolean {
  const n = Number(body.conditionScore);
  const label = String(body.conditionLabel ?? "").trim();
  return Number.isFinite(n) && n >= 1 && n <= 10 && !!label && !/^not scored$/i.test(label);
}

/** The vehicle facts handed to the advert writer. Only what the valuation holds; missing facts are named as missing. */
export function advertUserText(body: AdvertRequest): string {
  const list = (l: unknown) => (Array.isArray(l) ? l.map((x) => String(x ?? "").trim()).filter(Boolean) : []);
  const strengths = list(body.strengths), highlights = list(body.highlights);
  const analysis = String(body.honestAnalysis ?? "").trim();
  return `Vehicle:
- ${body.year} ${body.make} ${body.model}
- Mileage: ${Math.round(Number(body.mileage) || 0).toLocaleString("en-GB")} miles
- Registration: ${body.registration || "not provided"}
- MOT expiry: ${body.motExpiry || "not provided"}
- Location: ${body.location || "not provided"}
- Asking price: £${Math.round(Number(body.price)).toLocaleString("en-GB")}
- Condition: ${conditionKnown(body) ? `${body.conditionLabel} (${body.conditionScore}/10)` : "not assessed (no photos were checked). Do not describe or rate the car's condition."}

Valu8 honest analysis:
${analysis || "none provided"}

Key strengths:
${strengths.length ? strengths.map((s) => `- ${s}`).join("\n") : "- none provided. Do not invent any."}
${highlights.length ? `\nFeatures to highlight:\n${highlights.map((s) => `- ${s}`).join("\n")}` : ""}

Generate the three advert versions now. Call valu8_advert.`;
}
