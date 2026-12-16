#!/usr/bin/env bash
# Weekly engine rebuild (eng-6, 2026-12-16): own-comps comparables + pm-1 price model + bc-1 bias correction, all from the full
# harvest in public.market_listings (read through the harvest-ingest function's read-only "export" action with the harvest token;
# no service-role key), gated on a time-held-out backtest against the LIVE engine.
#   CUT = holdout start (default: the later of the live data's collection date + 1 day and today - 14 days)
#   CAL = CUT - 14 days (bias-calibration window [CAL, CUT) for the gated candidate)
#   1. candidate-cut: own-comps + pm-1 trained on adverts first seen before CUT, bias fitted on [CAL, CUT) by an engine trained
#      before CAL; live and candidate-cut are replayed on adverts first seen on/after CUT (relists of either build's data dropped).
#   2. ACCEPT only if dealer median error AND |dealer bias| both improve and coverage does not drop (scripts/accuracy/compare.py).
#   3. If accepted: the shipped build is trained on ALL adverts; its bias table is fitted on the candidate-cut's replay of the
#      holdout (adverts that engine had not seen). Files are written into the repo; the workflow commits them.
# Env: MARKET_DIR (skip the export and use these JSON pages), CUT, WORK, MAX_PER_CELL (own-comps cap, default 4). Prints ACCEPTED/REJECTED.
set -euo pipefail
cd "$(dirname "$0")/../.."
REPO="$PWD"; SH="$REPO/supabase/functions/_shared"
export WORK="${WORK:-$(mktemp -d)}"
export MAX_PER_CELL="${MAX_PER_CELL:-4}"
export PM_TE_MIN_TRIM="${PM_TE_MIN_TRIM:-3}"   # pm-1 trim buckets need >= 3 adverts (bundle size + noise)
MAX_FUNCTIONS_BYTES="${MAX_FUNCTIONS_BYTES:-4400000}"   # Lovable/Supabase deploy limit is 4.5 MiB per function upload (all of supabase/functions)
if [ -z "${MARKET_DIR:-}" ]; then
  export MARKET_DIR="$WORK/market"; node scripts/harvest/market_sync.mjs export --out="$MARKET_DIR"
fi
LIVE_DATE="$(grep -o 'OWN_COMPS_COLLECTED = "[0-9-]*"' "$SH/ownCompsData.ts" | grep -o '[0-9-]\{10\}')"
if [ -z "${CUT:-}" ]; then
  A="$(date -u -d "$LIVE_DATE + 1 day" +%F)"; B="$(date -u -d "14 days ago" +%F)"
  CUT="$([ "$A" \> "$B" ] && echo "$A" || echo "$B")"
fi
CAL="$(date -u -d "$CUT - 14 days" +%F)"
echo "live data collected $LIVE_DATE; calibration window [$CAL, $CUT); holdout >= $CUT"

build() { # build <name> <TRAIN_BEFORE or empty>: own-comps + pm-1 into $WORK/<name>/_shared (copy of the repo's _shared)
  local W="$WORK/$1"
  mkdir -p "$W/_shared"; cp -r "$SH/." "$W/_shared/"
  ( export WORK="$W"; export TRAIN_BEFORE="$2"
    python3 scripts/owncomps/build_listings.py
    python3 scripts/owncomps/clean.py > "$W/clean.log" 2>&1
    deno run -A scripts/owncomps/gen.ts
    TS_OUT="$W/priceModelData.ts" python3 scripts/pricemodel/train_market.py )
  cp "$W/ownCompsData.ts" "$W/priceModelData.ts" "$W/_shared/"
}
replay() { # replay <shared dir> <from> <to> <out> [nobias]
  SHARED="$1" MARKET="$MARKET_DIR" FROM="$2" TO="$3" OUT="$4" NOBIAS="${5:-}" deno run -A scripts/accuracy/replay.ts
}
EMPTY_BIAS='export const BIAS_CAL = { version: "bc-0", fitted: "", window: "", clip: 0.25, private: { full: {}, coarse: {}, global: 0 }, dealer: { full: {}, coarse: {}, global: 0 } } as const;'
build cal "$CAL"
echo "$EMPTY_BIAS" > "$WORK/cal/_shared/biasCalData.ts"
replay "$WORK/cal/_shared" "$CAL" "$CUT" "$WORK/cal_window.json" 1
build cut "$CUT"
python3 scripts/accuracy/fit_bias.py "$WORK/cal_window.json" "$WORK/cut/_shared/biasCalData.ts" "first seen $CAL to $CUT (excl.)"
replay "$SH" "$CUT" 9999 "$WORK/live.json"
replay "$WORK/cut/_shared" "$CUT" 9999 "$WORK/candidate.json"
set +e
python3 scripts/accuracy/compare.py "$WORK/live.json" "$WORK/candidate.json" --gate --json "$WORK/gate.json"
rc=$?
set -e
if [ "$rc" != "0" ]; then echo "REJECTED: candidate is not better than the live engine on adverts first seen since $CUT; nothing changed"; exit 0; fi
# Shipped build: everything; bias fitted on the candidate-cut's figures (noBias) for the holdout it had not seen.
replay "$WORK/cut/_shared" "$CUT" 9999 "$WORK/cut_holdout_nobias.json" 1
build full ""
python3 scripts/accuracy/fit_bias.py "$WORK/cut_holdout_nobias.json" "$WORK/full/biasCalData.ts" "first seen $CUT to $(date -u +%F)"
mkdir -p "$WORK/orig"; cp "$SH/ownCompsData.ts" "$SH/priceModelData.ts" "$SH/biasCalData.ts" "$SH/priceModel.parity.json" "$WORK/orig/"
cp "$WORK/full/ownCompsData.ts" "$WORK/full/priceModelData.ts" "$WORK/full/biasCalData.ts" "$SH/"
cp "$WORK/full/pm_parity.json" "$SH/priceModel.parity.json"
FN_BYTES="$(du -sb "$REPO/supabase/functions" | cut -f1)"
if [ "$FN_BYTES" -gt "$MAX_FUNCTIONS_BYTES" ]; then
  cp "$WORK/orig/"* "$SH/"
  echo "REJECTED: rebuilt data would make supabase/functions $FN_BYTES bytes (> $MAX_FUNCTIONS_BYTES; edge-function deploys would fail); nothing changed"; exit 0
fi
python3 - "$WORK/gate.json" "$CUT" "$LIVE_DATE" <<'PY'
import json, sys, datetime
g = json.load(open(sys.argv[1]))
rec = {'run': str(datetime.date.today()), 'holdout_from': sys.argv[2], 'live_data': sys.argv[3],
       'live': {k: g[0][k] for k in ('all', 'dealer', 'private')}, 'candidate': {k: g[1][k] for k in ('all', 'dealer', 'private')}}
json.dump(rec, open('scripts/accuracy/last_eval.json', 'w'), indent=1)
open('scripts/accuracy/history.jsonl', 'a').write(json.dumps(rec) + '\n')
PY
echo "ACCEPTED"
