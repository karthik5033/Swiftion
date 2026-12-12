"""Demand forecasting for repositioning and micro-depot parking.

Zones are the six residential hotspots; demand is counted in 5-minute buckets and the target is
"orders in this zone over the next 20 minutes". Three forecasters are compared on held-out seeds:

  naive      orders in the last 20 minutes (persistence)
  lightgbm   gradient-boosted trees on recent counts, time of day, yesterday's curve, and known
             covariates (rain forecast, scheduled match)
  chronos2   Amazon Chronos-2 zero-shot foundation model (CPU), same history and covariates

    python -m rushless.forecast            (from backend/) trains LightGBM and writes the benchmark

The simulator uses the benchmark winner that is cheap enough to run every 5 sim-minutes; LightGBM is
the default. Set RUSHLESS_FORECASTER=chronos2 to run Chronos-2 live (needs torch + chronos-forecasting).
Forecasts are causal: the simulator only feeds orders that have already been placed.
"""
import json
import math
import os
import pathlib
import time

from . import engine, geo, scenarios

DATA = pathlib.Path(__file__).parent / "data"
BUCKET = 5          # minutes per bucket
HORIZON = 4         # buckets ahead (20 min)
N_BUCKETS = 36      # 180-minute evening peak
ZONES = len(geo.HOTSPOTS)
PREV_DAYS = 3


def zone_of(pos):
    return min(range(ZONES), key=lambda z: geo.km(pos, (geo.HOTSPOTS[z][1], geo.HOTSPOTS[z][2])))


def counts(orders, minutes=180):
    """orders (dicts or Orders) -> [zone][bucket] counts."""
    nb = int(math.ceil(minutes / BUCKET))
    c = [[0] * nb for _ in range(ZONES)]
    for o in orders:
        t = o["t"] if isinstance(o, dict) else o.t
        pos = (o["lat"], o["lon"]) if isinstance(o, dict) else o.pos
        b = int(t // BUCKET)
        if 0 <= b < nb:
            c[zone_of(pos)][b] += 1
    return c


def covariates(sc, b):
    """Known-in-advance flags for bucket b: raining (weather forecast) and scheduled surge multiplier."""
    t = b * BUCKET + BUCKET / 2
    rain = 1.0 if sc.get("rain") and sc["rain"][0] <= t < sc["rain"][1] else 0.0
    surge = sc["surge"][2] if sc.get("surge") and sc["surge"][0] <= t < sc["surge"][1] else 1.0
    return rain, surge


def history(seed):
    """Previous normal weekdays for the same zone (what an operator would have on file)."""
    sc = scenarios.get("normal_weekday")
    return [counts(engine.generate_orders(sc, 10_000 + seed * 10 + k, 180)) for k in range(PREV_DAYS)]


def features(z, b, today, prev, sc):
    """Feature row for zone z, forecasting buckets b..b+HORIZON-1 from data before bucket b."""
    last = [today[z][b - k] if b - k >= 0 else 0 for k in (1, 2, 3, 4)]
    so_far = sum(today[z][:b])
    yday_next = sum(sum(p[z][b:b + HORIZON]) for p in prev) / len(prev)
    yday_last = sum(sum(p[z][max(0, b - 4):b]) for p in prev) / len(prev)
    rain_now, _ = covariates(sc, b - 1) if b > 0 else (0.0, 1.0)
    fut = [covariates(sc, b + k) for k in range(HORIZON)]
    return [z, geo.HOTSPOTS[z][0], b, *last, so_far / max(1, b), yday_next, yday_last,
            sum(last) / max(yday_last, 0.5), rain_now, sum(f[0] for f in fut) / HORIZON,
            sum(f[1] for f in fut) / HORIZON]


def build_rows(scen_ids, seeds):
    X, y, meta = [], [], []
    for sid in scen_ids:
        sc = scenarios.get(sid)
        for seed in seeds:
            today = counts(engine.generate_orders(sc, seed, 180))
            prev = history(seed)
            for b in range(4, N_BUCKETS - HORIZON + 1):
                for z in range(ZONES):
                    X.append(features(z, b, today, prev, sc))
                    y.append(sum(today[z][b:b + HORIZON]))
                    meta.append((sid, seed, z, b))
    return X, y, meta


def train(seeds=range(101, 161)):
    import lightgbm as lgb
    X, y, _ = build_rows(list(scenarios.SCENARIOS), seeds)
    model = lgb.LGBMRegressor(objective="poisson", n_estimators=300, learning_rate=0.05, num_leaves=31,
                              min_child_samples=20, subsample=0.8, subsample_freq=1, colsample_bytree=0.9,
                              random_state=7, verbose=-1)
    model.fit(X, y)
    model.booster_.save_model(str(DATA / "forecast_lgbm.txt"))
    return model


def chronos_predict(rows_ctx, pipe):
    """rows_ctx: list of (context list, past_cov dict, future_cov dict) -> list of 20-min sums."""
    import numpy as np
    inputs = [{"target": np.array(ctx, dtype="float32"),
               "past_covariates": {k: np.array(v, dtype="float32") for k, v in pc.items()},
               "future_covariates": {k: np.array(v, dtype="float32") for k, v in fc.items()}}
              for ctx, pc, fc in rows_ctx]
    out = []
    for i in range(0, len(inputs), 256):
        q, mean = pipe.predict_quantiles(inputs[i:i + 256], prediction_length=HORIZON, quantile_levels=[0.5])
        out += [float(np.clip(m.squeeze(0).numpy(), 0, None).sum()) for m in mean]
    return out


def chronos_context(z, b, today, prev, sc):
    """History = previous normal days followed by today so far (5-min buckets), plus covariates."""
    normal = scenarios.get("normal_weekday")
    ctx, rain, surge = [], [], []
    for p in prev:
        ctx += p[z][:N_BUCKETS]
        for k in range(N_BUCKETS):
            r, s = covariates(normal, k)
            rain.append(r); surge.append(s)
    ctx += today[z][:b]
    for k in range(b):
        r, s = covariates(sc, k)
        rain.append(r); surge.append(s)
    fut = [covariates(sc, b + k) for k in range(HORIZON)]
    return ctx, {"rain": rain, "surge": surge}, {"rain": [f[0] for f in fut], "surge": [f[1] for f in fut]}


def benchmark(test_seeds=range(1, 6), with_chronos=True):
    import lightgbm as lgb
    import numpy as np
    booster = lgb.Booster(model_file=str(DATA / "forecast_lgbm.txt"))
    X, y, meta = build_rows(list(scenarios.SCENARIOS), test_seeds)
    y = np.array(y, dtype=float)
    pred = {"naive": np.array([sum(r[3:7]) for r in X], dtype=float),
            "lightgbm": booster.predict(np.array(X, dtype=float))}
    timing = {}
    if with_chronos:
        try:
            from chronos import Chronos2Pipeline
            pipe = Chronos2Pipeline.from_pretrained("amazon/chronos-2", device_map="cpu")
            cache = {}
            ctxs = []
            for sid, seed, z, b in meta:
                if (sid, seed) not in cache:
                    sc = scenarios.get(sid)
                    cache[(sid, seed)] = (counts(engine.generate_orders(sc, seed, 180)), history(seed), sc)
                today, prev, sc = cache[(sid, seed)]
                ctxs.append(chronos_context(z, b, today, prev, sc))
            t0 = time.perf_counter()
            pred["chronos2"] = np.array(chronos_predict(ctxs, pipe))
            timing["chronos2_ms_per_series"] = round((time.perf_counter() - t0) * 1000 / len(ctxs), 2)
        except Exception as e:  # torch / weights unavailable: report it instead of failing
            timing["chronos2_error"] = f"{type(e).__name__}: {e}"[:200]
    res = {"target": "orders per zone over the next 20 min", "zones": ZONES, "test_seeds": list(test_seeds),
           "n": int(len(y)), "mean_actual": round(float(y.mean()), 3), "models": {}, "by_scenario": {}, **timing}
    for name, p in pred.items():
        res["models"][name] = {"mae": round(float(np.abs(p - y).mean()), 3),
                               "rmse": round(float(np.sqrt(((p - y) ** 2).mean())), 3)}
    for sid in scenarios.SCENARIOS:
        idx = np.array([m[0] == sid for m in meta])
        res["by_scenario"][sid] = {name: round(float(np.abs(p[idx] - y[idx]).mean()), 3) for name, p in pred.items()}
    res["winner"] = min(res["models"], key=lambda k: res["models"][k]["mae"])
    (DATA / "forecast_benchmark.json").write_text(json.dumps(res, indent=2))
    return res


# ---------------- runtime ----------------
_BOOSTER = None


def _booster():
    global _BOOSTER
    if _BOOSTER is None:
        try:
            import lightgbm as lgb
            _BOOSTER = lgb.Booster(model_file=str(DATA / "forecast_lgbm.txt"))
        except Exception:
            _BOOSTER = False
    return _BOOSTER


class LiveForecaster:
    """Per-simulation forecaster. Call update() with placed orders; zone_forecast() is cached per bucket."""

    def __init__(self, sc, seed):
        self.sc, self.seed = sc, seed
        self.today = [[0] * (int(sc.get("minutes", 180) // BUCKET) + 12) for _ in range(ZONES)]
        self.prev = None
        self._cache = {}
        self.kind = os.environ.get("RUSHLESS_FORECASTER", "lightgbm")
        self._pipe = None

    def observe(self, o):
        b = int(o.t // BUCKET)
        if 0 <= b < len(self.today[0]):
            self.today[zone_of(o.pos)][b] += 1

    def zone_forecast(self, t):
        b = min(int(t // BUCKET), len(self.today[0]) - 1)
        f = self._cache.get(b)
        if f is not None:
            return f
        if self.prev is None:
            self.prev = history(self.seed)
        f = None
        if self.kind == "chronos2":
            f = self._chronos(b)
        if f is None:
            bst = _booster()
            if bst:
                f = [max(0.0, float(v)) for v in bst.predict([features(z, b, self.today, self.prev, self.sc) for z in range(ZONES)])]
            else:  # no model on disk: persistence forecast
                f = [float(sum(self.today[z][max(0, b - 4):b])) for z in range(ZONES)]
        self._cache = {b: f}
        return f

    def _chronos(self, b):
        try:
            if self._pipe is None:
                from chronos import Chronos2Pipeline
                self._pipe = Chronos2Pipeline.from_pretrained("amazon/chronos-2", device_map="cpu")
            return chronos_predict([chronos_context(z, b, self.today, self.prev, self.sc) for z in range(ZONES)], self._pipe)
        except Exception:
            self.kind = "lightgbm"
            return None

    def at(self, pos, t, horizon=20):
        """Expected orders near `pos` over `horizon` minutes: zone forecasts spread with a distance kernel."""
        f = self.zone_forecast(t)
        w = [math.exp(-geo.km(pos, (h[1], h[2])) ** 2 / 1.2) for h in geo.HOTSPOTS]
        return sum(fz * wz for fz, wz in zip(f, w)) * horizon / (HORIZON * BUCKET)


if __name__ == "__main__":
    import sys
    t0 = time.time()
    train()
    print(f"trained LightGBM forecaster in {time.time() - t0:.1f}s")
    r = benchmark(with_chronos="--no-chronos" not in sys.argv)
    print(json.dumps({k: r[k] for k in ("models", "winner") if k in r}, indent=2), r.get("chronos2_ms_per_series"), r.get("chronos2_error", ""))
