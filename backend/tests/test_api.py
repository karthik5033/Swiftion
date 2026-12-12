"""API integration tests using FastAPI TestClient."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient

from app import app

client = TestClient(app)


def test_meta():
    res = client.get("/api/meta")
    assert res.status_code == 200
    body = res.json()
    assert len(body["stores"]) == 4
    assert "bbox" in body["zone"]
    assert len(body["flood_spots"]) > 0
    assert len(body["levers"]) == 7


def test_scenarios():
    res = client.get("/api/scenarios")
    assert res.status_code == 200
    items = res.json()
    ids = {s["id"] for s in items}
    assert "stockout_store2" in ids
    assert "normal_weekday" in ids


def test_compare_stockout():
    res = client.post("/api/sim/compare", json={"scenario": "stockout_store2", "seed": 7})
    assert res.status_code == 200
    body = res.json()
    assert body["rushless"]["kpi"]["avg_min"] < body["baseline"]["kpi"]["avg_min"]
    assert len(body["rushless"]["timeline"]) > 0
    assert len(body["rushless"]["hist"]) > 0


def test_copilot():
    res = client.post(
        "/api/copilot",
        json={"message": "Heavy rain at 7 pm and 8 riders log off", "scenario": "normal_weekday"},
    )
    assert res.status_code == 200
    body = res.json()
    assert isinstance(body["reply"], str) and len(body["reply"].strip()) > 0
    plan = body["plan"]
    assert len(plan["changes"]) >= 2
    assert plan["playback"]["overrides"]["riders_off_at"] == [90, 8]
    assert plan["playback"]["overrides"]["rain"] == [90, 150]
    assert plan["playback"]["policy"] == plan["policies"][0]["id"]
    from app import LiveChunkRequest, _live_pair
    from rushless.metrics import kpi
    req = LiveChunkRequest(scenario=plan["scenario"], seed=plan["seed"], playback=plan["playback"])
    _, approved, _, _ = _live_pair(req)
    actual = kpi(approved.run())
    for metric in ("avg_min", "cost_per_order", "on_time_pct", "cancelled"):
        assert actual[metric] == plan["policies"][0][metric]
    assert body["tokens"]["saved_pct"] > 0


def test_eta_quote():
    res = client.post(
        "/api/eta/quote",
        json={
            "lat": 12.912,
            "lon": 77.642,
            "items": 4,
            "seed": 11,
            "green_slot": True,
            "gate_meet": True,
            "scenario": "normal_weekday",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["eta_lo"] <= body["eta_hi"]
    assert body["coverage"] == 90
    assert body["store"]
    assert body["explanation"]
    assert body["seed"] == 11
    assert body["steps"][-1]["label"] == "Delivered"
    times = [step["minute"] for step in body["steps"]]
    assert times == sorted(times) and min(times) >= 4


def test_eta_coverage_holds_under_overload():
    from rushless.engine import Sim
    from rushless.metrics import kpi
    assert kpi(Sim("combined_chaos", 7, "rushless").run())["coverage"] >= 75


def test_copilot_replays_base_demand():
    from rushless import copilot
    from rushless.engine import Sim
    from rushless.metrics import kpi
    assert kpi(copilot.run_with("normal_weekday", {}, 7, "rushless"))["avg_min"] == kpi(Sim("normal_weekday", 7, "rushless").run())["avg_min"]


def test_live_chunk_stitches_and_applies_chaos():
    first = client.post("/api/live/chunk", json={"scenario": "normal_weekday", "from_t": 0, "span": 2}).json()
    second = client.post("/api/live/chunk", json={"scenario": "normal_weekday", "from_t": first["t"], "span": 2}).json()
    assert first["frames"] and second["frames"]
    assert second["frames"][0]["t"] > first["frames"][-1]["t"]
    out = client.post("/api/live/chunk", json={"scenario": "normal_weekday", "from_t": 4, "span": 1, "chaos": [{"kind": "stockout", "t": 1}]}).json()
    assert any(s["stock_alerts"] for s in out["frames"][-1]["stores"])


def test_live_resume_and_socket_match_with_approved_policy():
    import json
    from urllib.parse import urlencode

    setup = {
        "playback": {"overrides": {"riders_off_at": [1, 8], "rain": [0, 60]}, "policy": "batch"},
        "chaos": [{"kind": "stockout", "t": 2}],
    }
    payload = {"scenario": "normal_weekday", **setup}
    full = client.post("/api/live/chunk", json={**payload, "span": 4}).json()["frames"][-1]
    resumed = client.post("/api/live/chunk", json={**payload, "from_t": 3.75, "span": 0.25}).json()["frames"][-1]
    query = urlencode({"setup": json.dumps({**setup, "from_t": 3.75})})
    with client.websocket_connect("/ws/live?" + query) as ws:
        assert ws.receive_json()["fleet"] == "baseline"
        socket_frame = ws.receive_json()
    for frame in (resumed, socket_frame):
        assert frame["t"] == full["t"] == 240
        assert frame["orders"] == full["orders"]
        assert frame["events"] == full["events"]
        assert frame["stores"] == full["stores"]
        assert any(store["stock_alerts"] for store in frame["stores"])
        assert any(r["status"] == "offline" for r in frame["riders"])
        assert all("last_decision" in r for r in frame["riders"])
        assert frame["orders"] and all(o["reasons"] for o in frame["orders"])


def test_invalid_playback_is_rejected():
    for overrides in ({"riders": 500}, {"surge": [10, 180, 100]}, {"traffic": [0, 90, 0]}):
        result = client.post("/api/live/chunk", json={
            "scenario": "normal_weekday", "playback": {"overrides": overrides},
        })
        assert result.status_code == 422


def test_judge_saved_and_fresh_match(monkeypatch):
    import app as api

    payload = {"scenario": "normal_weekday", "seeds": 1}
    saved = client.post("/api/sim/judge", json=payload).json()
    assert saved["source"] == "precomputed"
    def reject_cache(*args):
        raise AssertionError("fresh benchmark used cached simulation")

    monkeypatch.setattr(api, "_get_sim", reject_cache)
    fresh = client.post("/api/sim/judge", json={**payload, "fresh": True}).json()
    assert fresh["source"] == "live"
    assert fresh["rows"] == saved["rows"]
    assert fresh["seed_hash"] == saved["seed_hash"]


def test_socket_reports_injection_tick_and_replay_honours_it():
    with client.websocket_connect("/ws/live?speed=2") as ws:
        ws.receive_json()
        ws.receive_json()
        ws.send_json({"chaos": "stockout"})
        for _ in range(12):
            frame = ws.receive_json()
            if frame.get("applied"):
                break
        event = frame["applied"][0]
        assert event == {"index": 0, "t": frame["t"] / 60 - 0.25}
    replay = client.post("/api/live/chunk", json={
        "scenario": "normal_weekday", "from_t": event["t"], "span": 0.25,
        "chaos": [{"kind": "stockout", "t": event["t"]}],
    }).json()["frames"][-1]
    assert replay["stores"] == frame["stores"]
    assert any(store["stock_alerts"] for store in replay["stores"])


def test_approved_final_cost_matches_after_fleets_finish():
    from app import LiveChunkRequest, _live_pair
    from rushless import metrics, tools

    req = LiveChunkRequest(scenario="normal_weekday", from_t=225, playback={"policy": "gate"})
    _, sw, _, _ = _live_pair(req)
    forecast = tools.run_with(req.scenario, {"gate_meet_uptake": 0.6}, req.seed)
    assert metrics.kpi(sw)["cost_per_order"] == metrics.kpi(forecast)["cost_per_order"]


def test_checkout_respects_quantities_for_equal_size_baskets():
    # At minute 60 the nearby cart has 122 units of milk and 26 of coffee.
    location = {"lat": 12.912, "lon": 77.641, "scenario": "monsoon_evening", "seed": 7}

    def quote(items):
        return client.post("/api/eta/quote", json={**location, "items": items})

    milk = quote(["milk"] * 27)
    coffee = quote(["coffee"] * 27)
    assert milk.status_code == coffee.status_code == 200
    assert milk.json()["store"] == "E-cart 1"
    assert not coffee.json()["store"].startswith("E-cart")
    for invalid in ([], ["unknown"], ["milk"] * 51):
        assert quote(invalid).status_code == 422


def test_copilot_stockouts_respect_named_products():
    from rushless import copilot

    def stockout(message):
        return copilot.parse(message)["overrides"]["stockout"]

    assert stockout("Milk runs out at HSR Sector 2 at 6 pm") == {"store": "S1", "skus": [0], "from": 30}
    assert stockout("BTM runs out of coffee and tomatoes")["skus"] == [3, 4]
    assert stockout("Stock-out at Koramangala")["skus"] == [0, 1, 2]


def test_live_chunk_from_t_past_the_end_is_clamped():
    out = client.post("/api/live/chunk", json={"scenario": "normal_weekday", "from_t": 1e9, "span": 1})
    assert out.status_code == 200 and out.json()["done"]
