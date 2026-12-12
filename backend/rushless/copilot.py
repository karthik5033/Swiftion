"""Rule-based operations copilot with isolated scenario forks and TOON encoding."""
import json
import re

from . import engine, geo, metrics, scenarios

SIM_START_MIN = 17 * 60 + 30  # 17:30 evening peak start
_FLEET = scenarios.BASE["riders"]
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
        count = min(_FLEET, int(rider_m.group(1))) if rider_m else 10
        start = _nearest_time(times, rider_any.start(), 90)
        overrides["riders_off_at"] = (start, count)
        changes.append(f"Take {count} of {_FLEET} riders offline at {_clock(start)}")
        _add_lever(levers, "demand-aware repositioning")
        _add_lever(levers, "surge batching")
    elif rider_m:
        count = min(int(_FLEET * 0.95), int(rider_m.group(1)))
        frac = min(0.95, max(0.0, count / _FLEET))
        overrides["riders_absent"] = frac
        changes.append(f"Set riders absent to {count}/{_FLEET} ({round(frac * 100)}%)")
        _add_lever(levers, "demand-aware repositioning")
        _add_lever(levers, "surge batching")
    elif rider_any:
        overrides["riders_absent"] = 10 / _FLEET
        changes.append(f"Set riders absent to 10/{_FLEET} ({round(1000 / _FLEET)}%)")
        _add_lever(levers, "demand-aware repositioning")
        _add_lever(levers, "surge batching")

    stock_m = re.search(r"\b(?:stock[\s-]?out|out\s+of\s+(?:milk|stock|bread|eggs?|tomato(?:es)?|coffee|inventory)|ran\s+out|runs?\s+out|running\s+out)\b", lower)
    if stock_m:
        store = _match_store(lower)
        start = _nearest_time(times, stock_m.start(), 30)
        aliases = {"egg": "eggs", "tomatoes": "tomato"}
        words = {aliases.get(word, word) for word in re.findall(r"[a-z]+", lower)}
        names = [name for name in scenarios.PRODUCT_SKUS if name in words]
        names = names or ["milk", "bread", "eggs"]
        overrides["stockout"] = {"store": store["id"], "skus": [scenarios.PRODUCT_SKUS[n] for n in names], "from": start}
        changes.append(f"Simulate stock-out of {', '.join(names)} at {store['name']} ({store['id']}) from {_clock(start)}")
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
    """Run a forked copy of a scenario with overrides (kept for older callers; see tools.run_with)."""
    from . import tools
    return tools.run_with(base_scenario_id, overrides, seed, fleet)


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


# ---------------- LLM (optional, advisory) ----------------
_LLM_STATE = {"checked": 0.0, "model": None}
SYSTEM = ("You are the RushLess AI Ops Copilot for quick-commerce dark stores in Bengaluru South. "
          "You are advisory only: dispatch stays automatic, the operator approves any change. "
          "You get simulation results as TOON tables (a compact table format: name[rows]{columns}: then one row per line). "
          "Reply in at most 5 short sentences: the risk, the recommended policy with its predicted on-time %, avg minutes "
          "and cost per order, and one thing to watch. Use only numbers from the tables.")


def llm_model():
    """Name of a local Ollama model if one is reachable (checked at most once a minute), else None."""
    import os
    import time
    import urllib.request
    if time.time() - _LLM_STATE["checked"] < 60:
        return _LLM_STATE["model"]
    _LLM_STATE["checked"] = time.time()
    host = os.environ.get("OLLAMA_HOST", "http://localhost:11434").rstrip("/")
    try:
        with urllib.request.urlopen(f"{host}/api/tags", timeout=0.6) as r:
            models = [m["name"] for m in json.loads(r.read()).get("models", [])]
        want = os.environ.get("RUSHLESS_LLM_MODEL")
        _LLM_STATE["model"] = want if want in models else (models[0] if models else None)
    except Exception:
        _LLM_STATE["model"] = None
    return _LLM_STATE["model"]


def llm_reply(model: str, question: str, context: str):
    import os
    import urllib.request
    host = os.environ.get("OLLAMA_HOST", "http://localhost:11434").rstrip("/")
    body = json.dumps({"model": model, "stream": False, "options": {"temperature": 0.2},
                       "messages": [{"role": "system", "content": SYSTEM},
                                    {"role": "user", "content": f"Operator question: {question}\n\n{context}"}]}).encode()
    try:
        req = urllib.request.Request(f"{host}/api/chat", data=body, headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=25) as r:
            return json.loads(r.read())["message"]["content"].strip()
    except Exception:
        return None


CHAT_SYSTEM = ("You are the RushLess AI Ops Copilot, talking with a shift lead who runs quick-commerce dark stores in "
               "Bengaluru South (HSR Layout, Koramangala, BTM, Bommanahalli). RushLess dispatches riders automatically: "
               "it batches orders, picks the store that can deliver soonest, pre-positions idle riders from a demand "
               "forecast, routes around flood spots and quotes calibrated ETA windows; riders never ride faster than "
               "25 km/h. You are advisory only. Be warm, plain and brief (at most 4 sentences). Answer the question "
               "that was asked. Use only numbers from the context tables; never invent figures. When it helps, suggest "
               "one concrete what-if they can ask you to simulate, e.g. heavy rain at 7 pm with 8 riders logging off, "
               "a stock-out of milk at Koramangala at 6 pm, or a match-night surge to gated high-rises.")


def gemini_reply(question: str, context: str, system: str = SYSTEM, history=None):
    """Narrative from Google Gemini when GEMINI_API_KEY is set; None on any failure (caller falls back)."""
    import os
    import urllib.request
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        return None, None
    model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
    body = json.dumps({
        "system_instruction": {"parts": [{"text": system}]},
        "contents": [*({"role": "model" if h.get("role") == "assistant" else "user", "parts": [{"text": str(h.get("text", ""))[:2000]}]}
                       for h in (history or [])[-6:]),
                     {"role": "user", "parts": [{"text": f"Operator question: {question}\n\n{context}"}]}],
        # thinking off: this is a short summary of numbers we already computed, so keep it fast
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 400, "thinkingConfig": {"thinkingBudget": 0}},
    }).encode()
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        data=body, headers={"Content-Type": "application/json", "x-goog-api-key": key})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            out = json.loads(r.read())
        text = "".join(p.get("text", "") for p in out["candidates"][0]["content"]["parts"]).strip()
        return (text or None), model
    except Exception as e:  # network, quota, bad key: never break the copilot, the template still answers
        import logging
        logging.getLogger("rushless.copilot").warning("Gemini call failed: %s", type(e).__name__)
        return None, model


def ask(message: str, scenario_id: str = "normal_weekday", seed: int = 7, history=None) -> dict:
    """Copilot turn: parse the question into events, fork the simulation, test policies, recommend.

    Tool calls (same tools the MCP server exposes): inject_event -> fork_sim -> test_policies.
    The narrative comes from Gemini (GEMINI_API_KEY) or a local LLM (Ollama) when available, otherwise from a template; the
    numbers always come from the simulator.
    """
    from . import tools
    if scenario_id not in scenarios.SCENARIOS:
        raise KeyError(f"Unknown scenario '{scenario_id}'")

    parsed = parse(message)
    if not parsed["overrides"]:
        sim = engine.Sim(scenario_id, seed=seed, fleet="rushless").run()
        # not a what-if: talk normally, grounded in tonight's actual results for both fleets
        base = engine.Sim(scenario_id, seed=seed, fleet="baseline").run()
        keep = ("avg_min", "p90_min", "on_time_pct", "cost_per_order", "cancelled")
        sc = scenarios.SCENARIOS[scenario_id]
        ctx = toon({"scenario": [{"name": sc.get("name", scenario_id), "seed": seed,
                                  "about": sc.get("description", "")}],
                    "tonight": [{"fleet": f, **{k: metrics.kpi(s)[k] for k in keep}} for f, s in (("baseline", base), ("rushless", sim))]})
        chat, gem = gemini_reply(message, ctx, CHAT_SYSTEM, history)
        if chat:
            return {"reply": chat, "tokens": token_stats(sim), "engine": f"gemini:{gem}"}
        return {
            "reply": (
                "I could not find a disruption in that question. Try: "
                "1) What if heavy rain hits at 7 pm and 8 riders log off? "
                "2) What happens if Koramangala runs out of milk at 6 pm? "
                "3) How do we handle an IPL match surge with gated high-rise orders?"
            ),
            "tokens": token_stats(sim),
            "engine": "rule-based",
        }

    trace = [{"tool": "inject_event", "args": parsed["changes"]}]
    base_sim = tools.run_with(scenario_id, parsed["overrides"], seed, "baseline")
    plan_sim = tools.run_with(scenario_id, parsed["overrides"], seed, "rushless")
    b_kpi, p_kpi = metrics.kpi(base_sim), metrics.kpi(plan_sim)
    trace.append({"tool": "fork_sim", "args": {"scenario": scenario_id, "seed": seed}})
    policies = tools.test_policies(scenario_id, seed, overrides=parsed["overrides"], full_kpi=p_kpi)
    trace.append({"tool": "test_policies", "args": {"options": len(policies)}})
    best = policies[0]

    keep = ("avg_min", "p90_min", "on_time_pct", "cost_per_order", "cancelled")
    context_obj = {
        "what_if": parsed["changes"],
        "fork": [{"fleet": "baseline", **{k: b_kpi[k] for k in keep}}, {"fleet": "rushless", **{k: p_kpi[k] for k in keep}}],
        "policies": policies,
    }
    context = toon(context_obj)
    tok = token_stats(plan_sim)
    ctx_json, ctx_toon = len(json.dumps(context_obj)) // 4, len(context) // 4
    tok["context_json"], tok["context_toon"] = ctx_json, ctx_toon

    levers_text = ", ".join(parsed["levers"]) if parsed["levers"] else "smart dispatch"
    template = (
        f"On a copy of tonight's simulation, the baseline would average {b_kpi['avg_min']} min with "
        f"{b_kpi['on_time_pct']}% on time; RushLess, using {levers_text}, gets {p_kpi['avg_min']} min and "
        f"{p_kpi['on_time_pct']}% on time at Rs {p_kpi['cost_per_order']} per order. "
        f"Best policy tested: {best['policy']} ({best['on_time_pct']}% on time, {best['avg_min']} min, "
        f"Rs {best['cost_per_order']} per order). Approve it to apply; nothing changes until you do."
    )
    reply, gem = gemini_reply(message, context)
    engine_name = f"gemini:{gem}" if reply else "rule-based"
    if not reply:
        model = llm_model()
        reply = llm_reply(model, message, context) if model else None
        engine_name = f"ollama:{model}" if reply else "rule-based"
    return {
        "reply": reply or template,
        "engine": engine_name,
        "plan": {"scenario": scenario_id, "seed": seed,
                 "playback": {"overrides": parsed["overrides"], "policy": best["id"]},
                 "changes": parsed["changes"], "policies": policies, "recommended": best["policy"]},
        "result": {"baseline_kpi": b_kpi, "plan_kpi": p_kpi},
        "tokens": tok,
        "toon_context": context,
        "trace": trace,
    }
