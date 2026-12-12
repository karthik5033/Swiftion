"""Ops Copilot tools. The same functions back the MCP server (mcp_server.py) and the in-app copilot.

Every tool works on a *copy* of the simulation (a fork), never on live dispatch: the copilot is advisory.
Tables going to an LLM are TOON-encoded to save tokens (see copilot.toon).
"""
import threading

from . import decision_log, engine, metrics, scenarios

_PATCH_LOCK = threading.Lock()
_RUNS = {}  # run_id -> kpi dict, so compare_kpis can refer to earlier forks
_LOCK = threading.Lock()

EVENT_TYPES = ("rain", "riders_off", "stockout", "surge", "traffic", "gated")


def event_overrides(events):
    """Turn [{"type": ..., ...}] events into scenario overrides. Minutes are from 17:30 (0..180)."""
    ov = {}
    for e in events or []:
        kind, at = e.get("type"), int(e.get("at_min", 60))
        if kind == "rain":
            ov["rain"] = (at, at + int(e.get("duration_min", 60)))
        elif kind == "riders_off":
            ov["riders_off_at"] = (at, int(e.get("count", 8)))
        elif kind == "stockout":
            ov["stockout"] = {"store": e.get("store", "S2"), "skus": [0, 1, 2], "from": at}
        elif kind == "surge":
            ov["surge"] = (at, 180, float(e.get("multiplier", 1.5)))
        elif kind == "traffic":
            ov["traffic"] = (at, at + int(e.get("duration_min", 60)), float(e.get("speed", 0.7)))
        elif kind == "gated":
            ov["gated_share"] = float(e.get("share", 0.7))
        else:
            raise ValueError(f"Unknown event type '{kind}'. Use one of {', '.join(EVENT_TYPES)}.")
    return ov


def run_with(base_scenario_id, overrides, seed=7, fleet="rushless", levers=None, policy=None):
    """Run a forked copy of a scenario with overrides (same order stream as the base scenario)."""
    if base_scenario_id not in scenarios.SCENARIOS:
        raise KeyError(f"Unknown scenario '{base_scenario_id}'")
    base = scenarios.SCENARIOS[base_scenario_id]
    with _PATCH_LOCK:
        scenarios.SCENARIOS["_copilot"] = {**base, **overrides, "demand_id": base_scenario_id,
                                           "name": f"{base['name']} (fork)", "tags": [*base.get("tags", []), "fork"]}
        try:
            sim = engine.Sim("_copilot", seed=seed, fleet=fleet, levers=levers)
        finally:
            scenarios.SCENARIOS.pop("_copilot", None)
    sim.policy = dict(policy or {})
    return sim.run()


def _remember(run_id, kpi):
    with _LOCK:
        _RUNS[run_id] = kpi
        while len(_RUNS) > 200:
            _RUNS.pop(next(iter(_RUNS)))


# ---------------- tools ----------------
def get_state(scenario="normal_weekday", seed=7, minute=90):
    """Snapshot of stores, riders and open orders at a sim minute (0 = 17:30)."""
    sim = engine.Sim(scenario, seed=seed, fleet="rushless")
    while sim.t < min(max(0, minute), sim.minutes):
        sim.step()
    k = metrics.kpi(sim)
    return {
        "clock_min": round(sim.t), "scenario": scenario, "seed": seed,
        "kpi": {x: k[x] for x in ("avg_min", "on_time_pct", "cost_per_order", "delivered")},
        "stores": [{"id": s.id, "name": s.name, "queue": len(s.queue) + len(s.picking),
                    "stock_out": len(s.out_of_stock), "done": s.done} for s in sim.stores.values()],
        "riders": [{"id": r.id, "status": r.status, "orders": r.orders_done, "km": round(r.km, 1),
                    "fatigue": round(min(1.0, r.work_streak / engine.BREAK_AFTER), 2)} for r in sim.riders],
        "open_orders": [{"id": o.id, "store": o.store, "status": o.status, "age_min": round(sim.t - o.t, 1),
                         "eta": f"{o.eta_lo:.0f}-{o.eta_hi:.0f}"} for o in sim.orders
                        if o.status not in ("delivered", "cancelled")][:40],
    }


def fork_sim(scenario="normal_weekday", seed=7, events=None, policy=None):
    """Fork the scenario with injected events, run baseline and RushLess on the fork, return both KPIs."""
    ov = event_overrides(events)
    b = metrics.kpi(run_with(scenario, ov, seed, "baseline"))
    r = metrics.kpi(run_with(scenario, ov, seed, "rushless", policy=policy))
    keep = ("avg_min", "p90_min", "on_time_pct", "cost_per_order", "cancelled", "eta_mae", "coverage")
    run_id = f"{scenario}:{seed}:{len(_RUNS)}"
    _remember(run_id + ":baseline", b)
    _remember(run_id + ":rushless", r)
    return {"run_id": run_id, "events": events or [], "baseline": {k: b[k] for k in keep}, "rushless": {k: r[k] for k in keep}}


def inject_event(event_type, at_min=60, **params):
    """Validate one event and return it in the form fork_sim expects (nothing live is changed)."""
    e = {"type": event_type, "at_min": at_min, **params}
    event_overrides([e])
    return e


def compare_kpis(run_a, run_b):
    """Delta table between two remembered runs (ids from fork_sim, suffixed :baseline or :rushless)."""
    a, b = _RUNS.get(run_a), _RUNS.get(run_b)
    if a is None or b is None:
        raise KeyError("Unknown run id; call fork_sim first")
    return [{"kpi": k, "a": a[k], "b": b[k], "delta": round(b[k] - a[k], 2)}
            for k in ("avg_min", "p90_min", "on_time_pct", "cost_per_order", "cancelled")]


def test_policies(scenario="normal_weekday", seed=7, events=None, overrides=None, full_kpi=None):
    """Try operator policies on the forked scenario and rank them (on-time first, then cost)."""
    ov = {**event_overrides(events), **(overrides or {})}
    options = [
        ("Full RushLess (adaptive)", {}, None, {}),
        ("Bigger batches now", {}, None, {"batch": "big"}),
        ("Push Gate-Meet to 60% uptake", {"gate_meet_uptake": 0.6}, None, {}),
    ]
    rows = []
    for name, extra, levers, pol in options:
        k = full_kpi if (full_kpi is not None and not extra and levers is None and not pol) else metrics.kpi(run_with(scenario, {**ov, **extra}, seed, "rushless", levers=levers, policy=pol))
        rows.append({"policy": name, "on_time_pct": k["on_time_pct"], "avg_min": k["avg_min"],
                     "cost_per_order": k["cost_per_order"], "cancelled": k["cancelled"]})
    rows.sort(key=lambda r: (-r["on_time_pct"], r["cost_per_order"]))
    return rows


def explain_order(scenario="normal_weekday", seed=7, order_id="O0100"):
    """Plain-language reasons for one order's store, rider, batch and ETA (from the decision log)."""
    return decision_log.explain(scenario, seed, order_id)
