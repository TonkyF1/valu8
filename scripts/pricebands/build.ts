// Regenerates src/data/modelPriceBands.ts, src/data/valueModels.ts and appends new slugs to valueSlugRegistry.ts
// from two aggregate dumps of market_listings (no raw adverts, no plates, no personal data):
//
//   1. Run scripts/pricebands/bands.sql and years.sql against Supabase (rmdaeltradwukimbzxor), read-only.
//      Each returns one text cell; save them as data/pricebands/<date>/bands.txt and years.txt.
//   2. bun scripts/pricebands/build.ts <date> "<Month YYYY>"
//
// Rules (unchanged from the Nov 2026 data): prices £300–£300k, years 1990–2027; median and 25th/75th percentile
// rounded to £50; year groups and single years need 15+ adverts; mileage rows need 8+. Spelling drift in the advert
// data (Mini Hatchback / Hatch, Prius Hybrid, Rav 4, Mazda2, Grande Punto ...) is folded by the ALIAS list in the SQL.
// Existing pages keep their order, slug and name. A new model page needs 50+ adverts, 15+ seen in the last 30 days and
// 2+ year groups with 15+ adverts, and must be listed in NEW_MODELS with its display spelling.
import { readFileSync, writeFileSync } from "node:fs";
import { MODEL_PRICES } from "../../src/data/modelPriceBands";
import { VALUE_SLUG_REGISTRY } from "../../src/data/valueSlugRegistry";

export const NEW_MODELS: Record<string, { make: string; model: string }> = {
  "suzuki-s-cross": { make: "Suzuki", model: "S-Cross" },
  "ds-ds-7": { make: "DS", model: "DS 7" },
  "toyota-verso": { make: "Toyota", model: "Verso" },
  "jeep-grand-cherokee": { make: "Jeep", model: "Grand Cherokee" },
  "mazda-cx-30": { make: "Mazda", model: "CX-30" },
  "suzuki-splash": { make: "Suzuki", model: "Splash" },
  "jaguar-xj": { make: "Jaguar", model: "XJ" },
  "hyundai-i40": { make: "Hyundai", model: "i40" },
  "alfa-romeo-giulia": { make: "Alfa Romeo", model: "Giulia" },
  "mercedes-benz-m-class": { make: "Mercedes-Benz", model: "M Class" },
  "mercedes-benz-s-class": { make: "Mercedes-Benz", model: "S Class" },
  "smart-fortwo-cabrio": { make: "smart", model: "Fortwo Cabrio" },
  "mazda-cx-3": { make: "Mazda", model: "CX-3" },
  "ford-b-max": { make: "Ford", model: "B-Max" },
  "volkswagen-cc": { make: "Volkswagen", model: "CC" },
  "peugeot-508": { make: "Peugeot", model: "508" },
  "suzuki-jimny": { make: "Suzuki", model: "Jimny" },
  "bmw-m3": { make: "BMW", model: "M3" },
  "mitsubishi-mirage": { make: "Mitsubishi", model: "Mirage" },
  "subaru-xv": { make: "Subaru", model: "XV" },
  "porsche-911": { make: "Porsche", model: "911" },
  "suzuki-celerio": { make: "Suzuki", model: "Celerio" },
  "lexus-ux": { make: "Lexus", model: "UX" },
  "skoda-rapid": { make: "Skoda", model: "Rapid" },
  "citroen-c5-aircross": { make: "Citroen", model: "C5 Aircross" },
  "renault-grand-scenic": { make: "Renault", model: "Grand Scenic" },
  "ford-grand-c-max": { make: "Ford", model: "Grand C-Max" },
};

const BAND_LABELS = ["2008 and older", "2009–2011", "2012–2014", "2015–2017", "2018–2020", "2021 and newer"];
const MILEAGE_LABELS = ["Under 40,000 miles", "40,000–80,000 miles", "Over 80,000 miles"];
const MIN_MILEAGE_ROW = 8;

type Row = { slug: string; n: number; n30: number; bands: { band: string; count: number; median: number; low: number; high: number }[] };

export function parseBands(txt: string): Map<string, Row> {
  const out = new Map<string, Row>();
  for (const line of txt.split("\n").filter(Boolean)) {
    const [slug, n, n30, , , bd] = line.split("|");
    const bands = (bd ?? "").split(",").filter(Boolean).map((b) => {
      const [i, c, md, lo, hi] = b.split(":").map(Number);
      return { band: BAND_LABELS[i], count: c, median: md, low: lo, high: hi };
    });
    out.set(slug, { slug, n: +n, n30: +n30, bands });
  }
  return out;
}

export function parseYears(txt: string) {
  const out = new Map<string, { year: number; count: number; median: number; low: number; high: number; mileage: number | null; byMileage: { label: string; count: number; median: number }[] }[]>();
  for (const line of txt.split("\n").filter(Boolean)) {
    const f = line.split("|");
    const [slug] = f;
    const [year, c, md, lo, hi] = f.slice(1, 6).map(Number);
    const mileage = f[6] ? Number(f[6]) : null;
    const byMileage = [0, 1, 2].map((i) => ({ label: MILEAGE_LABELS[i], count: Number(f[7 + i * 2]), median: Number(f[8 + i * 2] || 0) }))
      .filter((r) => r.count >= MIN_MILEAGE_ROW && r.median > 0);
    if (!out.has(slug)) out.set(slug, []);
    out.get(slug)!.push({ year, count: c, median: md, low: lo, high: hi, mileage, byMileage });
  }
  return out;
}

function main() {
  const [date, month] = process.argv.slice(2);
  if (!date || !month) throw new Error('usage: bun scripts/pricebands/build.ts 2026-12-16 "December 2026"');
  const bands = parseBands(readFileSync(`data/pricebands/${date}/bands.txt`, "utf8"));
  const years = parseYears(readFileSync(`data/pricebands/${date}/years.txt`, "utf8"));
  const reg = new Map(VALUE_SLUG_REGISTRY.map((r) => [r.slug, r]));
  const order = [...MODEL_PRICES.map((m) => m.slug), ...Object.keys(NEW_MODELS).filter((s) => !MODEL_PRICES.some((m) => m.slug === s))];
  const models = order.flatMap((slug) => {
    const b = bands.get(slug);
    const name = reg.get(slug) ?? NEW_MODELS[slug];
    if (!b || b.n < 50) { console.warn(`no data (or <50 adverts): ${slug}, served from the registry fallback`); return []; }
    if (!reg.has(slug) && (b.n30 < 15 || b.bands.length < 2)) throw new Error(`${slug} misses the new-page threshold`);
    return [{ slug, make: name.make, model: name.model, listings: b.n, bands: b.bands, years: (years.get(slug) ?? []).sort((x, y) => x.year - y.year) }];
  });
  const total = models.reduce((a, m) => a + m.listings, 0);
  const src = readFileSync("src/data/modelPriceBands.ts", "utf8");
  const tail = src.slice(src.indexOf("\n];\n") + 4);
  writeFileSync("src/data/modelPriceBands.ts",
    `// GENERATED by scripts/pricebands/build.ts from an aggregate of market_listings (${date}; ${total.toLocaleString("en-GB")} adverts across ${models.length} models): typical asking prices from UK adverts.\n`
    + `// median = middle asking price; low/high = 25th/75th percentile (rounded to £50). Bands and years with fewer than 15 listings\n`
    + `// are omitted; mileage rows need at least 8 listings. Do not edit by hand.\n`
    + src.split("\n").slice(3, 7).join("\n") + `\nexport const PRICE_DATA_UPDATED = "${month}";\nexport const MODEL_PRICES: ModelPrices[] = [\n`
    + models.map((m) => JSON.stringify(m) + ",").join("\n") + `\n];\n` + tail);
  const vm = readFileSync("src/data/valueModels.ts", "utf8");
  const vmHead = vm.slice(0, vm.indexOf("export const VALUE_MODELS"));
  const vmTail = vm.slice(vm.indexOf("\n];\n") + 4);
  writeFileSync("src/data/valueModels.ts", vmHead + `export const VALUE_MODELS: ValueModel[] = [\n`
    + models.map((m) => JSON.stringify({ slug: m.slug, make: m.make, model: m.model }) + ",").join("\n") + `\n];\n` + vmTail);
  const added = models.filter((m) => !reg.has(m.slug));
  if (added.length) {
    const rs = readFileSync("src/data/valueSlugRegistry.ts", "utf8");
    const at = rs.lastIndexOf("\n];");
    writeFileSync("src/data/valueSlugRegistry.ts", rs.slice(0, at) + "\n" + added.map((m) => JSON.stringify({ slug: m.slug, make: m.make, model: m.model }) + ",").join("\n") + rs.slice(at));
  }
  console.log(`${models.length} models (${added.length} new), ${total} adverts, ${models.reduce((a, m) => a + m.years.length, 0)} year rows`);
}

if (process.argv[1]?.endsWith("build.ts")) main();
