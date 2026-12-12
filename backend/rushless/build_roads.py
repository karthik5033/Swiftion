"""Save the Bengaluru South road graph so the live view can draw riders on real streets (run once, output is committed).

    python -m rushless.build_roads          (from backend/)

The simulation itself times every leg with the H3 road matrix (build_matrix.py). This file only adds the
geometry: every OSM drive-network vertex and edge, so a leg can be drawn as the actual shortest road path.
"""
import pathlib

import numpy as np
import osmnx as ox

from . import geo

OUT = pathlib.Path(__file__).parent / "data" / "roads.npz"


def _in_flood(lat, lon):
    return any(geo.km((lat, lon), (f["lat"], f["lon"])) * 1000 <= f["radius_m"] for f in geo.FLOOD_SPOTS)


def main():
    b = geo.BBOX
    pad = 0.004
    print("downloading OSM drive network (unsimplified, so every bend is a vertex) ...")
    g = ox.graph_from_bbox((b["west"] - pad, b["south"] - pad, b["east"] + pad, b["north"] + pad),
                           network_type="drive", simplify=False)
    g = ox.convert.to_undirected(g)  # same assumption as build_matrix: two-wheelers pass one-ways on short hops
    nodes = list(g.nodes)
    idx = {n: i for i, n in enumerate(nodes)}
    lat = np.array([g.nodes[n]["y"] for n in nodes], dtype=np.float64)
    lon = np.array([g.nodes[n]["x"] for n in nodes], dtype=np.float64)
    u, v, w, flood = [], [], [], []
    for a, c, d in g.edges(data=True):
        u.append(idx[a])
        v.append(idx[c])
        w.append(d.get("length", 0.0) / 1000)
        flood.append(_in_flood((lat[idx[a]] + lat[idx[c]]) / 2, (lon[idx[a]] + lon[idx[c]]) / 2))
    np.savez_compressed(OUT, lat=lat, lon=lon, u=np.array(u, np.int32), v=np.array(v, np.int32),
                        km=np.array(w, np.float32), flood=np.array(flood, bool))
    print(f"saved {OUT.name}: {len(nodes)} nodes, {len(u)} edges, {OUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
