// Engine replay (ens-3 shown-price path: pm-1 + own-comps + ac-1 + bc-1) on harvested adverts, offline: no paid lookups.
// env: SHARED (dir holding _shared modules; default the repo's), MARKET (dir of market_listings JSON pages), FROM / TO (first-seen
// window, TO exclusive), NOBIAS=1 (figures before the bc-1 correction, for fit_bias.py), OUT (json path).
// Each row gets leak=true when make|year|mileage|price matches a row of that build's own-comps data (relists), so compare.py
// can evaluate every build on the same unseen adverts.
const S = (Deno.env.get("SHARED") ?? new URL("../../supabase/functions/_shared/", import.meta.url).pathname).replace(/\/?$/, "/");
const FROM = Deno.env.get("FROM") ?? "2026-11-30";
const t0 = performance.now();
const { pricePmBoth } = await import(S + "priceModel.ts");
const { valueWithOwnComps } = await import(S + "ownCompsAdjust.ts");
const { engineValue } = await import(S + "engine.ts");
const { OWN_COMPS_ROWS } = await import(S + "ownCompsData.ts");
const tImp = performance.now();
valueWithOwnComps({ make: "Ford", model: "Fiesta", year: 2016, mileage: 60000, currentYear: 2026 } as any);
console.error("import ms", Math.round(tImp - t0), "first fit ms", Math.round(performance.now() - tImp), "rows", OWN_COMPS_ROWS.length);
const CY = 2026;
const dir = Deno.env.get("MARKET")!;
const rows: any[] = [...Deno.readDirSync(dir)].map((f) => f.name).filter((n) => n.endsWith(".json")).sort()
  .flatMap((f) => JSON.parse(Deno.readTextFileSync(dir + "/" + f)).filter((x: any) => String(x.created) >= FROM && String(x.created) < (Deno.env.get("TO") ?? "9999")));
const fp = (make: string, year: number, mileage: number, price: number) => String(make).toLowerCase() + "|" + year + "|" + mileage + "|" + price;
const train = new Set((OWN_COMPS_ROWS as any[]).map((r) => fp(r[0], r[3], r[4], r[8])));
const out: any[] = [];
for (const x of rows) {
  const year = Number(x.year), mileage = Number(x.mileage), price = Number(x.price);
  if (!(year > 1950) || !(mileage >= 0) || !(price > 0)) continue;
  const rec: any = { id: x.id, make: x.make, model: x.model, year, mileage, fuel: x.fuel, gearbox: x.gearbox, seller: x.seller, price, created: x.created,
    leak: train.has(fp(x.make, year, mileage, price)) };
  try {
    const pm = pricePmBoth({ make: x.make, model: x.model, variant: x.variant ?? null, year, mileage, fuel: x.fuel ?? null, gearbox: x.gearbox ?? null,
      body: x.body ?? null, engine_cc: Number(x.cc) || null, desc: null });
    const oc = valueWithOwnComps({ make: x.make, model: x.model, variant: x.variant ?? undefined, year, mileage, fuel: x.fuel ?? undefined,
      gearbox: x.gearbox ?? undefined, adText: x.variant ?? undefined, currentYear: CY } as any);
    const e = engineValue({ pm: { private: pm.private.price, low: pm.private.low, high: pm.private.high },
      ownComps: { privatePrice: oc.privatePrice, unavailable: oc.unavailable },
      ctx: { year, currentYear: CY, pmNModel: pm.private.n_model ?? null, ocConfidence: oc.confidenceScore, ocLevel: oc.level, perf: !!oc.perfKey,
        pmDealer: pm.dealer.price, ocDealer: oc.dealerPrice }, vehicle: { make: x.make, model: x.model, mileage, auto: /auto|semi|dsg|cvt|tiptronic|pdk|dct|edc/i.test(String(x.gearbox ?? "")) ? true : /manual/i.test(String(x.gearbox ?? "")) ? false : null }, noBias: !!Deno.env.get("NOBIAS") } as any);
    rec.perf = oc.perfKey ?? null;
    if (e) { rec.confident = e.confident; rec.priv = e.private; rec.retail = e.retail; rec.est = x.seller === "dealer" ? e.retail : e.private; rec.reason = e.reason; }
    else rec.confident = false;
  } catch (err) { rec.confident = false; rec.reason = "error " + String(err).slice(0, 60); }
  out.push(rec);
}
Deno.writeTextFileSync(Deno.env.get("OUT")!, JSON.stringify(out));
console.error("scored", out.length, "ms", Math.round(performance.now() - t0));
