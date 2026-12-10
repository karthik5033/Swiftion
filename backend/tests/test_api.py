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
    assert body["swiftion"]["kpi"]["avg_min"] < body["baseline"]["kpi"]["avg_min"]
    assert len(body["swiftion"]["timeline"]) > 0
    assert len(body["swiftion"]["hist"]) > 0


def test_copilot():
    res = client.post(
        "/api/copilot",
        json={"message": "Heavy rain at 7 pm and 8 riders log off", "scenario": "normal_weekday"},
    )
    assert res.status_code == 200
    body = res.json()
    assert isinstance(body["reply"], str) and len(body["reply"].strip()) > 0
    assert len(body["plan"]["changes"]) >= 2
    assert body["tokens"]["saved_pct"] > 0


def test_eta_quote():
    res = client.post(
        "/api/eta/quote",
        json={
            "lat": 12.912,
            "lon": 77.642,
            "items": 4,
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


def test_eta_coverage_holds_under_overload():
    from swiftion.engine import Sim
    from swiftion.metrics import kpi
    assert kpi(Sim("combined_chaos", 7, "swiftion").run())["coverage"] >= 75


def test_copilot_replays_base_demand():
    from swiftion import copilot
    from swiftion.engine import Sim
    from swiftion.metrics import kpi
    assert kpi(copilot.run_with("normal_weekday", {}, 7, "swiftion"))["avg_min"] == kpi(Sim("normal_weekday", 7, "swiftion").run())["avg_min"]


def test_live_chunk_stitches_and_applies_chaos():
    first = client.post("/api/live/chunk", json={"scenario": "normal_weekday", "from_t": 0, "span": 2}).json()
    second = client.post("/api/live/chunk", json={"scenario": "normal_weekday", "from_t": first["t"], "span": 2}).json()
    assert first["frames"] and second["frames"]
    assert second["frames"][0]["t"] > first["frames"][-1]["t"]
    out = client.post("/api/live/chunk", json={"scenario": "normal_weekday", "from_t": 4, "span": 1, "chaos": [{"kind": "stockout", "t": 1}]}).json()
    assert any(s["stock_alerts"] for s in out["frames"][-1]["stores"])
