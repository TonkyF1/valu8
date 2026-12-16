"""Shared pm-1 training core (same features/params as train.py), importable without train.py's evaluation side effects."""
import os, numpy as np, pandas as pd, lightgbm as lgb
from features import base_frame, TargetEnc, oof_te, NUM, TE
JUNK = r"\bdeposit\b|per month|\bp/?m\b|\bpcm\b|£\s?\d+\s?(?:pm|a month)|for parts|parts only"
def clean_train(t):  # drop finance/deposit-style and parts-only prices from TRAINING rows only
    j = t.desc.fillna("").str.lower().str.contains(JUNK, regex=True) & (t.price < 2500); return t[~j]
P = dict(objective="regression", learning_rate=0.04, num_leaves=31, min_data_in_leaf=20, feature_fraction=0.8, bagging_fraction=0.8,
         bagging_freq=1, lambda_l2=1.0, verbose=-1, seed=1, num_threads=8)
ROUNDS = int(os.environ.get("ROUNDS", 900))
def fit(train, extra_params=None, rounds=ROUNDS):
    f = base_frame(train); y = np.log(train.price.values)
    X = pd.concat([f[NUM], oof_te(f, y)], axis=1).astype(float)
    te = TargetEnc().fit(f, y)
    m = lgb.train({**P, **(extra_params or {})}, lgb.Dataset(X, y, free_raw_data=False), rounds)
    return m, te
def predict(m, te, t):
    f = base_frame(t); X = pd.concat([f[NUM], te.transform(f)], axis=1).astype(float); return np.exp(m.predict(X))
BN = ["<2k", "2-5k", "5-10k", "10-20k", "20-40k", "40k+"]
def band(p): return BN[int(np.searchsorted([2000, 5000, 10000, 20000, 40000], p, side="right"))]
