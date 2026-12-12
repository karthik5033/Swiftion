"""Reproducible evaluation: everything the brief asks us to prove, written to data/results.json and
docs/RESULTS.md.

    python -m rushless.evaluate            (from backend/; uses all CPU cores, a few minutes)

1. Judge sweep: 7 scenario cards x seeds 1-10, baseline vs RushLess on identical orders.
2. Lever ablation: cumulative waterfall (each lever added in order), seeds 1-5, every scenario.
3. Full operating day (08:00-24:00, ~3,000 orders, two rider shifts), seeds 1-3.
4. Stress test: a burst that pushes 500+ orders open at once; we record dispatch time per tick and
   checkout decision time per order while that many orders are open.
"""
import hashlib
import json
import pathlib
import statistics as st
import sys
import time
from concurrent.futures import ProcessPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))

from rushless import engine, metrics, scenarios  # noqa: E402

KEYS = ("avg_min", "p90_min", "on_time_pct", "cost_per_order", "cancelled", "orders", "delivered",
        "eta_mae", "coverage", "decision_ms", "gini", "utilisation")
SEEDS = list(range(1, 11))


def _run(args):
    scen, seed, fleet, levers = args
    t0 = time.perf_counter()
    sim = engine.Sim(scen, seed, fleet, levers).run()
    k = metrics.kpi(sim)
    out = {x: k[x] for x in KEYS}
    out["max_tick_ms"] = round(max(sim.decision_ms or [0]), 2)
    out["wall_s"] = round(time.perf_counter() - t0, 2)
    return (scen, seed, fleet, tuple(levers) if levers is not None else None), out


def _agg(rows, key):
    xs = [r[key] for r in rows]
    return {"mean": round(st.fmean(xs), 2), "std": round(st.pstdev(xs), 2)}


def pass_flags(b, r):
    faster = 100 * (b["avg_min"] - r["avg_min"]) / b["avg_min"]
    on_time = 100 * (r["on_time_pct"] - b["on_time_pct"]) / max(b["on_time_pct"], 1e-9)
    return {"faster_pct": round(faster, 1), "on_time_gain_pct": round(on_time, 1),
            "on_time_gain_pts": round(r["on_time_pct"] - b["on_time_pct"], 1),
            "cost_change_pct": round(100 * (r["cost_per_order"] - b["cost_per_order"]) / b["cost_per_order"], 1),
            "speed_target": faster >= 15.0, "on_time_target": on_time >= 20.0,
            "cost_ok": r["cost_per_order"] <= b["cost_per_order"],
            "meets_brief": (faster >= 15.0 or on_time >= 20.0) and r["cost_per_order"] <= b["cost_per_order"]}


def stress_test(seed=1, burst=650):
    """Push `burst` extra orders in over 4 minutes at 18:30 and time decisions while 500+ are open."""
    sim = engine.Sim("normal_weekday", seed, "rushless")
    sc = sim.sc
    extra = engine.generate_orders({**sc, "surge": None, "rain": None}, seed + 900, 4, start=60.0,
                                   extra_mult=burst / (sc["orders_per_hour"] / 60 * 4 * 1.05))
    for d in extra:
        sim.pending.append(engine.Order(sim.next_id, d))
        sim.next_id += 1
    sim.pending.sort(key=lambda o: o.t)
    orig_place, place_ms = sim.place, []

    def timed_place(o):
        t0 = time.perf_counter()
        orig_place(o)
        if open_now[0] >= 500:
            place_ms.append((time.perf_counter() - t0) * 1000)
    sim.place = timed_place
    open_now, tick_ms, peak = [0], [], 0
    while sim.t < 140:
        open_now[0] = sum(1 for o in sim.orders if o.status not in ("delivered", "cancelled"))
        peak = max(peak, open_now[0])
        n = len(sim.decision_ms)
        sim.step()
        if open_now[0] >= 500 and len(sim.decision_ms) > n:
            tick_ms.append(sim.decision_ms[-1])
    return {"burst_orders": len(extra), "peak_open_orders": peak, "ticks_with_500_plus_open": len(tick_ms),
            "dispatch_tick_ms": {"mean": round(st.fmean(tick_ms), 1) if tick_ms else None,
                                 "max": round(max(tick_ms), 1) if tick_ms else None},
            "checkout_decision_ms": {"mean": round(st.fmean(place_ms), 2) if place_ms else None,
                                     "max": round(max(place_ms), 2) if place_ms else None},
            "limit_ms": 2000,
            "passes": bool(tick_ms) and max(tick_ms) < 2000 and (not place_ms or max(place_ms) < 2000)}


COPILOT_QUESTION = "What if it pours in Koramangala at 7 pm and 8 riders log off?"


def copilot_example():
    """Record one real copilot turn for the landing page (seed 7)."""
    from rushless import copilot
    r = copilot.ask(COPILOT_QUESTION, "normal_weekday", 7)
    keep = ("avg_min", "on_time_pct", "cost_per_order", "cancelled")
    ex = {"question": COPILOT_QUESTION, "changes": r["plan"]["changes"], "recommended": r["plan"]["recommended"],
          "baseline": {k: r["result"]["baseline_kpi"][k] for k in keep},
          "rushless": {k: r["result"]["plan_kpi"][k] for k in keep},
          "policies": r["plan"]["policies"], "tokens": {k: r["tokens"][k] for k in ("json", "toon", "saved_pct")}}
    (ROOT / "data" / "copilot_example.json").write_text(json.dumps(ex, indent=2), encoding="utf-8")
    return ex


def main():
    t0 = time.time()
    jobs = [(s, seed, f, None) for s in scenarios.SCENARIOS for seed in SEEDS for f in ("baseline", "rushless")]
    abl = []
    for s in scenarios.SCENARIOS:
        for seed in range(1, 6):
            for i in range(1, len(scenarios.ALL_LEVERS)):  # the full set is already in the sweep
                abl.append((s, seed, "rushless", tuple(scenarios.ALL_LEVERS[:i])))
    day = [("full_day", seed, f, None) for seed in (1, 2, 3) for f in ("baseline", "rushless")]
    with ProcessPoolExecutor() as ex:
        res = dict(ex.map(_run, jobs + abl + day, chunksize=1))
    print(f"simulations done in {time.time() - t0:.0f}s")

    out = {"generated": time.strftime("%Y-%m-%d %H:%M"), "sla_min": engine.SLA, "seeds": SEEDS,
           "fleet": {"riders": scenarios.BASE["riders"], "stores": 4, "e_carts": engine.N_CARTS},
           "scenarios": {}, "ablation": {}, "full_day": {}}
    seed_hash = hashlib.sha256()
    for s in scenarios.SCENARIOS:
        B = [res[(s, seed, "baseline", None)] for seed in SEEDS]
        R = [res[(s, seed, "rushless", None)] for seed in SEEDS]
        for b, r in zip(B, R):
            seed_hash.update(json.dumps([b, r], sort_keys=True).encode())
        bm = {k: _agg(B, k) for k in KEYS}
        rm = {k: _agg(R, k) for k in KEYS}
        rm["max_tick_ms"] = {"max": max(r["max_tick_ms"] for r in R)}
        means_b = {k: v["mean"] for k, v in bm.items()}
        means_r = {k: v["mean"] for k, v in rm.items() if "mean" in v}
        out["scenarios"][s] = {"name": scenarios.SCENARIOS[s]["name"], "baseline": bm, "rushless": rm,
                               "check": pass_flags(means_b, means_r),
                               "per_seed": [{"seed": seed, "baseline_avg": b["avg_min"], "rushless_avg": r["avg_min"],
                                             "baseline_on_time": b["on_time_pct"], "rushless_on_time": r["on_time_pct"]}
                                            for seed, b, r in zip(SEEDS, B, R)]}
        steps = [{"lever": "baseline", "avg_min": round(st.fmean(b["avg_min"] for b in B[:5]), 2),
                  "on_time_pct": round(st.fmean(b["on_time_pct"] for b in B[:5]), 1)}]
        for i, lever in enumerate(scenarios.ALL_LEVERS, start=1):
            key = tuple(scenarios.ALL_LEVERS[:i])
            rows = [res[(s, seed, "rushless", key)] for seed in range(1, 6)] if i < len(scenarios.ALL_LEVERS) \
                else R[:5]
            steps.append({"lever": lever, "avg_min": round(st.fmean(r["avg_min"] for r in rows), 2),
                          "on_time_pct": round(st.fmean(r["on_time_pct"] for r in rows), 1)})
        out["ablation"][s] = steps
    DB = [res[("full_day", seed, "baseline", None)] for seed in (1, 2, 3)]
    DR = [res[("full_day", seed, "rushless", None)] for seed in (1, 2, 3)]
    out["full_day"] = {"seeds": [1, 2, 3], "baseline": {k: _agg(DB, k) for k in KEYS},
                       "rushless": {k: _agg(DR, k) for k in KEYS},
                       "check": pass_flags({k: _agg(DB, k)["mean"] for k in KEYS}, {k: _agg(DR, k)["mean"] for k in KEYS})}
    print("stress test ...")
    out["stress"] = stress_test()
    out["seed_hash"] = seed_hash.hexdigest()[:12]
    allc = [v["check"] for v in out["scenarios"].values()]
    out["summary"] = {
        "scenarios_meeting_brief": sum(c["meets_brief"] for c in allc), "scenarios": len(allc),
        "mean_faster_pct": round(st.fmean(c["faster_pct"] for c in allc), 1),
        "mean_on_time_gain_pts": round(st.fmean(c["on_time_gain_pts"] for c in allc), 1),
        "cost_never_higher": all(c["cost_ok"] for c in allc),
        "pooled_eta_mae": round(st.fmean(v["rushless"]["eta_mae"]["mean"] for v in out["scenarios"].values()), 2),
        "mean_coverage": round(st.fmean(v["rushless"]["coverage"]["mean"] for v in out["scenarios"].values()), 1),
        "max_dispatch_tick_ms": max(v["rushless"]["max_tick_ms"]["max"] for v in out["scenarios"].values()),
        "wall_s": round(time.time() - t0),
    }
    (ROOT / "data" / "results.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
    copilot_example()
    write_markdown(out)
    print(json.dumps(out["summary"], indent=2))
    print(json.dumps(out["stress"], indent=2))


def write_markdown(out):
    L = [f"# RushLess results (seeds 1-10, generated {out['generated']})", "",
         f"Baseline = nearest store + first available rider + fixed 10-minute promise. Both fleets get identical "
         f"orders, the same {out['fleet']['riders']} riders, the same 25 km/h cap and mandatory breaks. "
         f"On-time = delivered within {out['sla_min']:.0f} min (cancelled orders count as late). "
         f"Seed hash `{out['seed_hash']}`: rerun `python -m rushless.evaluate` and you get the same numbers.", "",
         "| Scenario | Avg min (base -> RushLess) | Faster | On-time % (base -> RushLess) | Cost Rs/order | ETA MAE | ETA coverage | Brief |",
         "|---|---|---|---|---|---|---|---|"]
    for s, v in out["scenarios"].items():
        b, r, c = v["baseline"], v["rushless"], v["check"]
        L.append(f"| {v['name']} | {b['avg_min']['mean']} -> **{r['avg_min']['mean']}** | {c['faster_pct']}% | "
                 f"{b['on_time_pct']['mean']} -> **{r['on_time_pct']['mean']}** ({c['on_time_gain_pct']:+}%) | "
                 f"{b['cost_per_order']['mean']} -> {r['cost_per_order']['mean']} | {r['eta_mae']['mean']} min | "
                 f"{r['coverage']['mean']}% | {'yes' if c['meets_brief'] else 'no'} |")
    sm, d, x = out["summary"], out["full_day"], out["stress"]
    L += ["", f"**{sm['scenarios_meeting_brief']} of {sm['scenarios']} scenarios meet the brief** (>=15% faster or >=20% more "
          f"on-time, cost not higher). Mean: {sm['mean_faster_pct']}% faster, +{sm['mean_on_time_gain_pts']} on-time points. "
          f"Cost per order never higher: {sm['cost_never_higher']}. ETA MAE averaged over scenarios: {sm['pooled_eta_mae']} min, "
          f"coverage {sm['mean_coverage']}%. Slowest dispatch tick in any run: {sm['max_dispatch_tick_ms']} ms.", "",
          "## Full operating day (08:00-24:00, seeds 1-3)", "",
          f"{d['baseline']['orders']['mean']:.0f} orders/day. Avg {d['baseline']['avg_min']['mean']} -> "
          f"**{d['rushless']['avg_min']['mean']} min** ({d['check']['faster_pct']}% faster), on-time "
          f"{d['baseline']['on_time_pct']['mean']}% -> **{d['rushless']['on_time_pct']['mean']}%**, cost "
          f"Rs {d['baseline']['cost_per_order']['mean']} -> {d['rushless']['cost_per_order']['mean']}, "
          f"ETA MAE {d['rushless']['eta_mae']['mean']} min.", "",
          "## Stress test (500+ open orders)", "",
          f"A burst of {x['burst_orders']} orders pushed open orders to {x['peak_open_orders']}. While 500+ were open, "
          f"a full dispatch tick (PyVRP batching + Hungarian matching for every store) took {x['dispatch_tick_ms']['mean']} ms "
          f"on average and {x['dispatch_tick_ms']['max']} ms at worst; a checkout decision (store choice + ETA window) took "
          f"{x['checkout_decision_ms']['mean']} ms (max {x['checkout_decision_ms']['max']} ms). Limit: 2,000 ms.", "",
          "## Lever ablation (avg minutes, seeds 1-5, levers added in order)", "",
          "| Scenario | " + " | ".join(st_["lever"] for st_ in next(iter(out["ablation"].values()))) + " |",
          "|---|" + "---|" * len(next(iter(out["ablation"].values())))]
    for s, steps in out["ablation"].items():
        L.append(f"| {scenarios.SCENARIOS[s]['name']} | " + " | ".join(str(x_["avg_min"]) for x_ in steps) + " |")
    docs = ROOT.parent.parent / "docs"
    docs.mkdir(exist_ok=True)
    (docs / "RESULTS.md").write_text("\n".join(L) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
