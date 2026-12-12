"""Bengaluru South zone: stores, flood spots, travel-time model.

Travel times come from a hex-to-hex road-distance matrix built from OpenStreetMap (see build_matrix.py):
H3 resolution-9 cells, shortest road paths by Dijkstra, plus a flood-avoiding matrix for monsoon routing.
If the matrix file is missing, straight-line distance x 1.35 is used (the measured median road factor).
"""
import json
import math
import pathlib

BBOX = {"south": 12.895, "north": 12.945, "west": 77.600, "east": 77.660}

STORES = [
    {"id": "S1", "name": "HSR Sector 2", "lat": 12.9105, "lon": 77.6460, "pickers": 4},
    {"id": "S2", "name": "Koramangala 5th Block", "lat": 12.9345, "lon": 77.6190, "pickers": 4},
    {"id": "S3", "name": "BTM 2nd Stage", "lat": 12.9165, "lon": 77.6100, "pickers": 3},
    {"id": "S4", "name": "Bommanahalli", "lat": 12.9020, "lon": 77.6280, "pickers": 3},
]

# shortcut: placeholder waterlogging spots near known low points; replace with BBMP list data for a pilot.
FLOOD_SPOTS = [
    {"name": "Silk Board junction", "lat": 12.9177, "lon": 77.6238, "radius_m": 450},
    {"name": "Agara lake edge", "lat": 12.9240, "lon": 77.6460, "radius_m": 400},
    {"name": "Koramangala 8th Block dip", "lat": 12.9410, "lon": 77.6290, "radius_m": 350},
    {"name": "BTM Udupi Garden underpass", "lat": 12.9125, "lon": 77.6080, "radius_m": 300},
    {"name": "HSR 27th Main", "lat": 12.9060, "lon": 77.6520, "radius_m": 300},
]

# Residential demand centres (weight, lat, lon, spread in degrees)
HOTSPOTS = [
    (1.4, 12.9120, 77.6420, 0.006),  # HSR sectors
    (1.2, 12.9330, 77.6230, 0.006),  # Koramangala
    (1.0, 12.9170, 77.6080, 0.005),  # BTM
    (0.7, 12.9030, 77.6300, 0.005),  # Bommanahalli
    (0.8, 12.9260, 77.6380, 0.005),  # Agara / Jakkasandra
    (0.5, 12.9400, 77.6100, 0.004),  # Ejipura edge
]

DETOUR = 1.35       # road distance / straight-line distance
MAX_KMH = 25.0      # hard rider speed cap (both fleets)
BASE_KMH = 20.0


_RAD = math.pi / 180.0  # same constant math.radians multiplies by, so results are bit-identical


_KX = 6371.0 * _RAD  # km per degree of latitude


def km(a, b):
    """Distance in km between (lat, lon) tuples (equirectangular; <0.1% off haversine at zone scale)."""
    dy = (b[0] - a[0]) * _KX
    dx = (b[1] - a[1]) * _KX * math.cos((a[0] + b[0]) * 0.5 * _RAD)
    return math.sqrt(dx * dx + dy * dy)


_NF = {}


def near_flood(p, scale=1.0):
    if scale == 1.0:
        # memo on an ~11 m grid; computed at the grid point itself so the answer never depends on
        # which nearby point happened to be asked first (keeps runs order-independent)
        k = (round(p[0] * 1e4), round(p[1] * 1e4))
        v = _NF.get(k)
        if v is None:
            v = _NF[k] = _near_flood((k[0] / 1e4, k[1] / 1e4), 1.0)
        return v
    return _near_flood(p, scale)


def _near_flood(p, scale=1.0):
    for f in FLOOD_SPOTS:
        # cheap box test first: 1 deg lat >= 110.5 km, 1 deg lon >= 105 km below 18 deg N (Bengaluru ~12.9)
        r_km = f["radius_m"] * scale / 1000
        if abs(p[0] - f["lat"]) * 110.5 > r_km or abs(p[1] - f["lon"]) * 105.0 > r_km:
            continue
        if km(p, (f["lat"], f["lon"])) * 1000 <= f["radius_m"] * scale:
            return True
    return False


_DATA = pathlib.Path(__file__).parent / "data"
_M = None


def _matrix():
    global _M
    if _M is None:
        try:
            import h3
            import numpy as np
            z = np.load(_DATA / "h3_matrix.npz")
            cells = json.loads((_DATA / "h3_cells.json").read_text())
            idx = {c: i for i, c in enumerate(cells["cells"])}
            cen = [h3.cell_to_latlng(c) for c in cells["cells"]]
            straight = np.array([[km(a, b) for b in cen] for a in cen])
            with np.errstate(divide="ignore", invalid="ignore"):
                ratio = np.where(straight > 0.05, z["road_km"] / straight, DETOUR)
                ratio_av = np.where(straight > 0.05, z["avoid_km"] / straight, DETOUR)
            # keep the factor in a sane band so short hops between neighbouring cells stay smooth
            _M = {"h3": h3, "res": cells["res"], "idx": idx, "ratio": np.clip(ratio, 1.0, 2.6).tolist(),
                  "ratio_av": np.clip(ratio_av, 1.0, 4.0).tolist(), "wet": z["wet"].tolist(),
                  "cache": {}, "cells": len(idx), "nodes": cells.get("nodes"), "edges": cells.get("edges")}
        except Exception:  # missing data or h3 not installed: fall back to the straight-line model
            _M = False
    return _M


def _cell(m, p):
    k = (round(p[0] * 1e4), round(p[1] * 1e4))
    i = m["cache"].get(k)
    if i is None:
        # evaluated at the grid point, not at p, so cached and uncached lookups always agree
        i = m["idx"].get(m["h3"].latlng_to_cell(k[0] / 1e4, k[1] / 1e4, m["res"]), -1)
        if len(m["cache"]) < 200_000:
            m["cache"][k] = i
    return i


def road_factor(a, b, flood_aware=False):
    """(road distance / straight-line distance, path forced through a flood spot?) for a->b."""
    m = _matrix()
    if not m:
        return DETOUR, False
    i, j = _cell(m, a), _cell(m, b)
    if i < 0 or j < 0 or i == j:
        return DETOUR, False
    return (m["ratio_av"][i][j] if flood_aware else m["ratio"][i][j]), bool(m["wet"][i][j])


def matrix_info():
    m = _matrix()
    return {"source": "OpenStreetMap + H3 res 9 + Dijkstra", "cells": m["cells"], "road_nodes": m["nodes"],
            "road_edges": m["edges"]} if m else {"source": "straight-line x 1.35 fallback"}


def road_speed(speed_mult):
    return min(BASE_KMH * speed_mult, MAX_KMH)


def travel_min(a, b, speed_mult=1.0, raining=False, flood_aware=False):
    """Minutes for a rider to ride a->b over the road network. Speed is capped at MAX_KMH.
    While raining, a path through a flood spot loses 3 min wading; flood-aware routing takes the
    flood-avoiding road path instead (longer in km, but no wading delay)."""
    speed = road_speed(speed_mult)
    d = km(a, b)
    if not raining:
        f, _ = road_factor(a, b)
        return d * f / speed * 60
    f, wet = road_factor(a, b)
    wet = wet or near_flood(a) or near_flood(b)
    t = d * f / speed * 60 + (3.0 if wet else 0.0)
    if flood_aware and wet:
        fa, _ = road_factor(a, b, True)
        endpoint = near_flood(a) or near_flood(b)  # the last metres into a flooded street cannot be avoided
        t = min(t, d * fa / speed * 60 + (1.0 if endpoint else 0.3))
    return t


def society_of(p):
    """Apartment-society cluster id (~200 m cells): orders in one cell share a gate."""
    return (round(p[0] / 0.0018), round(p[1] / 0.0018))


# ---------- road geometry for the live view (data/roads.npz from build_roads.py) ----------
_R = None


def _roads():
    global _R
    if _R is None:
        try:
            import numpy as np
            from scipy.sparse import csr_matrix
            z = np.load(_DATA / "roads.npz")
            n = len(z["lat"])
            u, v, w = z["u"], z["v"], z["km"].astype(float)
            rows, cols = np.concatenate([u, v]), np.concatenate([v, u])
            dry = np.concatenate([w, w])
            wet = np.where(np.concatenate([z["flood"], z["flood"]]), dry * 4.0, dry)  # same 4x as build_matrix
            _R = {"np": np, "lat": z["lat"], "lon": z["lon"], "coslat": math.cos(math.radians(12.92)),
                  "A": csr_matrix((dry, (rows, cols)), shape=(n, n)),
                  "Af": csr_matrix((wet, (rows, cols)), shape=(n, n)), "snap": {}, "paths": {}}
        except Exception:  # no roads file or no scipy: the live view falls back to straight legs
            _R = False
    return _R


def _snap(R, p):
    k = (round(p[0], 4), round(p[1], 4))
    i = R["snap"].get(k)
    if i is None:
        d2 = (R["lat"] - p[0]) ** 2 + ((R["lon"] - p[1]) * R["coslat"]) ** 2
        i = R["snap"][k] = int(R["np"].argmin(d2))
    return i


def road_path(a, b, flood_aware=False):
    """Shortest road polyline a->b as [(lat, lon), ...], starting at a and ending at b.
    Display only: leg timing still comes from travel_min, so simulation results do not change."""
    R = _roads()
    if not R or km(a, b) < 0.03:
        return [a, b]
    from scipy.sparse.csgraph import dijkstra
    s, t = _snap(R, a), _snap(R, b)
    key = (s, t, flood_aware)
    nodes = R["paths"].get(key)
    if nodes is None:
        limit = km(a, b) * 3.0 + 0.8
        dist, pred = dijkstra(R["Af"] if flood_aware else R["A"], indices=s, return_predecessors=True, limit=limit)
        if not math.isfinite(dist[t]):
            nodes = []
        else:
            nodes, x = [], t
            while x != s and x >= 0:
                nodes.append(x)
                x = pred[x]
            nodes.append(s)
            nodes.reverse()
        if len(R["paths"]) > 20_000:
            R["paths"].clear()
        R["paths"][key] = nodes
    return [a] + [(float(R["lat"][i]), float(R["lon"][i])) for i in nodes] + [b]


def along(path, f):
    """Point a fraction f (0..1) of the way along a polyline, by distance."""
    if f <= 0:
        return path[0]
    seg = [km(p, q) for p, q in zip(path, path[1:])]
    goal, acc = sum(seg) * min(f, 1.0), 0.0
    for (p, q), d in zip(zip(path, path[1:]), seg):
        if acc + d >= goal and d > 0:
            k = (goal - acc) / d
            return (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)
        acc += d
    return path[-1]
