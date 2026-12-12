"""Scenario cards. Times are minutes from sim start (sim covers the 17:30-20:30 evening peak)."""

# Product names shared by customer checkout and Copilot. IDs are Zipf demand ranks.
PRODUCT_SKUS = {"milk": 0, "bread": 1, "eggs": 2, "tomato": 3, "coffee": 4}

BASE = {
    "orders_per_hour": 175,
    "riders": 54,
    "gated_share": 0.40,
    "rain": None,            # (start_min, end_min)
    "rain_demand": 1.15,
    "rain_speed": 0.85,
    "riders_off_in_rain": 0.0,
    "riders_absent": 0.0,
    "stockout": None,        # {"store": id, "skus": [...], "from": min}
    "surge": None,           # (start_min, end_min, mult)
}

SCENARIOS = {
    "normal_weekday": {"name": "Normal weekday", "description": "A regular evening peak across HSR, Koramangala and BTM.", "tags": ["baseline"]},
    "monsoon_evening": {"name": "Monsoon evening", "description": "Heavy rain from 6 to 8 pm: demand up 15%, roads 15% slower, flood spots active, 8% of riders log off.",
                        "tags": ["weather"], "rain": (30, 150), "riders_off_in_rain": 0.08},
    "rider_shortage": {"name": "Rider shortage", "description": "A fifth of riders are absent for the whole evening.", "tags": ["supply"], "riders_absent": 0.20},
    "stockout_store2": {"name": "Stock-out at Koramangala", "description": "Milk, bread and eggs run out at the Koramangala store at 6 pm.",
                        "tags": ["inventory"], "stockout": {"store": "S2", "skus": [0, 1, 2], "from": 30}},
    "match_night": {"name": "Match night", "description": "Orders jump 45% from 7 pm when the match starts.", "tags": ["demand"], "surge": (90, 180, 1.45)},
    "gated_peak": {"name": "Gated high-rise peak", "description": "70% of orders go to gated apartment towers with slow gates and lifts.", "tags": ["last-100m"], "gated_share": 0.70},
    "combined_chaos": {"name": "Combined chaos", "description": "Monsoon, rider shortage, a stock-out and a match surge at once.", "tags": ["stress"],
                       "rain": (30, 150), "riders_off_in_rain": 0.08, "riders_absent": 0.05,
                       "stockout": {"store": "S2", "skus": [0, 1, 2], "from": 30}, "surge": (90, 180, 1.2)},
}


# Not a dashboard card: a whole operating day (08:00-24:00) used to show scale (thousands of orders/day).
# Riders work two overlapping 9-hour shifts, so nobody rides all day.
DAY_SCENARIOS = {
    "full_day": {"name": "Full operating day", "description": "08:00 to midnight with breakfast, lunch and evening peaks.",
                 "tags": ["scale"], "curve": "day", "minutes": 960, "orders_per_hour": 300, "riders": 140,
                 "shifts": [(0, 540), (420, 960)], "rain": (600, 690), "riders_off_in_rain": 0.0},
}


def get(scenario_id):
    if scenario_id in DAY_SCENARIOS:
        return {**BASE, **DAY_SCENARIOS[scenario_id], "id": scenario_id}
    if scenario_id not in SCENARIOS:
        raise KeyError(f"Unknown scenario '{scenario_id}'")
    return {**BASE, **SCENARIOS[scenario_id], "id": scenario_id}


def listing():
    return [{"id": k, "name": v["name"], "description": v["description"], "tags": v["tags"]} for k, v in SCENARIOS.items()]


LEVERS = [
    {"id": "smart_store", "name": "Smart store choice", "description": "Send each order to the store that can deliver it soonest (queue, pick, rider and road time); offer a substitute on stock-outs."},
    {"id": "jit", "name": "Zero-wait handoff", "description": "Riders arrive as the bag is packed, and pickers serve orders whose rider is on the way first."},
    {"id": "batching", "name": "Batching and routing", "description": "PyVRP re-plans batches every 15 s and Hungarian matching assigns riders, only when every promise still holds."},
    {"id": "reposition", "name": "Demand-aware repositioning", "description": "A learned demand forecast sends idle riders to the store or e-cart with the most orders per free rider."},
    {"id": "micro_depot", "name": "Zipf micro-depots", "description": "Two e-carts with the 20 most-ordered items park at forecast hotspots; baskets they cover skip picking."},
    {"id": "society", "name": "Society batching and Gate-Meet", "description": "One gate entry for orders in the same apartment society; Gate-Meet offered at checkout when busy."},
    {"id": "monsoon", "name": "Monsoon routing", "description": "Route around waterlogged spots when it rains."},
]
ALL_LEVERS = [l["id"] for l in LEVERS]
