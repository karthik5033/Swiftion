"""Deterministic time-stepped simulation of one evening peak for one fleet policy.

Baseline = how a typical operator dispatches today (nearest store, nearest idle rider sent at once,
one order per trip, riders return to their home store, fixed 10-minute promise).
RushLess = baseline + the levers switched on in `levers`.
Demand is generated from the scenario + seed only, so both fleets see identical orders.
"""
from collections import Counter
import itertools
import math
import random
import time

from . import eta, geo, scenarios, vrp

DT = 0.25            # minutes per tick (15 s)
SLA = 15.0           # on-time threshold, minutes
CANCEL_AFTER = 35.0  # unpicked orders older than this are cancelled
N_SKUS = 300
HEAD = 20            # top SKUs carried by each micro-depot e-cart
N_CARTS = 2          # micro-depot e-carts on shift
CART_UNITS_TOP = 120  # units of the #1 SKU loaded per cart (Zipf-shaped load for the rest)
CART_RADIUS_KM = 1.8  # carts only serve customers this close
SUB_ACCEPT = 0.6      # assumption: share of customers who accept a same-category substitute at checkout
CART_MIN = 3.0        # deploy a cart only if it is expected to serve this many orders in the next 30 min
CART_SHARE = 0.12     # rough share of nearby orders whose whole basket is in a cart's top-20 stock
RESTOCK_WAIT = 25.0  # baseline waits this long for stock that ran out
BREAK_AFTER = 120.0  # minutes of continuous work before a mandatory 10-min break
SLOW_GATE = (3.0, 5.0)
FAST_GATE = (0.8, 1.5)

_ZIPF = [1 / (k + 1) for k in range(N_SKUS)]


def _cum(weights):
    out, s = [], 0.0
    for w in weights:
        s += w
        out.append(s)
    return out


_ZIPF_CUM = _cum(_ZIPF)


def demand_mult(sc, t):
    """Evening shape: ramps to a peak around 19:00 (t=90). Full-day cards use a three-peak day curve."""
    if sc.get("curve") == "day":  # t=0 is 08:00; breakfast, lunch and evening peaks
        m = (0.35 + 0.45 * math.exp(-((t - 90) / 70) ** 2) + 0.40 * math.exp(-((t - 300) / 80) ** 2)
             + 0.75 * math.exp(-((t - 690) / 110) ** 2))
    else:
        m = 0.8 + 0.4 * math.exp(-((t - 90) / 50) ** 2)
    if sc["rain"] and sc["rain"][0] <= t < sc["rain"][1]:
        m *= sc["rain_demand"]
    if sc["surge"] and sc["surge"][0] <= t < sc["surge"][1]:
        m *= sc["surge"][2]
    return m


def generate_orders(sc, seed, minutes, start=0.0, extra_mult=None):
    """Thinned Poisson arrivals, locations from residential hotspots, Zipf baskets."""
    # copilot what-ifs set demand_id so they replay the base scenario's order stream
    rng = random.Random(f"demand-{sc.get('demand_id', sc['id'])}-{seed}-{start}")
    rate_max = sc["orders_per_hour"] / 60 * 1.3 * (sc["rain_demand"] if sc["rain"] else 1) * (sc["surge"][2] if sc["surge"] else 1)
    if extra_mult:
        rate_max *= extra_mult
    weights = _cum([h[0] for h in geo.HOTSPOTS])
    orders, t = [], start
    while True:
        t += rng.expovariate(rate_max)
        if t >= start + minutes:
            break
        lam = sc["orders_per_hour"] / 60 * demand_mult(sc, t) * (extra_mult or 1)
        if rng.random() > lam / rate_max:
            continue
        _, hlat, hlon, spread = geo.HOTSPOTS[_pick(rng, weights)]
        lat = min(max(rng.gauss(hlat, spread), geo.BBOX["south"]), geo.BBOX["north"])
        lon = min(max(rng.gauss(hlon, spread), geo.BBOX["west"]), geo.BBOX["east"])
        n_items = rng.randint(3, 8)
        items = sorted({_pick(rng, _ZIPF_CUM) for _ in range(n_items)})
        gated = rng.random() < sc["gated_share"]
        dwell = rng.uniform(*SLOW_GATE) if gated else rng.uniform(*FAST_GATE)
        orders.append({"t": t, "lat": lat, "lon": lon, "items": items, "gated": gated, "dwell": dwell,
                       "gm_draw": rng.random() if gated else 1.0})
    return orders


def _pick(rng, cum):
    x = rng.random() * cum[-1]
    lo, hi = 0, len(cum) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if cum[mid] < x:
            lo = mid + 1
        else:
            hi = mid
    return lo


class Order:
    __slots__ = ("id", "t", "pos", "items", "gated", "dwell", "gate_meet", "gm_draw", "store", "rider", "status", "t_avail",
                 "t_ready", "t_out", "t_done", "est", "eta_lo", "eta_hi", "reasons", "society", "load", "substituted")

    def __init__(self, i, d):
        self.id, self.t, self.pos, self.items = f"O{i:04d}", d["t"], (d["lat"], d["lon"]), d["items"]
        self.gated, self.dwell, self.gm_draw = d["gated"], d["dwell"], d["gm_draw"]
        self.gate_meet = False  # set at checkout if Gate-Meet is offered and accepted
        self.store = self.rider = None
        self.status = "placed"
        self.t_avail = d["t"]
        self.t_ready = self.t_out = self.t_done = None
        self.est = self.eta_lo = self.eta_hi = None
        self.load = 0
        self.substituted = False
        self.reasons = []
        self.society = geo.society_of(self.pos)


class Store:
    def __init__(self, s):
        self.id, self.name, self.pos, self.pickers = s["id"], s["name"], (s["lat"], s["lon"]), s["pickers"]
        self.queue, self.picking, self.out_of_stock, self.done = [], [], set(), 0
        self.mobile = False
        self.active = True
        self.active_min = 0.0
        self.peak_q = self.peak_wait = 0
        self.q_sum = self.q_n = 0
        self.stock_seen = set()  # every SKU that ran out during the run

    def pick_minutes(self, o):
        return 0.4 if self.mobile else 1.2 + 0.25 * len(o.items)

    def queue_wait(self):
        """Rough minutes until a new order would start picking."""
        if self.mobile:
            return 0.0
        backlog = len(self.queue) + max(0, len(self.picking) - self.pickers + 1)
        return backlog * 2.5 / self.pickers


class Rider:
    def __init__(self, i, home):
        self.id, self.home = f"R{i:02d}", home
        self.pos = home.pos
        self.stops = []          # dicts: kind store|drop|move|break
        self.leg = None          # (from, to, t0, t1)
        self.dwell_end = None
        self.status = "idle"
        self.km = self.busy = self.wait = self.work_streak = 0.0
        self.online_min = 0.0     # minutes logged in (or finishing stops after logging off)
        self.orders_done = 0
        self.breaks = 0
        self.max_speed = 0.0
        self.speed_breaches = 0
        self.offline = False
        self.last_decision = "Waiting for the first order."

    @property
    def free(self):
        return not self.offline and (not self.stops or self.stops[0]["kind"] == "move")


class Sim:
    def __init__(self, scenario_id, seed=7, fleet="rushless", levers=None, minutes=None, *, overrides=None, policy=None):
        self.sc = {**scenarios.get(scenario_id), **(overrides or {})}
        minutes = minutes or self.sc.get("minutes", 180)
        self.seed, self.fleet, self.minutes = seed, fleet, minutes
        self.levers = set(levers if levers is not None else (scenarios.ALL_LEVERS if fleet == "rushless" else []))
        self.rng = random.Random(f"ops-{self.sc.get('demand_id', scenario_id)}-{seed}")
        self.t = 0.0
        self.stores = {s["id"]: Store(s) for s in geo.STORES}
        if "micro_depot" in self.levers:
            # two e-carts preloaded with the top-20 Zipf SKUs, parked at the two biggest hotspots
            for k, h in enumerate(geo.HOTSPOTS[:N_CARTS]):
                cart = Store({"id": f"CART{k + 1}", "name": f"E-cart {k + 1}", "lat": h[1], "lon": h[2], "pickers": 99})
                cart.mobile = True
                cart.active = False  # staffed once the forecast justifies it (first check at 10 min)
                cart.stock = {sku: CART_UNITS_TOP // (sku + 1) + 2 for sku in range(HEAD)}  # Zipf-shaped load
                self.stores[cart.id] = cart
        homes = [s for s in self.stores.values() if not s.mobile]
        n = round(self.sc["riders"] * (1 - self.sc["riders_absent"]))
        self.riders = [Rider(i, homes[i % len(homes)]) for i in range(n)]
        self.shifts = self.sc.get("shifts")  # optional [(start, end), ...]: riders alternate between shifts
        if self.shifts:
            for i, r in enumerate(self.riders):
                r.shift = self.shifts[i % len(self.shifts)]
        self.pending = [Order(i, d) for i, d in enumerate(generate_orders(self.sc, seed, minutes))]
        self.next_id = len(self.pending)
        self.orders = []
        self.residuals = []
        self.alpha = 0.10  # adaptive conformal miss rate target, nudged by recent misses
        self.decision_ms = []
        self.timeline = []
        self.idle_minutes = 0.0
        self.rain = self.sc["rain"]
        self.stockout = self.sc["stockout"]
        self.rain_off_done = False
        self.off_at_done = False
        self._ready = {}
        self._tmemo = {}
        self._speed, self._rain, self._flood_aware = 1.0, False, "monsoon" in self.levers
        self._vrp_memo = {}
        self.vrp_ms = []
        self.recent_done, self.batch_sizes, self.aci = [], [], 0.0
        self.policy = dict(policy or {})
        self.collect_eta, self.eta_log = False, []
        from .forecast import LiveForecaster  # local import: forecast imports this module
        self.fc = LiveForecaster(self.sc, seed)
        self.mode = "calm"

    # ---------- environment ----------
    def raining(self):
        return bool(self.rain and self.rain[0] <= self.t < self.rain[1])

    def speed(self):
        tr = self.sc.get("traffic")  # optional (start, end, speed multiplier), e.g. from the copilot
        jam = tr[2] if tr and tr[0] <= self.t < tr[1] else 1.0
        return (self.sc["rain_speed"] if self.raining() else 1.0) * jam

    def travel(self, a, b):
        k = (a, b, self._speed, self._rain)
        v = self._tmemo.get(k)
        if v is None:
            if len(self._tmemo) > 400_000:
                self._tmemo.clear()
            v = self._tmemo[k] = geo.travel_min(a, b, self._speed, self._rain, self._flood_aware)
        return v

    def forecast(self, pos, horizon=20):
        """Expected orders near `pos` over the horizon, from the learned demand forecaster (causal: it only
        sees orders already placed, plus the known rain forecast and match schedule)."""
        return self.fc.at(pos, self.t, horizon)

    # ---------- chaos (live mode) ----------
    def chaos(self, kind):
        if kind == "monsoon":
            self.rain = (self.t, self.t + 60)
            self.sc = {**self.sc, "rain_speed": 0.7}
        elif kind == "riders_off":
            for r in [r for r in self.riders if not r.offline][:8]:
                r.offline = True
        elif kind == "stockout":
            self.stockout = {"store": "S2", "skus": [0, 1, 2], "from": self.t}
        elif kind == "match":
            sc = {**self.sc, "surge": None, "rain": None}
            extra = generate_orders(sc, self.seed, 60, start=self.t, extra_mult=0.8)
            for d in extra:
                self.pending.append(Order(self.next_id, d))
                self.next_id += 1
            self.pending.sort(key=lambda o: o.t)

    # ---------- main loop ----------
    def run(self):
        while self.t < self.minutes + 45 and (self.t < self.minutes or self.active()):
            self.step()
        return self

    def active(self):
        return any(o.status not in ("delivered", "cancelled") for o in self.orders)

    def step(self):
        for r in self.riders:  # pay and utilisation are per minute actually online, not end-of-run headcount
            if not r.offline or r.stops:
                r.online_min += DT
        self.t += DT
        t = self.t
        # travel conditions are fixed within a tick; travel times are memoised per (from, to, conditions)
        self._speed, self._rain = self.speed(), self.raining()
        if self.stockout and t >= self.stockout["from"]:
            self.stores[self.stockout["store"]].out_of_stock = set(self.stockout["skus"])
        if self.rain and self.raining() and not self.rain_off_done and self.sc["riders_off_in_rain"]:
            k = round(len(self.riders) * self.sc["riders_off_in_rain"])
            for r in self.riders[-k:]:
                r.offline = True
            self.rain_off_done = True
        off = self.sc.get("riders_off_at")  # optional (minute, count): riders who log off mid-shift
        if off and t >= off[0] and not self.off_at_done:
            online = [r for r in self.riders if not r.offline]
            for r in online[len(online) - min(off[1], len(online)):]:
                r.offline = True
            self.off_at_done = True
        if self.shifts:
            for r in self.riders:
                on = r.shift[0] <= t < r.shift[1]
                if not on and not r.offline:
                    r.offline = True  # shift over: finishes current stops, takes no new work
                elif on and r.offline and not r.stops:
                    r.offline = False
                    r.pos = r.home.pos
        while self.pending and self.pending[0].t <= t:
            o = self.pending.pop(0)
            self.fc.observe(o)
            self.place(o)
        at_store = {}
        for r in self.riders:
            if r.status == "at_store" and r.stops and r.stops[0]["kind"] == "store":
                at_store[r.stops[0]["store"].id] = at_store.get(r.stops[0]["store"].id, 0) + 1
        for s in self.stores.values():
            self.advance_store(s)
            if s.mobile and s.active:
                s.active_min += DT
            q = len(s.queue) + len(s.picking)
            s.peak_q, s.q_sum, s.q_n = max(s.peak_q, q), s.q_sum + q, s.q_n + 1
            s.peak_wait = max(s.peak_wait, at_store.get(s.id, 0))
            s.stock_seen |= s.out_of_stock
        self._ready = {}
        t0 = time.perf_counter()
        self.dispatch()
        self.decision_ms.append((time.perf_counter() - t0) * 1000)
        for r in self.riders:
            self.advance_rider(r)
        for o in self.orders:
            if o.status in ("placed", "picking", "ready") and o.rider is None and t - o.t > CANCEL_AFTER:
                o.status = "cancelled"
                o.reasons.append(f"Cancelled after {CANCEL_AFTER:.0f} minutes without a rider.")
        if abs(t % 10) < 1e-9:
            self.timeline.append(self.snapshot_kpi())

    # ---------- orders & stores ----------
    def place(self, o):
        rl = self.fleet == "rushless"
        fixed = [s for s in self.stores.values() if not s.mobile]
        # A checkout basket can contain several units of one SKU.
        quantities = Counter(o.items)
        carts = [c for c in self.stores.values() if c.mobile and c.active
                 and all(c.stock.get(sku, 0) >= qty for sku, qty in quantities.items())
                 and geo.km(o.pos, c.pos) <= CART_RADIUS_KM]
        if rl and "smart_store" in self.levers:
            ok = [s for s in fixed if not (s.out_of_stock & set(o.items))] or fixed
            nearest = min(fixed, key=lambda s: geo.km(s.pos, o.pos))
            if nearest.out_of_stock & set(o.items) and self.accepts_substitute(o):
                # stock-out recovery: checkout offers a same-category substitute; this customer accepts
                o.substituted = True
                ok = ok + [nearest]
            free = [r for r in self.riders if r.free]
            # deck formula: picker queue + pick time, rider-to-store ETA, store-to-customer ETA, stock-out cost
            rider_eta = lambda s: min((self.travel(r.pos, s.pos) for r in free), default=8.0)
            score = lambda s: max(self.store_ready(s, o), self.t + rider_eta(s)) - self.t + self.travel(s.pos, o.pos)
            store = min(ok + carts, key=score)
            if store.mobile:
                o.reasons.append(f"Served from {store.name}: every item is in its top-20 stock, no picking needed, and it is parked {geo.km(o.pos, store.pos):.1f} km away.")
            elif store is nearest and o.substituted:
                o.reasons.append(f"{store.name} is out of an item; the customer accepted a substitute at checkout, so the order stays at the nearest store with no restock wait.")
            elif store is not nearest:
                why = ("it is out of stock of an item" if nearest.out_of_stock & set(o.items)
                       else "it can pack and deliver sooner (shorter picking queue or a quicker road)")
                o.reasons.append(f"Sent to {store.name} instead of the nearest store, {nearest.name}, because {why}.")
            else:
                o.reasons.append(f"Sent to {store.name}: nearest store with every item and a short queue.")
        elif carts:
            store = min(carts, key=lambda c: geo.km(o.pos, c.pos))
            o.reasons.append(f"Served from {store.name}: every item is in its top-20 stock and it is parked nearby.")
        else:
            store = min(fixed, key=lambda s: geo.km(s.pos, o.pos))
            o.reasons.append(f"Sent to the nearest store, {store.name}.")
        if store.mobile:
            for sku, qty in quantities.items():
                store.stock[sku] -= qty
        o.store = store.id
        if store.out_of_stock & set(o.items) and not o.substituted:
            o.t_avail = o.t + RESTOCK_WAIT
            o.reasons.append(f"Waiting about {RESTOCK_WAIT:.0f} minutes for out-of-stock items to be restocked.")
        store.queue.append(o)
        self._ready.pop(store.id, None)
        # Gate-Meet nudge: offered at checkout during rain or busy/surge periods (Rs 10 off, counted in cost)
        # (gm_draw < 0 marks an explicit opt-in from the checkout screen)
        if rl and "society" in self.levers and o.gated and (self.raining() or self.mode != "calm" or o.gm_draw < 0):
            o.gate_meet = o.gm_draw < self.sc.get("gate_meet_uptake", 0.35)
        # ETA quote
        if rl:
            self.quote(o, store)
        else:
            o.est, o.eta_lo, o.eta_hi = 10.0, 10.0, 10.0  # baseline: the fixed "10-minute" promise
        self.orders.append(o)

    def quote(self, o, store):
        """Promise Engine: LightGBM point + conformal window (see eta.py); heuristic if no model on disk."""
        f = eta.features(self, o, store)
        if self.collect_eta:
            self.eta_log.append((o, f))
        p = eta.predict(f)
        if p is not None:
            mid, lo, hi = p
            o.est = mid
            o.eta_lo = max(3.0, math.floor(lo - max(0.0, self.aci) * 0.5))
            o.eta_hi = math.ceil(hi + self.aci)
            return
        wait = self.ready_eta(o) - o.t
        last = 1.0 if (o.gate_meet and "society" in self.levers) else o.dwell
        ratio = max(0.0, f[3] - f[4]) / max(1, f[6])
        o.est = wait + 2.0 + f[1] + last + ratio * 22.0
        o.load = 0 if ratio <= 0 else 1 if ratio <= 0.5 else 2
        lo, hi = self.conformal(o.load)
        o.eta_lo, o.eta_hi = max(4.0, math.floor(o.est * lo)), math.ceil(o.est * hi)

    def batched_share(self):
        last = self.batch_sizes[-30:]
        return sum(1 for n in last if n > 1) / len(last) if last else 0.0

    def conformal(self, load=0):
        """Online Mondrian split-conformal: 5th..95th percentile of actual/estimate ratios from
        recent deliveries quoted under the same load band, so overload quotes widen with the load."""
        same = [x for b, x in self.residuals[-600:] if b == load]
        r = sorted(same[-300:] if len(same) >= 30 else [x for _, x in self.residuals[-300:]])
        if len(r) < 30:
            return 0.8, 1.4
        n, a = len(r), min(max(self.alpha, 0.05), 0.3)
        return r[max(0, int(a / 2 * (n + 1)) - 1)], r[min(n - 1, math.ceil((1 - a / 2) * (n + 1)) - 1)]

    def advance_store(self, s):
        t = self.t
        for o, finish in list(s.picking):
            if finish <= t:
                s.picking.remove((o, finish))
                if o.status != "cancelled":
                    o.status, o.t_ready = "ready", t
        while len(s.picking) < s.pickers:
            nxt = next((o for o in self.picker_order(s) if o.t_avail <= t), None)
            if not nxt:
                break
            s.queue.remove(nxt)
            nxt.status = "picking"
            s.picking.append((nxt, t + s.pick_minutes(nxt)))
        s.queue = [o for o in s.queue if o.status != "cancelled"]
        if s.mobile and (abs(t % 30) < 1e-9 or abs(t - 10) < 1e-9) and t < self.minutes:
            # carts re-park every 30 min: cart k takes the k-th busiest forecast hotspot
            carts = [c for c in self.stores.values() if c.mobile]
            if s is carts[0]:
                ranked = sorted(geo.HOTSPOTS, key=lambda h: -self.forecast((h[1], h[2]), 30))
                for c, h in zip(carts, ranked):
                    busy = any(c is r.stops[0].get("store") for r in self.riders if r.stops and r.stops[0]["kind"] == "store") \
                        or bool(c.queue or c.picking) \
                        or any(o.store == c.id and o.rider is None and o.status in ("placed", "picking", "ready")
                               for o in self.orders)
                    if not busy:
                        c.pos = (h[1], h[2])
                    # deployment rule: only staff the cart when the forecast says it will earn its cost
                    c.active = busy or self.forecast(c.pos, 30) * CART_SHARE >= CART_MIN

    def predicted_ready(self, st):
        """Exact pack-complete forecast for every order at store `st`: replays the picker schedule
        (orders being picked finish at known times; queued orders start as pickers free up)."""
        cache = self._ready.get(st.id)
        if cache is not None:
            return cache
        out = {}
        free_at = sorted(f for _, f in st.picking)
        for o, f in st.picking:
            out[o] = f
        free_at = [self.t] * max(0, st.pickers - len(free_at)) + free_at
        free_at.sort()
        for o in self.picker_order(st):
            start = max(free_at[0], o.t_avail, self.t)
            fin = start + st.pick_minutes(o)
            free_at[0] = fin
            free_at.sort()
            out[o] = fin
        self._ready[st.id] = out
        return out

    def ready_eta(self, o):
        if o.status == "ready":
            return self.t
        st = self.stores[o.store]
        r = self.predicted_ready(st).get(o)
        return r if r is not None else max(self.t, o.t_avail) + st.queue_wait() + st.pick_minutes(o)

    def picker_order(self, st):
        """Which queued order a picker takes next. Baseline: first come, first served. RushLess JIT:
        orders whose rider is already on the way jump ahead, so the bag is ready when they arrive."""
        q = [o for o in st.queue if o.status != "cancelled"]
        if self.fleet == "rushless" and "jit" in self.levers:
            q.sort(key=lambda o: (o.rider is None, o.t))
        return q

    def accepts_substitute(self, o):
        """Seeded per order, so the answer is reproducible: SUB_ACCEPT of customers take a substitute."""
        return random.Random(f"sub-{self.seed}-{o.id}").random() < SUB_ACCEPT

    def store_ready(self, st, o):
        """When store `st` could finish packing a new order `o` (picker schedule + pick time)."""
        if st.mobile:
            return self.t + st.pick_minutes(o)
        free_at = sorted([f for _, f in st.picking] + [self.t] * max(0, st.pickers - len(st.picking)))
        rdy = self.predicted_ready(st)
        for x in st.queue:
            if x in rdy:
                free_at[0] = rdy[x]
                free_at.sort()
        start = max(free_at[0], self.t + (RESTOCK_WAIT if st.out_of_stock & set(o.items) and not o.substituted else 0))
        return start + st.pick_minutes(o)

    # ---------- dispatch ----------
    def dispatch(self):
        waiting = [o for o in self.orders if o.rider is None and o.status in ("placed", "picking", "ready")]
        if not waiting:
            return
        free = [r for r in self.riders if r.free]
        if not free:
            return
        if self.fleet == "baseline":
            for o in waiting:
                if not free:
                    break
                st = self.stores[o.store]
                r = min(free, key=lambda r: geo.km(r.pos, st.pos))
                free.remove(r)
                self.assign(r, st, [o], f"Nearest idle rider to {st.name}; sent immediately.")
            return
        self.dispatch_rushless(waiting, free)

    def dispatch_rushless(self, waiting, free):
        jit, batching, society = "jit" in self.levers, "batching" in self.levers, "society" in self.levers
        pressure = len(waiting) / max(1, len(free))
        if self.policy.get("batch") == "big":
            pressure = max(pressure, 1.0)  # copilot what-if: always batch as in a surge
        # adaptive mode: the busier the fleet, the bigger the batches and the more detour we accept
        if pressure >= 1.0:
            cap, extra, price, self.mode = 4, 7.0, 6.0, "surge"
        elif pressure >= 0.35:
            cap, extra, price, self.mode = 3, 4.0, 2.5, "busy"
        else:
            cap, extra, price, self.mode = 3, 1.5, 0.8, "calm"
        if self.raining() and "monsoon" in self.levers:
            extra = min(extra, 5.0)  # monsoon mode: keep batches tighter so wet riders are not out too long
        horizon = 8.0  # minutes ahead an order must be ready to be planned this tick
        dwell_of = lambda o: self.dwell(o, None)
        routes = []
        by_store = {}
        for o in waiting:
            by_store.setdefault(o.store, []).append(o)
        for sid, orders in by_store.items():
            st = self.stores[sid]
            orders.sort(key=lambda o: o.t)
            ready = {o: self.ready_eta(o) for o in orders}
            # only plan orders whose bag is ready within reach; the rest are re-planned on later ticks
            soon = [o for o in orders if ready[o] - self.t <= max(6.0, horizon + 2.0)]
            if not soon:
                continue
            groups = None
            if batching and len(soon) >= 2:
                soon = soon[:vrp.MAX_CLIENTS]
                key = (sid, tuple(o.id for o in soon), self.mode)
                groups = self._vrp_memo.get(key)
                if groups is None:
                    t0 = time.perf_counter()
                    groups = vrp.solve_store(self.travel, st.pos, soon, ready, dwell_of,
                                             (lambda o: o.society) if society else (lambda o: id(o)),
                                             self.t, SLA, cap, price, self.seed)
                    self.vrp_ms.append((time.perf_counter() - t0) * 1000)
                    if groups is None:
                        groups = self.greedy_batches(st, soon, ready, cap)
                    self._vrp_memo = {key: groups}  if len(self._vrp_memo) > 64 else {**self._vrp_memo, key: groups}
                groups = [list(g) for g in groups]
                # hard detour cap: no customer waits more than `extra` min longer than riding solo
                checked = []
                for g in groups:
                    if len(g) > 1:
                        times = self.route(st.pos, g)
                        if any(tt - (self.travel(st.pos, o.pos) + self.dwell(o, None)) > extra for o, tt in zip(g, times)):
                            checked += [[o] for o in g]
                            continue
                    checked.append(g)
                groups = checked
            else:
                groups = [[o] for o in soon]
            for g in groups:
                routes.append((st, g, max(ready[o] for o in g)))
        if not routes:
            return
        streak_max = max(max(r.work_streak for r in free), 1.0)

        offsets = []
        best_start = []
        for st, g, rdy in routes:
            offsets.append(self.route(st.pos, g) if len(g) > 1 else [self.travel(st.pos, g[0].pos) + self.dwell(g[0], None)])
            best_start.append(max(rdy, self.t + min(self.travel(r.pos, st.pos) for r in free)))

        def penalty(i, start):
            return sum((start + off - o.t) + 2.0 * max(0.0, start + off - o.t - SLA) for o, off in zip(routes[i][1], offsets[i]))

        def cost(i, r):
            # gain of serving route i with rider r now, against serving it ~one rider cycle (8 min) later:
            # urgent (late or nearly late) routes gain most, so scarce riders go to them first
            st, g, rdy = routes[i]
            start = max(self.t + self.travel(r.pos, st.pos), rdy)
            return penalty(i, start) - penalty(i, best_start[i] + 8.0) + 0.8 * r.work_streak / streak_max

        for i, r in vrp.match(routes, free, cost):
            st, g, rdy = routes[i]
            arrive = self.t + self.travel(r.pos, st.pos)
            if jit and arrive < rdy - 1.0:
                continue  # zero-wait handoff: too early, keep the rider free and re-plan next tick
            if len(g) > 1:
                self.route(st.pos, g)
            gap = rdy - arrive
            if not jit:
                note = f"Closest free rider to {st.name}"
            elif gap >= 0.1:
                note = f"Arrives at {st.name} {gap:.1f} min before the bag is ready"
            elif gap > -0.1:
                note = f"Arrives at {st.name} just as the bag is ready"
            else:
                note = f"Bag at {st.name} is already packed; nearest free rider, {-gap:.1f} min away"
            if len(g) > 1:
                same = len({o.society for o in g}) < len(g)
                note += f"; carries {len(g)} orders on one PyVRP route" + (" (same society, one gate entry)" if same else "")
            if r.work_streak < streak_max * 0.6:
                note += "; chosen partly because they have worked less this shift"
            self.assign(r, st, g, note + ".")

    def greedy_batches(self, st, orders, ready, cap):
        """Fallback batcher: nearest-neighbour groups of compatible readiness."""
        left, out = list(orders), []
        while left:
            seed = left.pop(0)
            g = [seed]
            for o in sorted(left, key=lambda o: geo.km(o.pos, seed.pos)):
                if len(g) >= cap:
                    break
                if geo.km(o.pos, seed.pos) <= 1.5 and abs(ready[o] - ready[seed]) <= 3.0:
                    g.append(o)
            for o in g[1:]:
                left.remove(o)
            out.append(g)
        return out

    def route(self, start, group):
        """Drop order minimising total customer wait: exact search over every order for batches of
        up to 5 drops (<=120 orders), nearest-neighbour beyond. Reorders group in place and returns
        cumulative minutes to each drop (incl. dwell)."""
        def times(seq):
            pos, t, out, prev_soc = start, 0.0, [], None
            for o in seq:
                t += self.travel(pos, o.pos) + self.dwell(o, prev_soc)
                out.append(t)
                pos, prev_soc = o.pos, o.society
            return out
        if len(group) <= 5:
            best = min(itertools.permutations(group), key=lambda seq: sum(times(seq)))
        else:
            left, pos, best = list(group), start, []
            while left:
                o = min(left, key=lambda o: geo.km(pos, o.pos))
                left.remove(o)
                best.append(o)
                pos = o.pos
        group[:] = best
        return times(best)

    def dwell(self, o, prev_soc):
        if self.fleet == "rushless" and "society" in self.levers:
            if prev_soc == o.society:
                return 0.6
            if o.gate_meet:
                return 1.0
        return o.dwell

    def assign(self, r, st, group, note):
        self.batch_sizes.append(len(group))
        if r.stops and r.stops[0]["kind"] == "move":
            r.stops, r.leg = [], None
        r.stops = [{"kind": "store", "store": st, "orders": group, "pos": st.pos}] + \
                  [{"kind": "drop", "order": o, "pos": o.pos} for o in group]
        for o in group:
            o.rider = r.id
            o.reasons.append(f"Rider {r.id}: {note}")
        r.last_decision = note

    # ---------- riders ----------
    def advance_rider(self, r):
        t = self.t
        if not r.stops:
            if r.offline:
                r.status = "offline"
                return
            if r.work_streak >= BREAK_AFTER:
                r.stops = [{"kind": "break", "until": t + 10, "pos": r.pos}]
                r.work_streak = 0.0
                r.breaks += 1
            else:
                self.idle_minutes += DT
                r.status = "idle"
                r.work_streak = max(0.0, r.work_streak - DT)
                self.plan_idle(r)
                return
        s = r.stops[0]
        if s["kind"] == "break":
            r.status = "break"
            if t >= s["until"]:
                r.stops.pop(0)
            return
        r.busy += DT
        r.work_streak += DT
        if r.leg is None:
            dur = self.travel(r.pos, s["pos"])
            r.km += geo.km(r.pos, s["pos"]) * geo.road_factor(r.pos, s["pos"], self.raining() and "monsoon" in self.levers)[0]
            r.leg = (r.pos, s["pos"], t, t + max(dur, DT))
            # Road speed before fixed delays, using the same cap as travel_min.
            if dur > 0 and r.pos != s["pos"]:
                speed = geo.road_speed(self._speed)
                r.max_speed = max(r.max_speed, speed)
                r.speed_breaches += int(speed > geo.MAX_KMH)
        a, b, t0, t1 = r.leg
        if t < t1:
            f = (t - t0) / (t1 - t0)
            r.pos = (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
            r.status = {"store": "to_store", "drop": "delivering", "move": "repositioning"}[s["kind"]]
            return
        r.pos = b
        if s["kind"] == "move":
            r.stops.pop(0)
            r.leg = None
            r.busy -= DT
            return
        if s["kind"] == "store":
            live = [o for o in s["orders"] if o.status != "cancelled"]
            if all(o.status == "ready" for o in live):
                for o in live:
                    o.status, o.t_out = "out", t
                r.stops = [x for x in r.stops if x["kind"] != "drop" or x["order"].status != "cancelled"]
                r.stops.pop(0)
                r.leg = None
            else:
                r.status = "at_store"
                r.wait += DT
            return
        o = s["order"]
        if r.dwell_end is None:
            prev = getattr(r, "_prev_soc", None)
            r.dwell_end = t + self.dwell(o, prev)
        if t >= r.dwell_end:
            o.status, o.t_done = "delivered", t
            self.residuals.append((o.load, (o.t_done - o.t) / max(o.est, 1.0)))
            self.recent_done.append(o.t_done - o.t)
            if o.eta_lo is not None and self.fleet == "rushless":
                # adaptive conformal inference (Gibbs & Candes): widen after misses, tighten after hits
                miss = not (o.eta_lo - 0.5 <= o.t_done - o.t <= o.eta_hi + 0.5)
                self.alpha += 0.01 * (0.10 - miss)
                self.aci = min(20.0, max(-2.0, self.aci + 0.6 * (miss - 0.10)))
            self.stores[o.store].done += 1
            r.orders_done += 1
            r._prev_soc = o.society
            r.dwell_end = None
            r.stops.pop(0)
            r.leg = None
            if not r.stops:
                r._prev_soc = None
        else:
            r.status = "delivering"

    def plan_idle(self, r):
        if self.fleet == "rushless" and "reposition" in self.levers:
            # wait only at places that can hand over orders: dark stores and carts that are staffed
            stations = [s for s in self.stores.values() if not s.mobile or s.active]
            here = min(stations, key=lambda s: geo.km(r.pos, s.pos))
            at_store = geo.km(r.pos, here.pos) < 0.15
            rebalance = abs(self.t % 5) < 1e-9
            if at_store and not rebalance:
                return
            # riders waiting at or heading to each store
            near = {s.id: 0 for s in stations}
            for x in self.riders:
                if x is r or x.offline:
                    continue
                tgt = x.stops[0]["pos"] if x.stops and x.stops[0]["kind"] == "move" else (x.pos if x.free else None)
                if tgt is not None:
                    s0 = min(stations, key=lambda s: geo.km(tgt, s.pos))
                    if geo.km(tgt, s0.pos) < 0.3:
                        near[s0.id] += 1
            # a cart only gets orders whose whole basket is in its top-20 stock (about 1 in 8)
            fc = {s.id: self.forecast(s.pos) * (CART_SHARE if s.mobile else 1.0) for s in stations}
            # forecast orders per waiting rider, discounted by the minutes it takes to get there
            score = lambda s: fc[s.id] / (near[s.id] + 1) - 0.08 * self.travel(r.pos, s.pos)
            target = max(stations, key=score)
            if at_store and (target is here or score(target) < score(here) + 0.6):
                return  # already well placed: moving would only burn km
            if target is not here and not at_store and score(here) >= score(target) - 0.3:
                target = here
            r.stops = [{"kind": "move", "pos": target.pos}]
            r.last_decision = (f"Repositioned to {target.name}: the demand forecast shows more orders there than free riders."
                               if target is not here else f"Heading to the nearest store, {target.name}, to wait for the next order.")
        elif geo.km(r.pos, r.home.pos) > 0.2:
            r.stops = [{"kind": "move", "pos": r.home.pos}]
            r.last_decision = f"Returning to home store {r.home.name}."

    # ---------- live view: riders drawn on real roads (display only, timing is unchanged) ----------
    def _rider_frame(self, r):
        out = {"id": r.id, "lat": r.pos[0], "lon": r.pos[1], "status": r.status,
               "fatigue": round(min(1.0, r.work_streak / BREAK_AFTER), 2), "task": None, "orders": [], "leg": None}
        if self.fleet == "rushless":
            out.update(orders_done=r.orders_done, km=round(r.km, 2), last_decision=r.last_decision,
                       breaks=r.breaks, max_speed=round(r.max_speed, 1))
        if r.stops:
            s0 = r.stops[0]
            out["task"] = s0["kind"]
            carried = s0["orders"] if s0["kind"] == "store" else [x["order"] for x in r.stops if x["kind"] == "drop"]
            out["orders"] = [o.id for o in carried if o.status != "cancelled"]
        if r.leg is None:
            return out
        lp = getattr(r, "_lp", None)
        if lp is None or lp[0] is not r.leg:
            a, b, _, _ = r.leg
            self._leg_seq = getattr(self, "_leg_seq", 0) + 1
            path = geo.road_path(a, b, self._flood_aware and self.raining())
            lp = r._lp = (r.leg, path, self._leg_seq, False)
        leg, path, leg_id, sent = lp
        _, _, t0, t1 = leg
        p = geo.along(path, (self.t - t0) / max(1e-6, t1 - t0))
        out["lat"], out["lon"], out["leg"] = p[0], p[1], leg_id
        if not sent:  # the polyline goes out once per leg; the client keeps it by leg id
            out["route"] = [[round(x[0], 5), round(x[1], 5)] for x in path]
            r._lp = (leg, path, leg_id, True)
        return out

    def _new_decisions(self):
        """Dispatch notes that changed since the last frame, for the live feed."""
        seen = getattr(self, "_seen_dec", None)
        if seen is None:
            seen = self._seen_dec = {}
        ev = []
        for r in self.riders:
            if seen.get(r.id) != r.last_decision:
                if r.id in seen or r.last_decision != "Waiting for the first order.":
                    ev.append({"t": round(self.t * 60), "rider": r.id, "text": r.last_decision})
                seen[r.id] = r.last_decision
        return ev

    def frame(self):
        """Live-stream payload for the current tick (matches the WS contract in PROMPTS.md)."""
        from .metrics import kpi
        k = kpi(self)
        live = [o for o in self.orders if o.status not in ("delivered", "cancelled") or (o.t_done and self.t - o.t_done < 2)]
        return {
            "t": round(self.t * 60), "fleet": self.fleet,
            "riders": [self._rider_frame(r) for r in self.riders],
            "orders": [{"id": o.id, "lat": o.pos[0], "lon": o.pos[1], "status": o.status, "store": o.store,
                        "rider": getattr(o, "rider", None), "eta_lo": o.eta_lo, "eta_hi": o.eta_hi,
                        **({"reasons": list(o.reasons)} if self.fleet == "rushless" else {})} for o in live],
            "events": self._new_decisions(),
            "stores": [{"id": s.id, "lat": s.pos[0], "lon": s.pos[1], "queue": len(s.queue) + len(s.picking),
                        "riders_waiting": sum(1 for r in self.riders if r.status == "at_store" and geo.km(r.pos, s.pos) < 0.05),
                        "stock_alerts": [f"SKU {x} out of stock" for x in sorted(s.out_of_stock)]} for s in self.stores.values()],
            "kpi": {**{x: k[x] for x in ("avg_min", "p90_min", "on_time_pct", "cost_per_order", "breaches", "decision_ms")},
                    "tokens_saved_pct": 0},
        }

    # ---------- metrics ----------
    def snapshot_kpi(self):
        from .metrics import kpi
        return {"minute": round(self.t), **{k: v for k, v in kpi(self).items() if k in ("avg_min", "on_time_pct")},
                "active_orders": sum(1 for o in self.orders if o.status not in ("delivered", "cancelled"))}
