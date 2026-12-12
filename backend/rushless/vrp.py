"""Rolling-horizon batching and rider matching for the RushLess dispatcher.

Every 15-second tick, for each store with unassigned orders:
  1. PyVRP builds and solves a small open VRP: the store is the start depot, orders are clients with a
     release time (predicted pack-complete) and a soft deadline (order time + SLA); the service time is
     the gate/lift dwell, and consecutive drops in the same apartment society pay the dwell only once
     (society-cluster bonus). A per-rider fixed cost acts as the shadow price of a rider: low when
     riders are idle (solo trips win), high when orders pile up (bigger batches win).
  2. A hard detour cap then splits any batch where one customer would wait too much longer than solo.
Then all candidate routes are matched to free riders with the Hungarian algorithm
(scipy.optimize.linear_sum_assignment), minimising customer wait + lateness + a fatigue penalty.

If PyVRP is missing or a solve exceeds its time budget, a greedy nearest-neighbour batcher is used.
"""
import time

try:
    from pyvrp import Model
    from pyvrp.stop import MaxIterations, MaxRuntime, MultipleCriteria
    HAVE_PYVRP = True
except Exception:  # pragma: no cover - optional dependency
    HAVE_PYVRP = False

try:
    from scipy.optimize import linear_sum_assignment
except Exception:  # pragma: no cover
    linear_sum_assignment = None

SOLVE_BUDGET_S = 0.25  # hard per-solve time budget (well under the 2 s decision limit)
MAX_CLIENTS = 16       # orders per store considered in one solve (oldest first); the rest wait a tick


def solve_store(travel, store_pos, orders, ready, dwell_of, society_of, now, sla, cap, rider_price, seed):
    """Return a list of routes (lists of orders) covering `orders`, or None if PyVRP is unavailable.

    travel(a, b) -> minutes; ready[o] -> predicted pack-complete minute; dwell_of(o) -> minutes.
    """
    if not HAVE_PYVRP or len(orders) < 2:
        return None
    orders = orders[:MAX_CLIENTS]
    m = Model()
    sec = lambda x: max(0, int(round(x * 60)))
    store_loc = m.add_location(x=0, y=0)
    end_loc = m.add_location(x=0, y=0)  # virtual end: routes are open (riders do not return to the store)
    start = m.add_depot(store_loc)
    end = m.add_depot(end_loc)
    m.add_vehicle_type(num_available=len(orders), capacity=cap, start_depot=start, end_depot=end,
                       fixed_cost=sec(rider_price), unit_distance_cost=0, unit_duration_cost=1)
    locs = []
    for o in orders:
        loc = m.add_location(x=0, y=0)
        rel = sec(ready[o] - now)
        due = max(rel + sec(1), sec(o.t + sla - now))
        m.add_client(loc, delivery=1, service_duration=sec(dwell_of(o)), release_time=rel, tw_late=due)
        locs.append(loc)
    pos = [store_pos] + [o.pos for o in orders]
    allv = [store_loc] + locs
    for i, a in enumerate(allv):
        for j, b in enumerate(allv):
            if i == j:
                continue
            d = travel(pos[i], pos[j])
            if j > 0 and i > 0 and society_of(orders[i - 1]) == society_of(orders[j - 1]):
                # same society: the second drop shares the gate entry, so most of its dwell is saved
                d = max(0.0, d - (dwell_of(orders[j - 1]) - 0.6))
            m.add_edge(a, b, distance=sec(d), duration=sec(d))
        m.add_edge(a, end_loc, distance=0, duration=0)
        m.add_edge(end_loc, a, distance=10**7, duration=10**7)
    m.add_edge(end_loc, end_loc, distance=0, duration=0)
    m.add_edge(store_loc, end_loc, distance=0, duration=0)
    t0 = time.perf_counter()
    res = m.solve(stop=MultipleCriteria([MaxIterations(60), MaxRuntime(SOLVE_BUDGET_S)]), display=False, seed=seed)
    if time.perf_counter() - t0 > SOLVE_BUDGET_S * 1.5:
        return None
    routes = []
    for rt in res.best.routes():
        grp = [orders[a.idx] for a in rt if a.is_client()]
        if grp:
            routes.append(grp)
    covered = {id(o) for g in routes for o in g}
    routes += [[o] for o in orders if id(o) not in covered]
    return routes


def match(routes, riders, cost):
    """Hungarian matching of routes to riders. cost(route_idx, rider) -> float or None (forbidden).
    A dummy 'wait' column per route (cost 0) lets a route stay unassigned when no rider helps."""
    if not routes or not riders:
        return []
    n, m = len(routes), len(riders)
    big = 1e9
    C = [[big] * (m + n) for _ in range(n)]
    for i in range(n):
        for j, r in enumerate(riders):
            c = cost(i, r)
            if c is not None:
                C[i][j] = c
        C[i][m + i] = 0.0
    if linear_sum_assignment is None:  # greedy fallback
        out, used = [], set()
        for i in sorted(range(n), key=lambda i: min(C[i][:m] or [big])):
            j = min((j for j in range(m) if j not in used), key=lambda j: C[i][j], default=None)
            if j is not None and C[i][j] < 0:
                used.add(j)
                out.append((i, riders[j]))
        return out
    rows, cols = linear_sum_assignment(C)
    return [(i, riders[j]) for i, j in zip(rows, cols) if j < m and C[i][j] < big / 2]
