"""Build the H3 road travel matrix for Bengaluru South from OpenStreetMap (run once, output is committed).

    python -m rushless.build_matrix          (from backend/)

Steps: download the OSM drive network for the zone with osmnx, cover the zone with H3 resolution-9
cells, snap each cell centre to its nearest road node, then run Dijkstra (SciPy) from every cell to get
hex-to-hex shortest road distances. Three matrices are saved:

  road_km     shortest road distance
  avoid_km    shortest distance when edges inside flood spots cost 4x (flood-aware monsoon routing)
  wet         1 where the shortest path is forced through a flood spot (strict detour > 5% longer)

This replaces an OSRM server: same road graph, same shortest-path answer, but it runs offline on a laptop.
"""
import json
import math
import pathlib

import h3
import numpy as np
import osmnx as ox
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

from . import geo

RES = 9
OUT = pathlib.Path(__file__).parent / "data"


def _in_flood(lat, lon):
    return any(geo.km((lat, lon), (f["lat"], f["lon"])) * 1000 <= f["radius_m"] for f in geo.FLOOD_SPOTS)


def main():
    OUT.mkdir(exist_ok=True)
    b = geo.BBOX
    pad = 0.004
    print("downloading OSM drive network ...")
    g = ox.graph_from_bbox((b["west"] - pad, b["south"] - pad, b["east"] + pad, b["north"] + pad), network_type="drive")
    g = ox.convert.to_undirected(g)  # riders on two-wheelers: treat one-ways as passable both ways (short hops)
    nodes = list(g.nodes)
    idx = {n: i for i, n in enumerate(nodes)}
    ys = np.array([g.nodes[n]["y"] for n in nodes])
    xs = np.array([g.nodes[n]["x"] for n in nodes])
    rows, cols, w, wf = [], [], [], []
    for u, v, d in g.edges(data=True):
        km = d.get("length", 0.0) / 1000
        mid_lat, mid_lon = (g.nodes[u]["y"] + g.nodes[v]["y"]) / 2, (g.nodes[u]["x"] + g.nodes[v]["x"]) / 2
        flood = _in_flood(mid_lat, mid_lon)
        for a, c in ((u, v), (v, u)):
            rows.append(idx[a]); cols.append(idx[c]); w.append(km); wf.append(km * (4.0 if flood else 1.0))
    n = len(nodes)
    A = csr_matrix((w, (rows, cols)), shape=(n, n))
    Af = csr_matrix((wf, (rows, cols)), shape=(n, n))
    dry = [(r, c, x) for r, c, x, y in zip(rows, cols, w, wf) if x == y]
    As = csr_matrix(([x for *_, x in dry], ([r for r, *_ in dry], [c for _, c, _ in dry])), shape=(n, n))
    print(f"graph: {n} nodes, {len(w) // 2} edges")

    poly = h3.LatLngPoly([(b["south"], b["west"]), (b["south"], b["east"]), (b["north"], b["east"]), (b["north"], b["west"])])
    cells = sorted(h3.polygon_to_cells(poly, RES))
    centres = [h3.cell_to_latlng(c) for c in cells]
    snap = []
    for lat, lon in centres:
        d2 = (ys - lat) ** 2 + ((xs - lon) * math.cos(math.radians(lat))) ** 2
        snap.append(int(np.argmin(d2)))
    snap_extra = [geo.km(c, (ys[s], xs[s])) for c, s in zip(centres, snap)]  # walk-on distance to the road
    print(f"{len(cells)} H3 cells at resolution {RES}; running Dijkstra x3 ...")
    src = np.array(snap)
    road = dijkstra(A, indices=src)[:, src]
    avoid = dijkstra(Af, indices=src)[:, src]
    strict = dijkstra(As, indices=src)[:, src]
    extra = np.array(snap_extra)
    add = extra[:, None] + extra[None, :]
    np.fill_diagonal(add, 0)
    road = road + add
    avoid = avoid + add
    strict = strict + add
    big = np.nanmax(road[np.isfinite(road)])
    road = np.where(np.isfinite(road), road, big)
    avoid = np.where(np.isfinite(avoid), avoid, big * 4)
    wet = (~np.isfinite(strict)) | (strict > road * 1.05 + 0.05)
    np.savez_compressed(OUT / "h3_matrix.npz", road_km=road.astype(np.float32), avoid_km=avoid.astype(np.float32),
                        wet=wet.astype(np.uint8))
    (OUT / "h3_cells.json").write_text(json.dumps({"res": RES, "cells": cells, "nodes": n, "edges": len(w) // 2}))
    straight = np.array([[geo.km(a, c) for c in centres] for a in centres])
    m = straight > 0.3
    print(f"saved. median road/straight ratio {np.median(road[m] / straight[m]):.2f}, wet pairs {wet.mean():.1%}")


if __name__ == "__main__":
    main()
