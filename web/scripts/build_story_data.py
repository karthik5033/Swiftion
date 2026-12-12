"""Build web/public/story/trips.json for the landing-page map story (run once, output is committed).

    python web/scripts/build_story_data.py

Stores, hotspots and flood spots come from backend/rushless/geo.py. Each trip is snapped to real roads
with the public OSRM demo router (about 90 requests, throttled to 1/s).
"""
import json
import math
import pathlib
import random
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from rushless import geo  # noqa: E402

OUT = ROOT / "web" / "public" / "story" / "trips.json"
OSRM = "https://router.project-osrm.org/route/v1/driving/"
SPEED = 120.0  # metres per story-second (time-lapse)
LOOP = 60.0
rng = random.Random(11)


def route(points):
    coords = ";".join(f"{lon:.5f},{lat:.5f}" for lat, lon in points)
    url = f"{OSRM}{coords}?overview=full&geometries=geojson"
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "story-data-builder"}), timeout=20) as r:
                d = json.load(r)
            time.sleep(1.0)
            if d.get("code") == "Ok":
                return d["routes"][0]["geometry"]["coordinates"]
        except Exception as e:  # network blip: back off and retry
            print("retry", attempt, e)
            time.sleep(3)
    return None


def stamps(path, start):
    out, t = [start], start
    for (x1, y1), (x2, y2) in zip(path, path[1:]):
        t += geo.km((y1, x1), (y2, x2)) * 1000 / SPEED
        out.append(round(t, 2))
    return out


def customer():
    b = geo.BBOX
    while True:
        w, lat, lon, s = rng.choices(geo.HOTSPOTS, weights=[h[0] for h in geo.HOTSPOTS])[0]
        p = (rng.gauss(lat, s), rng.gauss(lon, s))
        if b["south"] < p[0] < b["north"] and b["west"] < p[1] < b["east"]:
            return p


def pack(path, start):
    path = [[round(x, 5), round(y, 5)] for x, y in path]
    return {"path": path, "ts": stamps(path, start)}


stores = [(s["lat"], s["lon"]) for s in geo.STORES]
data = {"stores": geo.STORES, "flood": geo.FLOOD_SPOTS, "hotspots": geo.HOTSPOTS, "bbox": geo.BBOX, "loop": LOOP}

# live fleet: store -> customer deliveries spread across the loop
fleet = []
while len(fleet) < 64:
    s = rng.choices(stores, weights=[s["pickers"] for s in geo.STORES])[0]
    p = route([s, customer()])
    if p and len(p) > 3:
        fleet.append(pack(p, round(rng.uniform(-20, LOOP), 2)))
        print("fleet", len(fleet))
data["fleet"] = fleet

# reposition: idle riders drift to the stores the forecast says will be busiest
repo = []
while len(repo) < 12:
    s = stores[0] if len(repo) < 6 else rng.choice(stores[1:])
    p = route([customer(), s])
    if p and len(p) > 3:
        repo.append(pack(p, round(rng.uniform(0, 1.5), 2)))
data["reposition"] = repo

# batch: one rider, two drops in the same HSR society
hsr = stores[0]
a = (12.9168, 77.6512)
b = (12.9176, 77.6522)
data["batch"] = {"route": pack(route([hsr, a, b]), 0), "drops": [[a[1], a[0]], [b[1], b[0]]]}

# monsoon: BTM -> HSR crosses Silk Board; the flood-aware detour goes round via Koramangala
btm = stores[2]
dest = (12.9118, 77.6440)
data["monsoon"] = {
    "direct": pack(route([btm, dest]), 0),
    "detour": pack(route([btm, (12.9310, 77.6200), (12.9265, 77.6400), dest]), 0),  # stays >1 km from Silk Board
}

# stock-out: Koramangala is nearest but out of stock, HSR Sector 2 delivers sooner
kora = stores[1]
cust = (12.9250, 77.6330)
data["stockout"] = {
    "nearest": pack(route([kora, cust]), 0),
    "reroute": pack(route([hsr, cust]), 0),
    "customer": [cust[1], cust[0]],
}

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(data, separators=(",", ":")))
print("wrote", OUT, OUT.stat().st_size // 1024, "KB")
