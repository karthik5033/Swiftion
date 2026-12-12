# Tasks
Goal: build RushLess (spec = `RushLess_Final_Solution.md`, product renamed) — Bengaluru South quick-commerce digital twin + decision engine + Control Room, beating baseline by ≥15% avg time and ≥20% on-time.
Updated: 2026-12-10

## Repo layout (all tasks follow this)
- `sim/` — Python 3.11 package `rushless` (`sim/rushless/...`), deps in `sim/pyproject.toml`
- `backend/` — FastAPI + WebSocket (`backend/app.py`), imports `rushless`
- `web/` — Vite + React + TypeScript Control Room
- `scenarios/` — YAML scenario cards · `data/` — generated map/matrix files (gitignored) · `reports/` — eval output

## Shared contracts
- **Sim model**: `sim/rushless/model.py`, `policy.py`, `config.py` (written by Claude in T1). Every sim task imports these; never redefine entities.
- **Stream message** (backend → web, one JSON per tick per fleet):
  `{"t": <sim seconds>, "fleet": "rushless"|"baseline", "riders": [{"id","lat","lon","status","fatigue"}], "orders": [{"id","lat","lon","status","store","eta_lo","eta_hi"}], "stores": [{"id","lat","lon","queue","riders_waiting","stock_alerts":[str]}], "kpi": {"avg_min","p90_min","on_time_pct","cost_per_order","breaches","decision_ms","tokens_saved_pct"}}`
  Rider status ∈ idle | to_store | at_store | delivering | break | repositioning. Order status ∈ placed | picking | ready | out | delivered | cancelled.

---

## Wave 1 (run in parallel)

### T1 · Core sim contracts · Claude · todo
Why Claude: data model and policy interface shape every later task.
Files: `sim/rushless/model.py`, `sim/rushless/policy.py`, `sim/rushless/config.py`

### T2 · Python scaffold + Bengaluru H3 travel-time matrix · Antigravity · todo
Files: `sim/pyproject.toml`, `sim/rushless/__init__.py`, `sim/rushless/geo/build_matrix.py`, `sim/rushless/geo/lookup.py`, `data/flood_spots.yaml`, `.gitignore`
Prompt:
> Create the Python package `rushless` under `sim/` (Python 3.11, `sim/pyproject.toml` with deps: osmnx, networkx, h3>=4, numpy, polars, simpy, pyyaml, duckdb, pytest). Write `sim/rushless/geo/build_matrix.py` (runnable as `python -m rushless.geo.build_matrix`): download the OSM drive network with osmnx for bbox north 12.945, south 12.895, east 77.660, west 77.600 (HSR Layout, Koramangala, BTM, Bommanahalli edge, Bengaluru); add edge travel times (osmnx speeds, cap 25 km/h); cover the bbox with H3 res-9 cells; snap each cell centre to the nearest graph node; compute hex-to-hex travel seconds with one Dijkstra per source node; save `data/hexes.parquet` (columns: idx, h3, lat, lon, node) and `data/hex_matrix.npy` (float32, seconds, inf for unreachable). Also save `data/edge_hex.parquet` mapping graph edges (u,v) to H3 cell. Write `sim/rushless/geo/lookup.py` with class `Geo` that loads those files once and offers `travel_s(h_from, h_to, speed_factor=1.0) -> float`, `hex_of(lat, lon) -> str`, `latlon(h) -> (lat, lon)`, `neighbors(h, k) -> list[str]`. Create `data/flood_spots.yaml` with 6 placeholder waterlogging spots inside the bbox (name, lat, lon, radius_m) and a top comment saying they are assumptions to be replaced with BBMP list data. Add a root `.gitignore` (Python, node_modules, `data/*.npy`, `data/*.parquet`, `reports/`). Add `sim/tests/test_geo.py` that checks travel_s(a,a)==0 and the matrix is square and mostly finite (skip if data files are missing). Done when: `pip install -e sim` works, the build script finishes and writes the files, `pytest sim/tests/test_geo.py` passes. Keep the change minimal. When done, list the files you changed. Reply with one line per file changed, nothing else.

Done when: build script writes `data/` files; `pytest sim/tests/test_geo.py` passes.

### T3 · Control Room scaffold with mock stream · Antigravity · todo
Files: `web/` (new Vite app), `web/src/mock.ts`, `web/src/App.tsx`, `web/src/components/KpiStrip.tsx`, `web/src/components/MapView.tsx`
Prompt:
> Create a Vite + React + TypeScript app in `web/`. Deps: maplibre-gl, react-map-gl, deck.gl (@deck.gl/react, @deck.gl/layers, @deck.gl/geo-layers), recharts. Build a dark full-screen "RushLess Control Room": a MapLibre map (free style `https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json`) centred on 12.92, 77.63 zoom 13, with deck.gl ScatterplotLayers for stores (large), riders (coloured by status) and orders (small), and a top KPI strip showing avg_min, p90_min, on_time_pct, cost_per_order, breaches, decision_ms, tokens_saved_pct. Data comes from a hook `useStream(url)` in `web/src/stream.ts` that opens a WebSocket to `ws://localhost:8000/ws`; if it cannot connect, fall back to `web/src/mock.ts`, which emits fake messages every 500 ms. Message shape (TypeScript type in `web/src/types.ts`): {"t": number, "fleet": "rushless"|"baseline", "riders": [{id,lat,lon,status,fatigue}], "orders": [{id,lat,lon,status,store,eta_lo,eta_hi}], "stores": [{id,lat,lon,queue,riders_waiting,stock_alerts: string[]}], "kpi": {avg_min,p90_min,on_time_pct,cost_per_order,breaches,decision_ms,tokens_saved_pct}}. Rider status: idle|to_store|at_store|delivering|break|repositioning. Show baseline fleet riders as translucent grey "ghosts", rushless riders bright. Keep components small, no UI library, plain CSS in `web/src/index.css`. Done when: `npm install && npm run build` succeeds and `npm run dev` shows the map with moving mock riders and a live KPI strip. Keep the change minimal. When done, list the files you changed. Reply with one line per file changed, nothing else.

Done when: `npm run build` passes; dev page shows moving mock riders + KPIs.

---

## Wave 2 (after wave 1; needs T1 contracts)

### T4 · Demand generator + catalogue · Antigravity · todo
Files: `sim/rushless/sim/demand.py`, `sim/tests/test_demand.py`
Prompt: (written after T1 lands — must reference real class names)

### T5 · SimPy engine: stores, pickers, riders + baseline policy · Antigravity · todo
Files: `sim/rushless/sim/engine.py`, `sim/rushless/sim/stores.py`, `sim/rushless/sim/riders.py`, `sim/rushless/policies/baseline.py`
Prompt: (written after T1)

### T6 · Metrics + decision log (DuckDB/Parquet) · Antigravity · todo
Files: `sim/rushless/metrics.py`, `sim/tests/test_metrics.py`

### T7 · 7 scenario cards · Antigravity · todo
Files: `scenarios/*.yaml` (spec §5.3)

### T8 · FastAPI + WebSocket stream, chaos endpoints · Antigravity · todo
Files: `backend/app.py`, `backend/requirements.txt`

## Wave 3 (after wave 2)

### T9 · Decision engine: smart store, JIT handoff, PyVRP rolling batching, society batching, safety caps · Claude · todo
Why Claude: core optimisation logic and hard constraints; decides whether we hit the ≥15% / ≥20% bar.
Files: `sim/rushless/policies/rushless.py`, `sim/rushless/policies/batching.py`

### T10 · Eval runner: scenarios × 10 seeds, ablations, waterfall chart · Antigravity · todo
Files: `sim/rushless/eval.py`, `Makefile`

### T11 · Control Room panels: ghost trails, store/rider panels, chaos buttons, "Why?" drawer · Antigravity · todo
Files: `web/src/components/*`

## Wave 4 (after wave 3)

### T12 · Forecasting: Chronos-2 + LightGBM + naive benchmark · Antigravity · todo
Files: `sim/rushless/ml/forecast.py`

### T13 · ETA quantile model trained on sim logs · Antigravity · todo
Files: `sim/rushless/ml/eta.py`

### T14 · Conformal ETA calibration, forecast-driven repositioning, Monsoon Mode · Claude · todo
Why Claude: calibration correctness (coverage ≈ 90%) and repositioning trade-offs.
Files: `sim/rushless/ml/conformal.py`, `sim/rushless/policies/reposition.py`

## Wave 5 (after wave 4; scope-cut order applies: Copilot → micro-depots → Gate-Meet UI)

### T15 · Micro-depots + Gate-Meet + last-100m dwell · Antigravity · todo
### T16 · MCP server (fork_sim tools) + TOON encoder + Copilot chat panel · Antigravity · todo
### T17 · Judge Mode + Docker Compose + README · Antigravity · todo
### T18 · Perf check (<2 s @ 500 active orders) + final review · Claude · todo
