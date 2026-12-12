"""Engine regression tests: determinism, honest utilisation, input validation."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient

from app import app
from rushless import engine, geo, metrics


def _clear_memos():
    geo._NF.clear()
    m = geo._matrix()
    if m:
        m["cache"].clear()


def test_same_seed_same_numbers_regardless_of_run_order():
    # the server runs many simulations in one process; memo caches must not change results
    _clear_memos()
    cold = metrics.kpi(engine.Sim("normal_weekday", seed=1, fleet="rushless").run())
    engine.Sim("monsoon_evening", seed=7, fleet="rushless").run()  # warm caches with other points
    warm = metrics.kpi(engine.Sim("normal_weekday", seed=1, fleet="rushless").run())
    for k in ("avg_min", "on_time_pct", "cost_per_order", "eta_mae"):
        assert cold[k] == warm[k], k


def test_utilisation_counts_minutes_actually_online():
    # monsoon evening logs riders off mid-run; utilisation must stay a real percentage
    sim = engine.Sim("monsoon_evening", seed=3, fleet="baseline").run()
    k = metrics.kpi(sim)
    assert 0 < k["utilisation"] <= 100
    assert sum(r.online_min for r in sim.riders) <= len(sim.riders) * sim.t + 1e-6


def test_negative_seed_is_rejected_not_a_500():
    client = TestClient(app)
    res = client.post("/api/sim/compare", json={"scenario": "normal_weekday", "seed": -5})
    assert res.status_code == 422
    res = client.get("/api/riders", params={"scenario": "normal_weekday", "seed": -1})
    assert res.status_code == 422
