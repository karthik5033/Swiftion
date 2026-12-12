"""KPIs from a finished (or running) Sim."""
from . import engine

PAY_PER_ORDER, PAY_PER_KM, IDLE_PER_HOUR, CART_PER_HOUR = 30.0, 7.0, 90.0, 150.0
GATE_MEET_DISCOUNT = 10.0  # Rs off for customers who meet the rider at the gate


def _pct(xs, q):
    if not xs:
        return 0.0
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(q * len(xs)))]


def gini(xs):
    xs = sorted(xs)
    n, s = len(xs), sum(xs)
    if not n or not s:
        return 0.0
    return sum((2 * (i + 1) - n - 1) * x for i, x in enumerate(xs)) / (n * s)


def kpi(sim):
    done = [o for o in sim.orders if o.status == "delivered"]
    times = [o.t_done - o.t for o in done]
    n = len(done)
    km = sum(r.km for r in sim.riders)
    online_min = sum(r.online_min for r in sim.riders)
    online_h = online_min / 60
    # riders are paid for every online hour (same fleet size both sides) plus per order and per km
    cost = PAY_PER_ORDER * n + PAY_PER_KM * km + IDLE_PER_HOUR * online_h * 0.25
    cost += GATE_MEET_DISCOUNT * sum(1 for o in done if o.gate_meet)
    cost += CART_PER_HOUR * sum(s.active_min for s in sim.stores.values() if s.mobile) / 60  # staffed hours only
    shift = max(online_min, 1.0)
    in_win = [o for o in done if o.eta_lo is not None and o.eta_lo - 0.5 <= o.t_done - o.t <= o.eta_hi + 0.5]
    ms = sim.decision_ms or [0]
    return {
        "avg_min": round(sum(times) / n, 2) if n else 0.0,
        "p90_min": round(_pct(times, 0.9), 2),
        "on_time_pct": round(100 * sum(1 for x in times if x <= engine.SLA) / max(1, n + _cancelled(sim)), 1),
        "cost_per_order": round(cost / n, 1) if n else 0.0,
        "breaches": sum(r.speed_breaches for r in sim.riders),
        "breaks": sum(r.breaks for r in sim.riders),
        "max_speed": round(max((r.max_speed for r in sim.riders), default=0), 1),
        "orders": len(sim.orders),
        "delivered": n,
        "cancelled": _cancelled(sim),
        "utilisation": round(100 * sum(r.busy for r in sim.riders) / shift, 1),
        "gini": round(gini([r.orders_done for r in sim.riders]), 3),
        "eta_mae": round(sum(abs((o.t_done - o.t) - (o.est if sim.fleet == "rushless" else 10.0)) for o in done) / n, 2) if n else 0.0,
        "coverage": round(100 * len(in_win) / n, 1) if n else 0.0,
        "decision_ms": round(sum(ms) / len(ms), 2),
    }


def _cancelled(sim):
    return sum(1 for o in sim.orders if o.status == "cancelled")


def hist(sim, width=2):
    buckets = {}
    for o in sim.orders:
        if o.status == "delivered":
            b = int((o.t_done - o.t) // width) * width
            buckets[b] = buckets.get(b, 0) + 1
    return [{"bucket_min": b, "count": buckets[b]} for b in sorted(buckets)]
