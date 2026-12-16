#!/usr/bin/env python3
"""Compare engine replays (scripts/accuracy/replay.ts) on the SAME cleaned holdout. Rows that are relists of any build's training
data are dropped for every build, then the evaluation cleaning (same rules as the training data: seller, years 1985-2026,
£300-£150k, <=350k miles, no sub-1,000-mile 3y+ cars, placeholder prices, duplicates).
usage: compare.py live.json candidate.json [--gate] [--json out.json]
--gate: exit 0 = ACCEPT only if the candidate's dealer median error and |dealer bias| are both lower than live's and coverage
(share the engine prices confidently) is not lower; exit 2 = REJECT."""
import json, sys, statistics as st
argv = sys.argv[1:]
jout = argv[argv.index('--json') + 1] if '--json' in argv else None
gate = '--gate' in argv
args = [a for a in argv if not a.startswith('--') and a != jout]
runs = [json.load(open(f)) for f in args]
leak = {r['id'] for rs in runs for r in rs if r.get('leak')}
seen, keep = set(), set()
for r in runs[0]:
    if r['id'] in leak or r['seller'] not in ('dealer', 'private'): continue
    if not (1985 <= r['year'] <= 2026 and 300 <= r['price'] < 150000 and r['mileage'] <= 350000): continue
    if r['mileage'] < 1000 and r['year'] <= 2023: continue
    if r['price'] in (1234, 12345, 123456, 99999, 999999, 11111): continue
    k = (r['make'], r['model'], r['year'], r['mileage'], r['price'])
    if k in seen: continue
    seen.add(k); keep.add(r['id'])
def s(rs):
    p = [r for r in rs if r.get('confident') and r.get('est')]
    if not p: return dict(n=len(rs), cov=0.0)
    a = [abs(r['est'] - r['price']) / r['price'] for r in p]; e = [(r['est'] - r['price']) / r['price'] for r in p]
    return dict(n=len(rs), priced=len(p), cov=round(len(p) / max(1, len(rs)) * 100, 2), mdape=round(st.median(a) * 100, 2),
                w5=round(sum(x <= .05 for x in a) / len(a) * 100, 1), w10=round(sum(x <= .1 for x in a) / len(a) * 100, 1),
                w15=round(sum(x <= .15 for x in a) / len(a) * 100, 1), bias=round(st.median(e) * 100, 2))
res = []
for f, rs in zip(args, runs):
    rs = [r for r in rs if r['id'] in keep]
    o = {'run': f.split('/')[-1], 'all': s(rs), 'dealer': s([r for r in rs if r['seller'] == 'dealer']), 'private': s([r for r in rs if r['seller'] == 'private']),
         'perf': s([r for r in rs if r.get('perf')]), 'age15plus': s([r for r in rs if 2026 - r['year'] >= 15])}
    res.append(o); print(json.dumps(o))
if jout: json.dump(res, open(jout, 'w'), indent=1)
if gate:
    L, C = res[0], res[1]
    ok = (C['dealer'].get('mdape', 99) < L['dealer'].get('mdape', 99) and abs(C['dealer'].get('bias', 99)) < abs(L['dealer'].get('bias', 99))
          and C['all']['cov'] >= L['all']['cov'] and C['all']['n'] >= 1000)
    print('GATE', 'ACCEPT' if ok else 'REJECT')
    sys.exit(0 if ok else 2)
