"""pm-1 retrain on the full harvest (public.market_listings via build_listings.py MARKET_DIR -> clean.py -> clean.json).
Same features, params and export as scripts/pricemodel/train.py; body/engine_cc come from the market_listings flags (MARKET_DIR)
and the repo harvest csv. Conformal range table from 5-fold OOF residuals. env: WORK, MARKET_DIR, TS_OUT, [ROUNDS]."""
import os, sys, json, glob, numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from train_core import fit, predict, clean_train, band
from export import compact, write_ts
WORK = os.environ["WORK"]; MD = os.environ.get("MARKET_DIR")
c = pd.read_json(f"{WORK}/clean.json")
meta = {}
if MD:
    for f in sorted(glob.glob(os.path.join(MD, "*.json"))):
        for m in json.load(open(f)): meta[m["id"]] = (m.get("body"), m.get("cc"))
raw = os.path.join(HERE, "../../data/listings/listings.csv.gz")
if os.path.exists(raw):
    h = pd.read_csv(raw, usecols=["source", "listing_id", "engine_cc", "body"])[["source", "listing_id", "body", "engine_cc"]]
    for s, l, b, cc in h.itertuples(index=False):
        k = {"gumtree": "gt", "ebay": "eb"}.get(s, s) + str(l)
        if k not in meta: meta[k] = (b, cc)
c["body"] = [(lambda b: b if isinstance(b, str) and b.strip() else None)(meta.get(i, (None, None))[0]) for i in c.id]
c["engine_cc"] = pd.to_numeric(pd.Series([meta.get(i, (None, None))[1] for i in c.id]), errors="coerce").values
pool = clean_train(c[~c.non_runner & ~c.held & (c.price >= 300)].copy())
print("train rows", len(pool), file=sys.stderr)
k = np.random.RandomState(7).randint(0, 5, len(pool)); oof = np.zeros(len(pool))
for i in range(5):
    mi, tei = fit(pool[k != i]); oof[k == i] = predict(mi, tei, pool[k == i])
res = pd.DataFrame({"g": [band(p) + "|" + s for p, s in zip(oof, pool.seller)], "lr": np.log(pool.price.values / oof)})
def q(x): return [round(float(np.quantile(x, 0.1)), 4), round(float(np.quantile(x, 0.9)), 4), int(len(x))]
RANGE = {g: q(x.lr) for g, x in res.groupby("g")}; RANGE["*"] = q(res.lr)
# thin cells shrunk to the global quantiles (pm-1.1 range fix): n<30 -> weighted towards "*", lo <= -3%, hi >= +3%
for g, (lo, hi, n) in list(RANGE.items()):
    if g != "*" and n < 30:
        w = n / 30; lo = w * lo + (1 - w) * RANGE["*"][0]; hi = w * hi + (1 - w) * RANGE["*"][1]
        RANGE[g] = [round(min(lo, -0.03), 4), round(max(hi, 0.03), 4), n]
oof_ape = np.median(np.abs(oof - pool.price.values) / pool.price.values) * 100
m, te = fit(pool)
write_ts(compact(m, te, RANGE), os.environ.get("TS_OUT", f"{WORK}/priceModelData.ts"))
fx = pool.sample(200, random_state=3); pf = predict(m, te, fx)
cols = ["make", "model", "variant", "year", "mileage", "fuel", "gearbox", "body", "engine_cc", "seller", "desc"]
json.dump([{**{cc: (None if pd.isna(v) else (v.item() if hasattr(v, "item") else v)) for cc, v in zip(cols, row)}, "py": round(float(p), 2)}
           for row, p in zip(fx[cols].itertuples(index=False), pf)], open(f"{WORK}/pm_parity.json", "w"))
print(json.dumps({"train": len(pool), "oof_mdape": round(float(oof_ape), 2), "range_star": RANGE["*"]}))
