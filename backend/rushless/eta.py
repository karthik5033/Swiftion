"""Promise Engine: LightGBM quantile ETAs with conformal calibration.

  point estimate   LightGBM, L1 objective (median), used for routing and for the ETA-error KPI
  window           LightGBM 5% and 95% quantile models, widened by split-conformal (CQR) on held-out
                   seeds so that ~90% of deliveries land inside the promised window, then nudged live
                   by adaptive conformal inference (Gibbs & Candes 2021) when conditions drift

    python -m rushless.eta          (from backend/) generates simulator logs, trains, calibrates, tests

Training, calibration and test use disjoint seeds (101-118 / 119-124 / 1-5). Features are only what the
dispatcher knows when the customer checks out.
"""
import json
import math
import pathlib
import time

from . import engine, geo, scenarios

DATA = pathlib.Path(__file__).parent / "data"
ALPHA = 0.10
NAMES = ["ready_in", "ride", "rider_eta", "waiting", "free", "pressure", "online", "raining", "minute",
         "items", "is_cart", "store_backlog", "store_waiting", "recent_avg", "speed", "gated", "gate_meet",
         "batched_share"]


def features(sim, o, store):
    free = [r for r in sim.riders if r.free]
    waiting = [x for x in sim.orders if x.rider is None and x.status in ("placed", "picking", "ready")]
    recent = sim.recent_done[-20:]
    return [
        sim.ready_eta(o) - o.t,
        sim.travel(store.pos, o.pos),
        min((sim.travel(r.pos, store.pos) for r in free), default=12.0),
        len(waiting),
        len(free),
        len(waiting) / max(1, len(free)),
        sum(1 for r in sim.riders if not r.offline),
        1.0 if sim.raining() else 0.0,
        o.t,
        len(o.items),
        1.0 if store.mobile else 0.0,
        len(store.queue) + len(store.picking),
        sum(1 for x in waiting if x.store == store.id),
        sum(recent) / len(recent) if recent else 10.0,
        sim._speed,
        1.0 if o.gated else 0.0,
        1.0 if o.gate_meet and "society" in sim.levers else 0.0,
        sim.batched_share(),
    ]


# ---------------- training ----------------
def collect(seeds, scen_ids=None):
    X, y = [], []
    for sid in scen_ids or list(scenarios.SCENARIOS):
        for seed in seeds:
            sim = engine.Sim(sid, seed, "rushless")
            sim.collect_eta = True
            sim.run()
            for o, f in sim.eta_log:
                if o.status == "delivered":
                    X.append(f)
                    y.append(o.t_done - o.t)
    return X, y


def train():
    import lightgbm as lgb
    import numpy as np
    t0 = time.time()
    Xtr, ytr = collect(range(101, 119))
    Xca, yca = collect(range(119, 125))
    Xte, yte = collect(range(1, 6))
    print(f"logs: train {len(ytr)}, calib {len(yca)}, test {len(yte)} deliveries ({time.time() - t0:.0f}s)")
    Xtr, Xca, Xte = (np.array(a, dtype=float) for a in (Xtr, Xca, Xte))
    ytr, yca, yte = (np.array(a, dtype=float) for a in (ytr, yca, yte))
    common = dict(n_estimators=500, learning_rate=0.04, num_leaves=31, min_child_samples=25, subsample=0.8,
                  subsample_freq=1, colsample_bytree=0.9, random_state=7, verbose=-1)
    models = {"mid": lgb.LGBMRegressor(objective="l1", **common),
              "lo": lgb.LGBMRegressor(objective="quantile", alpha=ALPHA / 2, **common),
              "hi": lgb.LGBMRegressor(objective="quantile", alpha=1 - ALPHA / 2, **common)}
    for k, m in models.items():
        m.fit(Xtr, ytr, feature_name=NAMES)
        m.booster_.save_model(str(DATA / f"eta_{k}.txt"))
    # split-conformal (CQR): score = how far the truth falls outside the raw quantile band
    lo, hi = models["lo"].predict(Xca), models["hi"].predict(Xca)
    scores = np.sort(np.maximum(lo - yca, yca - hi))
    n = len(scores)
    qhat = float(scores[min(n - 1, math.ceil((1 - ALPHA) * (n + 1)) - 1)])
    mid, lo, hi = (models[k].predict(Xte) for k in ("mid", "lo", "hi"))
    cover = float(np.mean((yte >= lo - qhat) & (yte <= hi + qhat)))
    report = {"alpha": ALPHA, "qhat_min": round(qhat, 3), "train": int(len(ytr)), "calib": int(len(yca)), "test": int(len(yte)),
              "test_mae_min": round(float(np.abs(mid - yte).mean()), 3),
              "test_coverage_pct": round(100 * cover, 1),
              "test_mean_width_min": round(float(np.mean(hi - lo + 2 * qhat)), 2),
              "features": NAMES,
              "importance": dict(sorted(zip(NAMES, models["mid"].booster_.feature_importance("gain").round(1).tolist()),
                                        key=lambda kv: -kv[1])[:8])}
    (DATA / "eta_conformal.json").write_text(json.dumps(report, indent=2))
    return report


# ---------------- runtime ----------------
_M = None


def model():
    global _M
    if _M is None:
        try:
            import lightgbm as lgb
            cfg = json.loads((DATA / "eta_conformal.json").read_text())
            _M = {k: lgb.Booster(model_file=str(DATA / f"eta_{k}.txt")) for k in ("mid", "lo", "hi")}
            _M["qhat"] = cfg["qhat_min"]
        except Exception:
            _M = False
    return _M


def predict(f):
    """-> (point, lo, hi) in minutes before the live adaptive adjustment, or None if no model."""
    m = model()
    if not m:
        return None
    row = [f]
    mid, lo, hi = (float(m[k].predict(row)[0]) for k in ("mid", "lo", "hi"))
    return mid, min(lo, mid) - m["qhat"], max(hi, mid) + m["qhat"]


if __name__ == "__main__":
    print(json.dumps(train(), indent=2))
