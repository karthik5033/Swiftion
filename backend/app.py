"""FastAPI backend for RushLess quick-commerce simulation and ops copilot."""
import asyncio
from contextlib import asynccontextmanager
import base64
from collections import OrderedDict
import hashlib
import statistics
import threading
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import json
import pathlib



def _load_local_env():
    """Local dev: read KEY=value lines from the repo's .env.local / .env (git-ignored).
    Never overrides real environment variables, so production settings (e.g. on Vercel) win."""
    import os
    root = pathlib.Path(__file__).resolve().parent.parent
    for name in (".env.local", ".env"):
        f = root / name
        if not f.is_file():
            continue
        for line in f.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_local_env()

from rushless import copilot, decision_log, engine, geo, metrics, scenarios, tools, vrp  # noqa: E402

@asynccontextmanager
async def _lifespan(_app):
    # _warm_default is defined below; it only runs once the app starts serving
    threading.Thread(target=_warm_default, daemon=True).start()
    yield


app = FastAPI(title="RushLess API", lifespan=_lifespan)

app.add_middleware(GZipMiddleware, minimum_size=2048)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_CACHE_MAX = 64
_SIM_CACHE: OrderedDict[tuple, engine.Sim] = OrderedDict()
_CACHE_LOCK = threading.Lock()


@app.exception_handler(KeyError)
async def key_error_handler(_request: Request, exc: KeyError):
    detail = exc.args[0] if exc.args else str(exc)
    return JSONResponse(status_code=404, content={"detail": str(detail)})


def _get_sim(scenario: str, seed: int = 7, fleet: str = "rushless", levers: list[str] | tuple[str, ...] | None = None) -> engine.Sim:
    resolved = tuple(scenarios.ALL_LEVERS) if (levers is None and fleet == "rushless") else tuple(levers or ())
    key = (scenario, seed, fleet, resolved)
    with _CACHE_LOCK:
        cached = _SIM_CACHE.get(key)
        if cached is not None:
            _SIM_CACHE.move_to_end(key)
            return cached
    sim = engine.Sim(scenario, seed=seed, fleet=fleet, levers=list(resolved)).run()
    with _CACHE_LOCK:
        _SIM_CACHE[key] = sim
        _SIM_CACHE.move_to_end(key)
        while len(_SIM_CACHE) > _CACHE_MAX:
            _SIM_CACHE.popitem(last=False)
    return sim


def _sim_payload(sim: engine.Sim) -> dict:
    return {"kpi": metrics.kpi(sim), "timeline": sim.timeline, "hist": metrics.hist(sim)}


def _pct_delta(base_val: float, sw_val: float) -> float:
    return round(100 * (sw_val - base_val) / base_val, 1) if base_val else 0.0


class LoginRequest(BaseModel):
    name: str
    email: str
    role: str


class SimRunRequest(BaseModel):
    scenario: str
    seed: int = Field(7, ge=0, le=1_000_000)
    fleet: Literal["baseline", "rushless"] = "rushless"
    levers: list[str] | None = None


class SimCompareRequest(BaseModel):
    scenario: str
    seed: int = Field(7, ge=0, le=1_000_000)


class SimJudgeRequest(BaseModel):
    fresh: bool = False
    scenario: str
    seeds: int = Field(default=5, ge=1, le=20)  # bounded so one request fits a serverless time limit


class EtaQuoteRequest(BaseModel):
    lat: float
    lon: float
    seed: int = Field(7, ge=0, le=1_000_000)
    # Preserve the original item-count contract for API clients without a product list.
    items: Annotated[int, Field(ge=1, le=50)] | Annotated[list[str], Field(min_length=1, max_length=50)] = 4
    gate_meet: bool = False
    green_slot: bool = False
    scenario: str = "normal_weekday"


class CopilotTurn(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field("", max_length=4000)


class CopilotRequest(BaseModel):
    message: str = Field(..., max_length=2000)
    scenario: str = "normal_weekday"
    seed: int = Field(7, ge=0, le=1_000_000)
    history: list[CopilotTurn] = Field(default_factory=list, max_length=20)


@app.post("/api/auth/login")
def auth_login(req: LoginRequest):
    token = base64.b64encode(req.email.encode("utf-8")).decode("ascii")
    return {"token": token, "user": {"name": req.name, "email": req.email, "role": req.role}}


@app.get("/api/meta")
def get_meta():
    return {
        "stores": [{"id": s["id"], "name": s["name"], "lat": s["lat"], "lon": s["lon"]} for s in geo.STORES],
        "zone": {"bbox": geo.BBOX},
        "flood_spots": geo.FLOOD_SPOTS,
        "levers": scenarios.LEVERS,
    }


_DATA = pathlib.Path(__file__).parent / "rushless" / "data"


def _json_file(name):
    try:
        return json.loads((_DATA / name).read_text())
    except Exception:
        return None


@app.get("/api/system")
def get_system():
    """What is real under the hood: road matrix, solver, models and their measured accuracy."""
    return {
        "roads": geo.matrix_info(),
        "solver": {"batching": "PyVRP rolling horizon, 15 s ticks" if vrp.HAVE_PYVRP else "greedy fallback",
                   "matching": "Hungarian (scipy.optimize.linear_sum_assignment)",
                   "budget_ms": int(vrp.SOLVE_BUDGET_S * 1000)},
        "eta": _json_file("eta_conformal.json"),
        "forecast": _json_file("forecast_benchmark.json"),
        "results": _json_file("results.json"),
        "copilot": {"llm": copilot.llm_model(), "mcp_tools": ["list_scenarios", "get_state", "inject_event", "fork_sim",
                                                              "compare_kpis", "test_policies", "explain_order"]},
    }


@app.get("/api/results")
def get_results():
    """10-seed evaluation (python -m rushless.evaluate) plus a recorded copilot example."""
    res = _json_file("results.json")
    if res is None:
        raise HTTPException(status_code=404, detail="Run `python -m rushless.evaluate` to generate results")
    return {**res, "copilot_example": _json_file("copilot_example.json"), "eta": _json_file("eta_conformal.json"),
            "forecast": _json_file("forecast_benchmark.json")}


@app.get("/api/decisions/summary")
def decisions_summary(scenario: str = "normal_weekday", seed: int = Query(7, ge=0, le=1_000_000)):
    """DuckDB over the run's Parquet decision log: per-store accuracy and how often each lever fired."""
    if scenario not in scenarios.SCENARIOS:
        raise KeyError(f"Unknown scenario '{scenario}'")
    decision_log.write(_get_sim(scenario, seed, "rushless", None), scenario, seed)
    return decision_log.summary(scenario, seed)


@app.get("/api/scenarios")
def get_scenarios():
    return scenarios.listing()


@app.post("/api/sim/run")
def sim_run(req: SimRunRequest):
    sim = _get_sim(req.scenario, req.seed, req.fleet, req.levers)
    return _sim_payload(sim)


@app.post("/api/sim/compare")
def sim_compare(req: SimCompareRequest):
    base_sim = _get_sim(req.scenario, req.seed, "baseline", None)
    sw_sim = _get_sim(req.scenario, req.seed, "rushless", None)
    base_out = _sim_payload(base_sim)
    sw_out = _sim_payload(sw_sim)
    bk, sk = base_out["kpi"], sw_out["kpi"]
    return {
        "baseline": base_out,
        "rushless": sw_out,
        "delta": {
            "avg_pct": _pct_delta(bk["avg_min"], sk["avg_min"]),
            "p90_pct": _pct_delta(bk["p90_min"], sk["p90_min"]),
            "on_time_pts": round(sk["on_time_pct"] - bk["on_time_pct"], 1),
            "cost_pct": _pct_delta(bk["cost_per_order"], sk["cost_per_order"]),
        },
    }


@app.post("/api/sim/ablation")
def sim_ablation(req: SimCompareRequest):
    base_sim = _get_sim(req.scenario, req.seed, "baseline", None)
    steps = [{"lever": "baseline", "avg_min": metrics.kpi(base_sim)["avg_min"]}]
    for i in range(1, len(scenarios.ALL_LEVERS) + 1):
        prefix = scenarios.ALL_LEVERS[:i]
        sim = _get_sim(req.scenario, req.seed, "rushless", prefix)
        steps.append({"lever": scenarios.ALL_LEVERS[i - 1], "avg_min": metrics.kpi(sim)["avg_min"]})
    return {"steps": steps}



def _warm_default():
    """Precompute the app's default view (monsoon evening, seed 7) so the first Overview load is instant."""
    try:
        sim_ablation(SimCompareRequest(scenario="monsoon_evening", seed=7))
    except Exception:  # warming is best-effort; requests compute on demand anyway
        pass

@app.post("/api/sim/judge")
def sim_judge(req: SimJudgeRequest):
    if req.scenario not in scenarios.SCENARIOS:
        raise KeyError(f"Unknown scenario '{req.scenario}'")
    pre = None if req.fresh else (_json_file("results.json") or {}).get("scenarios", {}).get(req.scenario)
    saved = pre and req.seeds <= len(pre["per_seed"])
    rows = pre["per_seed"][:req.seeds] if saved else []
    if not saved:
        for seed in range(1, req.seeds + 1):
            # A fresh benchmark must also bypass the in-process simulation cache.
            bk, sk = (metrics.kpi(engine.Sim(req.scenario, seed, fleet).run())
                      for fleet in ("baseline", "rushless"))
            rows.append({
                "seed": seed, "baseline_avg": bk["avg_min"], "rushless_avg": sk["avg_min"],
                "baseline_on_time": bk["on_time_pct"], "rushless_on_time": sk["on_time_pct"],
            })
    stat_keys = ("baseline_avg", "rushless_avg", "baseline_on_time", "rushless_on_time")
    mean = {k: round(statistics.fmean(r[k] for r in rows), 2) for k in stat_keys}
    std = {k: round(statistics.pstdev(r[k] for r in rows), 2) for k in stat_keys}
    seed_hash = hashlib.sha256(json.dumps(rows, sort_keys=True).encode()).hexdigest()[:12]
    return {"rows": rows, "mean": mean, "std": std, "seed_hash": seed_hash, "source": "precomputed" if saved else "live"}


@app.post("/api/eta/quote")
def eta_quote(req: EtaQuoteRequest):
    if isinstance(req.items, int):
        skus = list(range(req.items))
    else:
        if any(product not in scenarios.PRODUCT_SKUS for product in req.items):
            raise HTTPException(status_code=422, detail="Unknown checkout product")
        skus = [scenarios.PRODUCT_SKUS[product] for product in req.items]
    sim = engine.Sim(req.scenario, seed=req.seed, fleet="rushless")
    offset = 4 if req.green_slot else 0
    while sim.t < 60 + offset:
        sim.step()
    order = engine.Order(
        sim.next_id,
        {
            "t": sim.t,
            "lat": req.lat,
            "lon": req.lon,
            "items": skus,
            "gated": True,
            "dwell": 4.0,
            "gm_draw": -1.0 if req.gate_meet else 1.0,
        },
    )
    sim.next_id += 1
    sim.place(order)
    explanation = " ".join(order.reasons)
    # Replay the customer's actual simulated order, including early assignments and cancellations.
    steps = []
    rider = None
    packed = False
    departed = False
    while sim.t < order.t + 90:
        sim.step()
        elapsed = sim.t - order.t + offset
        if order.rider and not rider:
            rider = order.rider
            steps.append({"label": "Rider assigned", "minute": elapsed, "detail": rider})
        if order.t_ready is not None and not packed:
            steps.append({"label": "Packed", "minute": elapsed, "detail": sim.stores[order.store].name})
            packed = True
        if order.t_out is not None and not departed:
            steps.append({"label": "On the way", "minute": elapsed, "detail": "Rider left the store"})
            departed = True
        if order.status in ("delivered", "cancelled"):
            delivered = order.status == "delivered"
            steps.append({"label": "Delivered" if delivered else "Cancelled", "minute": elapsed,
                          "detail": ("At the gate" if order.gate_meet else "At your door") if delivered
                          else "No available rider"})
            break
    else:
        steps.append({"label": "Still in progress", "minute": 90 + offset, "detail": "End of replay"})
    return {
        "steps": steps,
        "seed": req.seed,
        "scenario": req.scenario,
        "store": sim.stores[order.store].name,
        "eta_lo": order.eta_lo + offset,
        "eta_hi": order.eta_hi + offset,
        "coverage": 90,
        "explanation": explanation,
    }


@app.get("/api/riders")
def get_riders(scenario: str = "normal_weekday", seed: int = Query(7, ge=0, le=1_000_000)):
    sim = _get_sim(scenario, seed, "rushless", None)
    mean_done = sum(r.orders_done for r in sim.riders) / max(1, len(sim.riders))
    return [
        {
            "id": r.id,
            "status": r.status,
            "fatigue": round(min(1.0, r.work_streak / engine.BREAK_AFTER), 2),
            "orders_done": r.orders_done,
            "km": round(r.km, 2),
            "hours": round(r.busy / 60, 2),
            "breaks": r.breaks,
            "max_speed": round(r.max_speed, 1),
            "fairness": round(max(0.0, min(1.0, 1.0 - abs(r.orders_done - mean_done) / max(mean_done, 1.0))), 2),
            "last_decision": r.last_decision,
        }
        for r in sim.riders
    ]


@app.get("/api/stores")
def get_stores(scenario: str = "normal_weekday", seed: int = Query(7, ge=0, le=1_000_000)):
    sim = _get_sim(scenario, seed, "rushless", None)
    return [
        {
            "id": s.id,
            "name": s.name,
            "queue": len(s.queue) + len(s.picking),
            "peak_queue": s.peak_q,
            "avg_queue": round(s.q_sum / s.q_n, 1) if s.q_n else 0.0,
            "pickers": None if s.mobile else s.pickers,
            "mobile": s.mobile,
            "stock_alerts": [f"SKU {x} ran out during the peak" for x in sorted(s.stock_seen)],
            "riders_waiting": s.peak_wait,
            "orders_today": s.done,
        }
        for s in sim.stores.values()
    ]


@app.get("/api/decisions/{order_id}")
def get_decision(order_id: str, scenario: str = "normal_weekday", seed: int = Query(7, ge=0, le=1_000_000)):
    sim = _get_sim(scenario, seed, "rushless", None)
    order = next((o for o in sim.orders if o.id == order_id), None)
    if order is None:
        raise HTTPException(status_code=404, detail=f"Order '{order_id}' not found")
    return {"order_id": order.id, "store": order.store, "rider": order.rider, "reasons": list(order.reasons)}


@app.post("/api/copilot")
def post_copilot(req: CopilotRequest):
    return copilot.ask(req.message, req.scenario, req.seed, [h.model_dump() for h in req.history])



class LiveChaos(BaseModel):
    kind: Literal["monsoon", "riders_off", "stockout", "match"]
    t: float = Field(ge=0)  # sim minute the chaos fires at


Minute = Annotated[int, Field(ge=0, le=240)]
Factor = Annotated[float, Field(ge=0.5, le=1)]


class Stockout(BaseModel):
    store: Literal["S1", "S2", "S3", "S4"]
    skus: list[Annotated[int, Field(ge=0, le=99)]] = Field(max_length=20)
    start: Minute = Field(alias="from")


class LiveOverrides(BaseModel, extra="forbid"):
    rain: tuple[Minute, Minute] | None = None
    rain_speed: Factor | None = None
    traffic: tuple[Minute, Minute, Factor] | None = None
    surge: tuple[Minute, Minute, Annotated[float, Field(ge=1, le=2)]] | None = None
    riders_off_at: tuple[Minute, Annotated[int, Field(ge=0, le=54)]] | None = None
    riders_absent: float | None = Field(None, ge=0, le=0.95)
    gated_share: float | None = Field(None, ge=0, le=1)
    stockout: Stockout | None = None


class Playback(BaseModel, extra="forbid"):
    overrides: LiveOverrides = Field(default_factory=LiveOverrides)
    policy: Literal["adaptive", "batch", "gate"] = "adaptive"


class LiveChunkRequest(BaseModel):
    playback: Playback = Field(default_factory=Playback)
    scenario: str
    seed: int = Field(7, ge=0, le=1_000_000)
    from_t: float = Field(0.0, ge=0)  # return frames after this sim minute (clamped to the run length)
    span: float = Field(6.0, gt=0, le=30)  # sim minutes of frames to return
    chaos: list[LiveChaos] = Field(default_factory=list, max_length=20)


def _live_pair(req):
    """Both transports replay identical demand, approved policy and timestamped disruptions."""
    overrides = req.playback.overrides.model_dump(exclude_none=True, by_alias=True)
    _, extra, policy = tools.POLICIES[req.playback.policy]
    base = engine.Sim(req.scenario, req.seed, "baseline", overrides=overrides)
    sw = engine.Sim(req.scenario, req.seed, "rushless", overrides={**overrides, **extra}, policy=policy)
    saved_pct = copilot.token_stats(sw)["saved_pct"]
    pending = sorted(req.chaos, key=lambda c: c.t)[::-1]
    while sw.t < min(req.from_t, sw.minutes + 45):  # bounded even for a huge from_t
        _live_step(base, sw, pending)
    # Prime dispatch change detection without replaying stale feed entries at chunk boundaries.
    for sim in (base, sw):
        sim._new_decisions()
    return base, sw, pending, saved_pct


def _live_step(base, sw, pending):
    while pending and pending[-1].t <= sw.t:
        kind = pending.pop().kind
        base.chaos(kind)
        sw.chaos(kind)
    for sim in (base, sw):
        # Keep the clocks aligned after one fleet finishes without charging extra idle pay.
        if sim.t >= sim.minutes and not sim.pending and not sim.active():
            sim.t += engine.DT
        else:
            sim.step()


@app.post("/api/live/chunk")
def live_chunk(req: LiveChunkRequest):
    if req.scenario not in scenarios.SCENARIOS:
        raise HTTPException(status_code=404, detail=f"Unknown scenario '{req.scenario}'")
    base, sw, pending, saved_pct = _live_pair(req)
    end_t = min(req.from_t + req.span, sw.minutes + 45)
    frames = []
    while sw.t < end_t:
        _live_step(base, sw, pending)
        for sim in (base, sw):
            frame = sim.frame()
            frame["kpi"]["tokens_saved_pct"] = saved_pct
            frames.append(frame)
    return {"frames": frames, "t": sw.t, "done": sw.t >= sw.minutes + 45}


@app.websocket("/ws/live")
async def ws_live(ws: WebSocket, scenario: str = "normal_weekday",
                  seed: int = Query(7, ge=0, le=1_000_000), speed: float = 4.0,
                  setup: str = Query("{}", max_length=4096)):
    await ws.accept()
    try:
        req = LiveChunkRequest(scenario=scenario, seed=seed, **json.loads(setup))
        if scenario not in scenarios.SCENARIOS:
            raise ValueError
    except (TypeError, ValueError):
        await ws.send_json({"detail": "Invalid live simulation setup"})
        await ws.close(code=1008)
        return

    tick_sleep = 0.25 / max(0.25, min(float(speed), 60.0))
    base, sw, pending, saved_pct = await asyncio.to_thread(_live_pair, req)
    stop = asyncio.Event()
    applied = []

    async def recv_chaos():
        try:
            while not stop.is_set():
                msg = await ws.receive_json()
                kind = msg.get("chaos") if isinstance(msg, dict) else None
                if kind in ("monsoon", "riders_off", "stockout", "match") and len(req.chaos) < 20:
                    # The operator may be seeing an older frame. Report the actual injection tick.
                    applied.append({"index": len(req.chaos), "t": sw.t})
                    req.chaos.append(LiveChaos(kind=kind, t=sw.t))
                    base.chaos(kind)
                    sw.chaos(kind)
        except WebSocketDisconnect:
            stop.set()
        except Exception:
            stop.set()

    recv_task = asyncio.create_task(recv_chaos())
    try:
        while not stop.is_set() and sw.t < sw.minutes + 45:
            _live_step(base, sw, pending)
            for sim in (base, sw):
                frame = sim.frame()
                frame["kpi"]["tokens_saved_pct"] = saved_pct
                if sim is sw and applied:
                    frame["applied"] = applied[:]
                    applied.clear()
                await ws.send_json(frame)
            try:
                await asyncio.wait_for(stop.wait(), timeout=tick_sleep)
                break
            except asyncio.TimeoutError:
                pass
        if not stop.is_set():
            await ws.close()
    except WebSocketDisconnect:
        pass
    finally:
        stop.set()
        recv_task.cancel()
        try:
            await recv_task
        except asyncio.CancelledError:
            pass
