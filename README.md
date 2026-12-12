# RushLess

The ops brain for 15-minute delivery: faster quick-commerce deliveries in Bengaluru South through better planning, not faster riders.

Built for CodeRED'26 (MyStartupWave, PS 02 HyperSpeed Quick Commerce) by team MODIfication.

## Results (10 seeds, reproducible)

Baseline = nearest store + first free rider + a fixed 10-minute promise, which is how a typical dispatcher works today. Both fleets get identical orders, the same 54 riders, the same 25 km/h cap and the same mandatory breaks. On-time means delivered within 15 minutes, and cancelled orders count as late. Every number below comes from `python -m rushless.evaluate` (seed hash `f82c12577c31`). The full tables are in [docs/RESULTS.md](docs/RESULTS.md).

| Scenario | Avg minutes (baseline → RushLess) | On-time % | Cost ₹/order | Meets brief* |
|---|---|---|---|---|
| Normal weekday | 11.0 → **10.4** (−6%) | 86.1 → **92.6** | 64.0 → 62.5 | no |
| Monsoon evening | 32.0 → **19.9** (−38%) | 26.1 → **36.2** | 68.6 → 65.3 | yes |
| Rider shortage | 22.4 → **15.0** (−33%) | 40.5 → **56.5** | 68.1 → 66.3 | yes |
| Stock-out at Koramangala | 25.8 → **11.1** (−57%) | 25.6 → **85.8** | 69.9 → 65.1 | yes |
| Match night | 21.3 → **14.6** (−32%) | 43.4 → **59.5** | 66.9 → 65.2 | yes |
| Gated high-rise peak | 13.4 → **11.5** (−15%) | 69.3 → **86.8** | 67.4 → 64.1 | yes |
| Combined chaos | 38.3 → **24.4** (−36%) | 16.8 → **24.0** | 69.2 → 63.7 | yes |

\*The brief asks for at least 15% faster or 20% more on-time, without a higher cost. **6 of 7 scenarios meet it, and cost per order is lower in all 7.** On a calm weekday the baseline is already 86% on time, so there is little left to win. We report that case as it is.

- **Full operating day** (08:00–24:00, ~2,960 orders, two rider shifts, seeds 1–3): average 21.6 → **14.3 min**, on-time 53.2% → **69.8%**, cost ₹61.2 → **₹53.9**.
- **Stress test**: a burst of 709 orders pushed 751 orders open at once. While more than 500 orders were open, a full dispatch tick (PyVRP for every store plus Hungarian matching) took **19 ms on average and 95 ms at worst**. A checkout decision (store choice plus ETA window) took **1.7 ms**, against a 2,000 ms limit.
- **ETA promise**: on held-out seeds the mean absolute error is **2.1 min** and **90.3%** of deliveries land inside the quoted window (90% target). Averaged across the seven scenarios: MAE 2.0 min, coverage 91.2%.
- **Demand forecast** (orders per zone over the next 20 min, held-out seeds): naive MAE 3.78, Chronos-2 zero-shot 3.32, **LightGBM 2.62**. LightGBM won, so it runs in production. Chronos-2 can be switched on with `RUSHLESS_FORECASTER=chronos2`.

## What is real

| Piece | Implementation |
|---|---|
| Road travel times | OpenStreetMap drive network (osmnx) → H3 res-9 cells (329) → all-pairs Dijkstra (SciPy). A second matrix routes around flood spots, and a third flags wet roads. The median road/straight-line ratio is 1.35. See `backend/rushless/build_matrix.py`. |
| Batching | **PyVRP** open-VRP per store, re-solved every 15 s (rolling horizon, 250 ms budget). Release time = predicted pack-complete time, soft deadline = SLA, plus a same-society bonus. |
| Rider matching | **Hungarian** assignment (`scipy.optimize.linear_sum_assignment`) of routes to riders, with a fatigue term so riders who have worked less get the next order. |
| Smart store choice | Picks the store that delivers soonest, counting queue, exact picker schedule, rider approach and road time. Includes stock-out substitutes and two e-carts with Zipf top-20 stock. |
| Zero-wait handoff | Exact pack-time forecast; pickers prioritise orders whose rider is on the way. |
| Repositioning | Idle riders wait where forecast orders per free rider is highest. The forecast is a learned LightGBM model. |
| ETA promise | LightGBM point and 5%/95% quantile models (18 live features) with split-conformal calibration (CQR) and a live adaptive-conformal correction. |
| Last 100 m | Gate and lift dwell, one gate entry for same-society drops, and Gate-Meet (₹10 off, counted in cost), offered when busy or raining. |
| Copilot | Tools `inject_event`, `fork_sim`, `compare_kpis`, `test_policies` and `explain_order`, served over **MCP** (`backend/mcp_server.py`). Context is sent as **TOON**, about 60% fewer tokens than JSON. Narration comes from Ollama when installed, otherwise from a template. The numbers always come from the simulator. |
| Decision log | Every assignment and promise goes to Parquet (Polars), queried with **DuckDB** (`/api/decisions/summary`). |

### Simplifications we are open about

- Orders and riders are simulated: seeded Poisson demand over six hotspots, Zipf baskets, 4 dark stores and 2 e-carts. We have no real order log yet.
- Traffic is a fixed road graph with a rain slowdown (−15%). There is no live traffic feed.
- The flood spots are five known waterlogging points, not a live BBMP feed.
- The ETA and forecast models are trained on simulator output, so their accuracy is accuracy against the simulator.

## Run locally

```sh
pip install -r backend/requirements.txt
cd backend && uvicorn app:app --port 8000
```

```sh
cd web && npm install && npm run dev
```

Open `http://localhost:5173` and click **Continue as demo operator**. On Windows, `./start.ps1` starts both servers.

Use the MCP copilot from any MCP client (for example Claude Desktop):

```sh
cd backend && python mcp_server.py
```

### Rebuild the data (optional)

```sh
pip install -r backend/requirements-offline.txt
cd backend
python -m rushless.build_matrix     # OSM + H3 road matrices   (~4 min, needs internet)
python -m rushless.forecast         # demand model + Chronos-2 benchmark
python -m rushless.eta              # ETA quantile models + conformal calibration
python -m rushless.evaluate         # 10-seed sweep, ablation, full day, stress test (~6 min)
```

## Demo script (5 minutes)

1. **Overview**: the monsoon evening runs side by side (baseline vs RushLess) on identical orders, with KPIs and "what made the difference".
2. **Live control room**: watch the map, then press *Monsoon* or *Riders log off* and see both fleets react. Flood spots are routed around.
3. **Scenarios**: seven stress cards with their 10-seed results. Run *Judge mode* for per-seed numbers and the seed hash.
4. **Copilot**: ask "What if it pours in Koramangala at 7 pm and 8 riders log off?". It forks the evening, tests three policies and recommends one, and nothing changes until you approve.
5. **Checkout**: an honest 90% ETA window. Toggle Gate-Meet to see the window shrink.
6. **Settings → Under the hood**: the live system card (road matrix, solver, models and their accuracy).

## Tests

```sh
cd backend && python -m pytest -q
```

## Project structure

```text
backend/
  app.py                 FastAPI REST + WebSocket server
  mcp_server.py          MCP server exposing the copilot tools
  rushless/
    engine.py            15 s tick simulator, dispatch, levers
    vrp.py               PyVRP batching + Hungarian matching
    geo.py               stores, hotspots, H3 road matrix lookups, flood routing
    eta.py               LightGBM quantile ETA + conformal calibration
    forecast.py          demand forecaster + Chronos-2 benchmark
    copilot.py, tools.py what-if copilot, TOON encoder, policy testing
    decision_log.py      Parquet + DuckDB decision log
    evaluate.py          reproducible evaluation -> data/results.json, docs/RESULTS.md
    data/                road matrices, trained models, results
  tests/test_api.py
web/                     React 19 + Vite + TypeScript + Tailwind, deck.gl/MapLibre, Recharts
docs/RESULTS.md          full evaluation tables
```

## Deploy

`vercel.json` deploys the Vite app statically and the FastAPI backend as a Python function at `/api/*`. Vercel functions cannot hold WebSockets, so the live room falls back to `POST /api/live/chunk`. Docker: `docker compose up --build`, then open `http://localhost:8080`.
