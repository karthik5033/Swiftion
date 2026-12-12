"""Rule-based operations copilot with temporary scenario patching and TOON encoding."""
import json
import re
import threading

from . import engine, geo, metrics, scenarios

SIM_START_MIN = 17 * 60 + 30  # 17:30 evening peak start
_PATCH_LOCK = threading.Lock()
_TIME_RE = re.compile(r"\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b|\b(1[7-9]|20):([0-5]\d)\b", re.IGNORECASE)

_STORE_ALIASES = {
    "S1": ("s1", "store 1", "hsr", "hsr sector 2"),
    "S2": ("s2", "store 2", "koramangala", "koramangala 5th block"),
    "S3": ("s3", "store 3", "btm", "btm 2nd stage"),
    "S4": ("s4", "store 4", "bommanahalli"),
}


def _extract_times(message: str):
    times = []
    for m in _TIME_RE.finditer(message):
        if m.group(1) is not None:
            hr = int(m.group(1))
            mn = int(m.group(2) or 0)
            ampm = m.group(3).lower()
            if ampm == "pm" and hr < 12:
                hr += 12
            elif ampm == "am" and hr == 12:
                hr = 0
        else:
            hr = int(m.group(4))
            mn = int(m.group(5))
        sim_min = max(0, min(180, (hr * 60 + mn) - SIM_START_MIN))
        times.append((m.start(), sim_min))
    return times


def _nearest_time(times, pos: int, default: int) -> int:
    if not times:
        return default
    return min(times, key=lambda item: abs(item[0] - pos))[1]


def _match_store(lower: str) -> dict:
    for store in geo.STORES:
        sid = store["id"]
        for alias in _STORE_ALIASES.get(sid, (sid.lower(),)):
            if re.search(rf"\b{re.escape(alias)}\b", lower):
                return store
    return next(s for s in geo.STORES if s["id"] == "S2")


def _add_lever(levers: list[str], name: str):
    if name not in levers:
        levers.append(name)



def _clock(minute):
    """Sim minute (0 = 17:30) as a clock time, e.g. 90 -> '7:00 pm'."""
    h, m = divmod(17 * 60 + 30 + int(minute), 60)
    return f"{(h - 1) % 12 + 1}:{m:02d} {'pm' if h >= 12 else 'am'}"

def parse(message: str) -> dict:
    """Detect operational intents from a natural-language message."""
    lower = message.lower()
    times = _extract_times(message)
    overrides = {}
    changes = []
    levers = []

    rain_m = re.search(r"\b(?:rain\w*|monsoon|pour\w*|downpour|storm\w*|flood\w*)\b", lower)
    if rain_m:
        start = _nearest_time(times, rain_m.start(), 30)
        end = start + 60
        overrides["rain"] = (start, end)
        changes.append(f"Add rain window from {_clock(start)} to {_clock(end)}")
        _add_lever(levers, "monsoon routing")
        _add_lever(levers, "demand-aware repositioning")

    traffic_m = re.search(r"\b(?:traffic|jam\w*|gridlock\w*|congest\w*|road\s*block\w*|slow\s+roads?)\b", lower)
    if traffic_m:
        start = _nearest_time(times, traffic_m.start(), 60)
        overrides["traffic"] = (start, start + 60, 0.7)
        changes.append(f"Slow every road to 70% speed from {_clock(start)} to {_clock(start + 60)}")
        _add_lever(levers, "surge batching")
        _add_lever(levers, "demand-aware repositioning")

    rider_m = (
        re.search(r"(\d+)\s+riders?\s+(?:log(?:ged|ging)?\s*off|absent|short|offline|unavailable|missing)", lower)
        or re.search(r"(?:shortage\s+of|absent|short|lost|lose|without)\s+(\d+)\s+riders?", lower)
        or re.search(r"(\d+)\s+(?:fewer|less)\s+riders?", lower)
    )
    rider_out = r"\briders?\s+(?:log(?:ged|ging)?\s*off|absent|short|strike\w*|quit\w*|sick|offline|no[\s-]?show\w*)\b|\brider\s+(?:shortage|strike)\b|\b(?:strike|walkout|short[\s-]?staffed|understaffed)\b"
    rider_any = rider_m or re.search(rider_out, lower)
    if rider_any and times:
        # a time was given: riders drop out at that moment instead of missing the whole shift
        count = int(rider_m.group(1)) if rider_m else 10
        start = _nearest_time(times, rider_any.start(), 90)
        overrides["riders_off_at"] = (start, count)
        changes.append(f"Take {count} of 50 riders offline at {_clock(start)}")
        _add_lever(levers, "demand-aware repositioning")
        _add_lever(levers, "surge batching")
    elif rider_m:
        count = int(rider_m.group(1))
        frac = min(0.95, max(0.0, count / 50))
        overrides["riders_absent"] = frac
        changes.append(f"Set riders absent to {count}/50 ({round(frac * 100)}%)")
        _add_lever(levers, "demand-aware repositioning")
        _add_lever(levers, "surge batching")
    elif rider_any:
        overrides["riders_absent"] = 10 / 50
        changes.append("Set riders absent to 10/50 (20%)")
        _add_lever(levers, "demand-aware repositioning")
        _add_lever(levers, "surge batching")

    stock_m = re.search(r"\b(?:stock[\s-]?out|out\s+of\s+(?:milk|stock|bread|eggs|inventory)|ran\s+out|runs?\s+out|running\s+out)\b", lower)
    if stock_m:
        store = _match_store(lower)
        start = _nearest_time(times, stock_m.start(), 30)
        overrides["stockout"] = {"store": store["id"], "skus": [0, 1, 2], "from": start}
        changes.append(f"Simulate stock-out at {store['name']} ({store['id']}) from {_clock(start)}")
        _add_lever(levers, "smart store choice")
        _add_lever(levers, "micro-depot e-cart")

    surge_m = re.search(r"\b(?:match|surge|ipl|cricket|spike|festival|diwali|sale|rush)\b", lower)
    if surge_m:
        start = _nearest_time(times, surge_m.start(), 90)
        if start >= 180:
            start = 90
        overrides["surge"] = (start, 180, 1.5)
        changes.append(f"Apply 1.5x demand surge from {_clock(start)} to {_clock(180)}")
        _add_lever(levers, "surge batching")
        _add_lever(levers, "demand-aware repositioning")

    if re.search(r"\b(?:gated|high[\s-]?rise|apartments?|societ(?:y|ies)|towers?)\b", lower):
        overrides["gated_share"] = 0.7
        changes.append("Raise gated high-rise share to 70%")
        _add_lever(levers, "society batching and Gate-Meet")

    return {"overrides": overrides, "changes": changes, "levers": levers}


def run_with(base_scenario_id: str, overrides: dict, seed: int = 7, fleet: str = "rushless"):
    """Temporarily patch scenarios.SCENARIOS with '_copilot' and run a simulation."""
    if base_scenario_id not in scenarios.SCENARIOS:
        raise KeyError(f"Unknown scenario '{base_scenario_id}'")
    base = scenarios.SCENARIOS[base_scenario_id]
    with _PATCH_LOCK:
        scenarios.SCENARIOS["_copilot"] = {
            **base,
            **overrides,
            "demand_id": base_scenario_id,
            "name": f"{base['name']} (copilot)",
            "description": base["description"],
            "tags": [*base.get("tags", []), "copilot"],
        }
        try:
            sim = engine.Sim("_copilot", seed=seed, fleet=fleet)
        finally:
            scenarios.SCENARIOS.pop("_copilot", None)
    return sim.run()


def _scalar(val) -> str:
    if val is None:
        return "null"
    if isinstance(val, bool):
        return "true" if val else "false"
    if isinstance(val, (int, float)):
        return str(val)
    text = str(val)
    if not text or any(ch in text for ch in (",", "\n", '"')) or text != text.strip():
        return json.dumps(text)
    return text


def _is_uniform_dict_list(items) -> bool:
    if not isinstance(items, list) or not items or not isinstance(items[0], dict) or not items[0]:
        return False
    keys = list(items[0].keys())
    return all(isinstance(item, dict) and list(item.keys()) == keys for item in items)


def toon(obj, indent: int = 0) -> str:
    """Encode a dict/list structure into compact TOON notation."""
    pad = " " * indent
    if isinstance(obj, dict):
        lines = []
        for k, v in obj.items():
            if _is_uniform_dict_list(v):
                keys = list(v[0].keys())
                lines.append(f"{pad}{k}[{len(v)}]{{{','.join(keys)}}}:")
                for row in v:
                    lines.append(f"{pad}  {','.join(_scalar(row[col]) for col in keys)}")
            elif isinstance(v, dict):
                lines.append(f"{pad}{k}:")
                lines.append(toon(v, indent + 2))
            elif isinstance(v, list):
                if all(not isinstance(x, (dict, list)) for x in v):
                    lines.append(f"{pad}{k}[{len(v)}]: {','.join(_scalar(x) for x in v)}")
                else:
                    lines.append(f"{pad}{k}[{len(v)}]:")
                    for item in v:
                        lines.append(toon(item, indent + 2))
            else:
                lines.append(f"{pad}{k}: {_scalar(v)}")
        return "\n".join(lines)
    if isinstance(obj, list):
        return "\n".join(f"{pad}- {_scalar(x)}" for x in obj)
    return f"{pad}{_scalar(obj)}"


def sim_summary(sim) -> dict:
    """Build a compact sim-state summary (stores + first 30 riders)."""
    return {
        "t": round(sim.t, 1),
        "fleet": sim.fleet,
        "stores": [
            {
                "id": s.id,
                "name": s.name,
                "queue": len(s.queue) + len(s.picking),
                "done": s.done,
                "stock_alerts": len(s.out_of_stock),
            }
            for s in sim.stores.values()
        ],
        "riders": [
            {
                "id": r.id,
                "status": r.status,
                "lat": round(r.pos[0], 4),
                "lon": round(r.pos[1], 4),
                "orders_done": r.orders_done,
                "km": round(r.km, 1),
            }
            for r in sim.riders[:30]
        ],
    }


def token_stats(sim) -> dict:
    """Compare approximate token counts (len/4) between JSON and TOON for sim state."""
    summary = sim_summary(sim)
    json_text = json.dumps(summary)
    toon_text = toon(summary)
    json_tokens = max(1, round(len(json_text) / 4))
    toon_tokens = max(1, round(len(toon_text) / 4))
    saved_pct = round(100 * (json_tokens - toon_tokens) / json_tokens, 1)
    return {"json": json_tokens, "toon": toon_tokens, "saved_pct": saved_pct}


def ask(message: str, scenario_id: str = "normal_weekday", seed: int = 7) -> dict:
    """Run copilot counterfactual analysis for a message on a base scenario."""
    if scenario_id not in scenarios.SCENARIOS:
        raise KeyError(f"Unknown scenario '{scenario_id}'")

    parsed = parse(message)
    if not parsed["overrides"]:
        sim = engine.Sim(scenario_id, seed=seed, fleet="rushless").run()
        return {
            "reply": (
                "No operational change matched that prompt. Try one of these questions: "
                "1) What if heavy rain hits at 7 pm and 8 riders log off? "
                "2) What happens if Koramangala runs out of milk at 6 pm? "
                "3) How does RushLess handle an IPL match surge with gated high-rise orders?"
            ),
            "tokens": token_stats(sim),
        }

    base_sim = run_with(scenario_id, parsed["overrides"], seed=seed, fleet="baseline")
    plan_sim = run_with(scenario_id, parsed["overrides"], seed=seed, fleet="rushless")
    b_kpi = metrics.kpi(base_sim)
    p_kpi = metrics.kpi(plan_sim)
    levers_text = ", ".join(parsed["levers"]) if parsed["levers"] else "smart dispatch"

    reply = (
        f"RushLess leans on {levers_text} to absorb these changes. "
        f"Average delivery improves from {b_kpi['avg_min']} min on baseline to {p_kpi['avg_min']} min on RushLess. "
        f"On-time delivery reaches {p_kpi['on_time_pct']}% compared to {b_kpi['on_time_pct']}%."
    )
    return {
        "reply": reply,
        "plan": {"changes": parsed["changes"]},
        "result": {"baseline_kpi": b_kpi, "plan_kpi": p_kpi},
        "tokens": token_stats(plan_sim),
    }
