// Valu8 - pure validation for the harvest-ingest edge function (no Deno imports, so vitest can run it).
// Mirrors the market_listings table (CHECK price > 0, seller private|dealer, NOT NULL make/model/year) and scripts/harvest/market_sync.mjs.
export const MAX_ROWS = 500;
export const MAX_BODY_BYTES = 2_000_000;
const SOURCES = new Set(["gumtree", "ebay"]);
const SELLERS = new Set(["private", "dealer"]);
const ID_RE = /^(gt|eb)[A-Za-z0-9_-]{1,40}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type IngestRow = {
  id: string; source: string; source_url: string | null; make: string; model: string; variant: string | null; year: number; mileage: number;
  fuel: string | null; gearbox: string | null; seller: string; price: number; location: null; flags: Record<string, unknown>;
  listed_on: string; last_seen: string;
};

const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() && v.length <= max ? v.trim() : null);
const optStr = (v: unknown, max: number): string | null | undefined => (v == null || v === "" ? null : str(v, max) ?? undefined);
const int = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);
const date = (v: unknown): string | null => (typeof v === "string" && DATE_RE.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);

/** One row -> a clean row for the table, or null when it is not acceptable. Location and free text are never accepted. */
export function cleanRow(r: unknown): IngestRow | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  const id = typeof o.id === "string" && ID_RE.test(o.id) ? o.id : null;
  const source = typeof o.source === "string" && SOURCES.has(o.source) ? o.source : null;
  const make = str(o.make, 60), model = str(o.model, 80);
  const year = int(o.year, 1950, new Date().getUTCFullYear() + 2);
  const mileage = int(o.mileage, 0, 2_000_000), price = int(o.price, 1, 10_000_000);
  const seller = typeof o.seller === "string" && SELLERS.has(o.seller) ? o.seller : null;
  const listed_on = date(o.listed_on), last_seen = date(o.last_seen);
  const variant = optStr(o.variant, 120), fuel = optStr(o.fuel, 40), gearbox = optStr(o.gearbox, 40), url = optStr(o.source_url, 500);
  if (!id || !source || !make || !model || year === null || mileage === null || price === null || !seller || !listed_on || !last_seen) return null;
  if (variant === undefined || fuel === undefined || gearbox === undefined || url === undefined) return null;
  if (url && !/^https:\/\/[^\s]+$/.test(url)) return null;
  const f = o.flags && typeof o.flags === "object" && !Array.isArray(o.flags) ? (o.flags as Record<string, unknown>) : {};
  const flags: Record<string, unknown> = {};
  if (typeof f.status === "string" && f.status.length <= 20) flags.status = f.status;
  flags.sold_price_inferred = int(f.sold_price_inferred, 1, 10_000_000);
  flags.body = typeof f.body === "string" && f.body.length <= 40 ? f.body : null;
  flags.engine_cc = int(f.engine_cc, 1, 20_000);
  return { id, source, source_url: url, make, model, variant, year, mileage, fuel, gearbox, seller, price, location: null, flags, listed_on, last_seen };
}

/** A request body -> accepted rows plus how many were refused. Throws RangeError when the batch is missing or too large. */
export function cleanBatch(rows: unknown): { rows: IngestRow[]; rejected: number } {
  if (!Array.isArray(rows)) throw new RangeError("rows must be an array");
  if (rows.length === 0) return { rows: [], rejected: 0 };
  if (rows.length > MAX_ROWS) throw new RangeError("at most " + MAX_ROWS + " rows per request");
  const seen = new Set<string>(), out: IngestRow[] = [];
  for (const r of rows) { const c = cleanRow(r); if (c && !seen.has(c.id)) { seen.add(c.id); out.push(c); } }
  return { rows: out, rejected: rows.length - out.length };
}

const sha = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const same = (x: Uint8Array, y: Uint8Array) => { let d = x.length ^ y.length; for (let i = 0; i < Math.min(x.length, y.length); i++) d |= x[i] ^ y[i]; return d === 0; };
const hexToBytes = (h: string) => Uint8Array.from((h.match(/^[0-9a-f]{64}$/i) ? h.match(/../g)! : []).map((b) => parseInt(b, 16)));

/**
 * Constant-time token check (both sides are SHA-256 hashed first, so length never leaks and the loop always runs the full width).
 * The token is accepted when it equals the HARVEST_INGEST_TOKEN secret (if one is set) OR its SHA-256 equals `expectedSha256`
 * (a hash of a 56-character random token: safe to keep in the repo, and it needs no secret to be entered in the Lovable editor).
 */
export async function tokenOk(given: string | null, expected: string | undefined, expectedSha256?: string): Promise<boolean> {
  if (!given) return false;
  const g = await sha(given);
  let ok = false;
  if (expected) ok = same(g, await sha(expected));
  const hb = hexToBytes(expectedSha256 ?? "");
  if (hb.length === 32) ok = same(g, hb) || ok;
  return ok;
}
