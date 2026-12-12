# RushLess

The ops brain for 15-minute delivery: faster quick-commerce deliveries in Bengaluru South through better planning, not faster riders.

Built for CodeRED'26 (MyStartupWave, PS 02 HyperSpeed Quick Commerce) by team MODIfication.

## Results (10 seeds, reproducible)

Baseline = nearest store + first free rider + a fixed 10-minute promise, which is how a typical dispatcher works today. Both fleets get identical orders, the same 54 riders, the same 25 km/h cap and the same mandatory breaks. On-time means delivered within 15 minutes, and cancelled orders count as late. Every number below comes from `python -m rushless.evaluate` (seed hash `141638c6af95`). The full tables are in [docs/RESULTS.md](docs/RESULTS.md).

| Scenario | Avg minutes (baseline → RushLess) | On-time % | Cost ₹/order | Meets brief* |
|---|---|---|---|---|
| Normal weekday | 11.0 → **10.3** (−6%) | 86.3 → **92.5** | 63.9 → 62.1 | no |
| Monsoon evening | 31.9 → **19.7** (−38%) | 26.3 → **36.8** | 68.4 → 65.3 | yes |
| Rider shortage | 22.7 → **15.0** (−34%) | 39.6 → **57.4** | 68.2 → 66.3 | yes |
| Stock-out at Koramangala | 25.8 → **11.1** (−57%) | 25.4 → **85.5** | 70.1 → 65.1 | yes |
| Match night | 21.1 → **14.8** (−30%) | 43.4 → **57.3** | 66.8 → 65.1 | yes |
| Gated high-rise peak | 13.5 → **11.5** (−15%) | 69.0 → **86.8** | 67.3 → 64.4 | yes |
| Combined chaos | 38.4 → **24.5** (−36%) | 16.8 → **24.1** | 69.2 → 64.3 | yes |

\*The brief asks for at least 15% faster or 20% more on-time, without a higher cost. **6 of 7 scenarios meet it, and cost per order is lower in all 7.** On a calm weekday the baseline is already 86% on time, so there is little left to win. We report that case as it is.

- **Full operating day** (08:00–24:00, ~2,960 orders, two rider shifts, seeds 1–3): average 21.5 → **14.2 min**, on-time 53.2% → **69.5%**, cost ₹70.9 → **₹63.6**.
- **Stress test**: a burst of 709 orders pushed 750 orders open at once. While more than 500 orders were open, a full dispatch tick (PyVRP for every store plus Hungarian matching) took **19 ms on average and 110 ms at worst**. A checkout decision (store choice plus ETA window) took **1.4 ms**, against a 2,000 ms limit.
- **ETA promise**: on held-out seeds the mean absolute error is **2.1 min** and **90.3%** of deliveries land inside the quoted window (90% target). Averaged across the seven scenarios: MAE 2.0 min, coverage 91.4%.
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
| Copilot | Tools `inject_event`, `fork_sim`, `compare_kpis`, `test_policies` and `explain_order`, served over **MCP** (`backend/mcp_server.py`). Context is sent as **TOON**, about 60% fewer tokens than JSON. Narration comes from Gemini (`GEMINI_API_KEY`) or Ollama when configured, otherwise from a deterministic template. The numbers always come from the simulator. |
| Decision log | Every assignment and promise goes to Parquet, queried with **DuckDB** (`/api/decisions/summary`). |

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
2. **Live control room** — inject a stock-out, pause, change the speed, and resume. Use **Jump to time** to replay the same run with its timestamped events. Restart clears manually injected events. Late jumps can take a few seconds while the server reconstructs the run.
3. **Scenarios** — select a stress card. In **Judge mode**, compare saved results against a fresh run with the same number of seeds. Fresh runs in the UI offer one or three seeds to reduce timeout risk. Saved runs also offer five and ten. The hash here covers just the selected rows. For a custom run, adjust rain, riders, demand or inventory, then open the live room.
4. **Copilot** — ask “What if it pours in Koramangala at 7 pm and 8 riders log off?” Review the three policies and approve one recommendation. The live room starts a simulation with the proposed events and policy. Jump to 19:00 to see their impact. Use **Return to base scenario** to clear the plan. Manual events change the outcome from the original projection.
5. **Checkout** — change the basket, toggle Gate-Meet or the green slot and confirm a simulated order. The dispatcher checks whether the selected store or e-cart can supply the requested quantities. The order retains its original quote, scenario and seed during replay. Edit the basket to request a new quote.
6. **Analytics** — export the selected scenario and seed as CSV, including both fleets’ costs and delivery performance. The per-1,000 estimate extrapolates the simulated cost difference.
7. **Settings → Under the hood** — inspect the road matrix, solver, models and their accuracy.

The workspace seed accepts whole numbers from 1 to 1,000,000. Press Enter or leave the field to apply a change. Press Escape to cancel an edit. Changing the scenario or seed starts a new Copilot conversation.

Live overrides apply to the live room only. Switching the workspace scenario or seed clears the active plan. Playback history lasts for the current visit to the live room. Copilot approval affects this local simulation only.

## Tests

```sh
python -m pip install pytest httpx
cd backend && python -m pytest -q
```

Check the production frontend in a separate terminal with the API running on port 8000.

```sh
cd web && npm ci && npm run lint && npm run build && npm run preview
```

Verify the demo steps above in the preview. The browser should load a bundled MapLibre worker successfully. To exercise HTTP playback locally, set `VITE_LIVE_TRANSPORT=http` before building. The default tries WebSocket first.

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
web/                     React 19 + Vite + TypeScript + Tailwind, deck.gl/MapLibre, Three.js, Recharts
  /, /architecture, /simulation, /docs, /github   Public landing, architecture, simulation & docs
  /login, /app/*         Operator control room (Overview, Live, Scenarios, Analytics, Riders, Stores, Copilot, Checkout, Settings)
docs/RESULTS.md          full evaluation tables
```

## Deploy

`vercel.json` deploys the Vite app statically and the FastAPI backend as a Python function at `/api/*`. Vercel functions cannot hold WebSockets, so the live room falls back to `POST /api/live/chunk`. Docker: `docker compose up --build`, then open `http://localhost:8080`.
