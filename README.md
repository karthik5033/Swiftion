# RushLess

Faster quick-commerce deliveries in Bengaluru through planning, not faster riders.

## What it does

RushLess replaces fixed "10-minute" promises and greedy nearest-rider dispatch with a coordinated planning stack for dark-store operations in Bengaluru South:

- **Honest ETA windows via online conformal prediction**: Computes a calibrated 5th-to-95th percentile delivery window (`eta_lo` to `eta_hi`) from a rolling window of the last 300 prediction residuals (`actual - estimate`).
- **Smart store choice with stock-out recovery**: Assigns each order to the dark store minimizing `queue_wait + pick_minutes + travel_min`, automatically skipping stores experiencing SKU stock-outs (which otherwise trigger a 25-minute restock wait).
- **Zero-wait handoff**: Holds rider dispatch if the rider would arrive more than 1 minute before the order is packed, keeping riders available for ready orders.
- **Surge-adaptive batching**: Combines nearby orders onto multi-drop routes (up to 3 orders within 1.2 km normally, expanding to 4 orders within 1.8 km when waiting orders outnumber free riders) as long as no order exceeds its solo detour budget.
- **Demand-aware repositioning**: Rebalances idle riders every 10 minutes toward dark stores where forecast demand per free rider is more than double their current area, rather than forcing riders back to a fixed home store.
- **Micro-depot e-cart**: Operates a roaming e-cart carrying the top 20 Zipf-ranked SKUs with near-instant packing (`0.4 min`), serving nearby orders within 1.5 km and re-parking at the highest-forecast hotspot every 30 minutes.
- **Society batching + Gate-Meet**: Groups orders within ~200 m apartment-society cells so consecutive drops share a single gate entry (`0.6 min` dwell instead of 3-5 min), and supports a customer Gate-Meet option (`1.0 min` dwell) that narrows checkout ETA windows.
- **Monsoon routing**: Routes around known waterlogging hotspots during rain windows (`0.8 min` detour vs. `3.0 min` flood delay).
- **Rider safety caps and fairness**: Enforces a hard 25 km/h speed cap (`20 km/h` base speed) and mandatory 10-minute breaks after 120 minutes of continuous work on both fleets, weights dispatch toward riders with lighter shift streaks, and records plain-language explanations for every assignment.

## How the simulation works

The simulation (`backend/rushless/`) runs deterministic 15-second ticks (`DT = 0.25` min) across the 17:30-20:30 evening peak (`180` minutes, draining active orders up to `+45` minutes; unpicked orders older than `35` minutes are cancelled).

- **Identical demand for both fleets**: `generate_orders()` generates thinned Poisson arrivals across six residential demand hotspots in HSR Layout, Koramangala, BTM, Bommanahalli, Agara/Jakkasandra, and Ejipura edge using a seed-locked RNG (`demand-{scenario_id}-{seed}-{start}`). Both the baseline fleet (nearest store, immediate single-order dispatch, return to home store, fixed 10-minute ETA) and RushLess process the exact same orders, basket sizes (3-8 Zipf-sampled SKUs out of 300), and apartment gate delays.
- **Four fixed stores + roaming cart**: Four dark stores (`HSR Sector 2`, `Koramangala 5th Block`, `BTM 2nd Stage`, `Bommanahalli`) start with 50 riders total (adjusted by scenario absence rates), joined by the roaming micro-depot e-cart when RushLess levers are enabled.
- **7 scenario cards**:
  - `normal_weekday`: Regular evening peak (170 orders/hr, 50 riders, 40% gated deliveries).
  - `monsoon_evening`: Rain from 18:00 to 20:00 (demand +25%, speed 0.8x, flood delays active, 10% of riders log off).
  - `rider_shortage`: 25% of riders absent for the entire shift.
  - `stockout_store2`: Milk, bread, and eggs (SKUs 0-2) run out at Koramangala 5th Block from 18:00.
  - `match_night`: 1.7x order surge from 19:00 to 20:30.
  - `gated_peak`: 70% of orders go to gated high-rise apartment towers.
  - `combined_chaos`: Monsoon rain, 5% baseline absence plus 10% rain log-off, Koramangala stock-out, and a 1.3x surge combined.
- **Reproducible seeds**: Passing any integer `seed` reproduces identical order streams, dispatches, and KPIs; Judge Mode runs seeds `1..N` and emits summary statistics alongside a `seed_hash`.

### Documented shortcuts

The simulation models real operational tradeoffs while keeping dependencies minimal:

1. **Haversine x 1.35 road factor instead of OSRM**: `geo.travel_min()` estimates road distance using straight-line Haversine distance multiplied by `DETOUR = 1.35` rather than querying an OSRM routing server.
2. **Placeholder flood spots**: `geo.FLOOD_SPOTS` defines 5 representative waterlogging points (Silk Board junction, Agara lake edge, Koramangala 8th Block dip, BTM Udupi Garden underpass, HSR 27th Main) in place of a live BBMP or traffic-police feed.
3. **Demand-model forecast with 10% noise standing in for Chronos-2**: `Sim.forecast()` computes expected local order volume from hotspot weights and the scenario demand curve with deterministic +/-10% bucketed noise (`uniform(0.9, 1.1)`) instead of running Chronos-2 inference.

## Results (seed 7)

All runs compare baseline vs. RushLess on identical order streams with a 15-minute SLA threshold and identical 25 km/h speed caps:

| Scenario | Baseline avg (min) | RushLess avg (min) | Delta | On-time ≤15 min (baseline → RushLess) | RushLess ETA coverage |
| --- | ---: | ---: | ---: | ---: | ---: |
| `normal_weekday` | 10.5 | 10.1 | -0.5 min | 90% → 93% | 91% |
| `monsoon_evening` | 36.7 | 27.0 | -9.7 min | 18% → 23% | 82% |
| `rider_shortage` | 27.3 | 17.0 | -10.3 min | 39% → 47% | 89% |
| `stockout_store2` | 27.2 | 14.0 | -13.2 min | 22% → 61% | 89% |
| `match_night` | 27.4 | 20.8 | -6.6 min | 37% → 38% | 85% |
| `gated_peak` | 12.4 | 11.4 | -0.9 min | 78% → 84% | 90% |
| `combined_chaos` | 39.4 | 34.6 | -4.8 min | 14% → 15% | 82% |

RushLess achieves a lower cost per order than the baseline in every scenario, with zero speed or break violations. ETA windows come from online Mondrian split-conformal prediction (load-banded, with an adaptive miss-rate step), so they widen honestly under overload instead of under-promising.

## App tour

- **Landing (`/`)**: White-clay 3D miniature of Bengaluru South with scroll-driven forecast, repositioning, batching, and monsoon stages, plus an interactive ETA cone.
- **Sign in (`/login`)**: Passwordless demo login accepting any name, work email, and operator role (`Ops manager`, `Store lead`, or `Analyst`).
- **Overview (`/app`)**: Baseline vs. RushLess KPI cards with deltas, delivery-time timeline, histogram, and lever summary for the active scenario and seed.
- **Live control room (`/app/live`)**: Real-time WebSocket map comparing RushLess riders and translucent baseline ghost riders, with chaos injectors and an order/rider "Why?" explanation drawer.
- **Scenarios & judge mode (`/app/scenarios`)**: Browse all 7 scenario cards and run multi-seed Judge Mode sweeps with mean, standard deviation, and `seed_hash`.
- **Analytics (`/app/analytics`)**: Lever-by-lever ablation waterfall, delivery-time distribution overlay, rider workload fairness (Gini), and conformal ETA coverage.
- **Riders (`/app/riders`)**: Searchable rider roster displaying status, shift fatigue meters, fairness scores, and last dispatch decisions.
- **Stores (`/app/stores`)**: Dark store and micro-depot queue depth, picker counts, active stock alerts, and completed order counts.
- **Copilot (`/app/copilot`)**: Natural-language operations copilot that forks the simulation for what-if scenarios and reports JSON vs. TOON token savings.
- **Checkout demo (`/app/checkout`)**: Customer mobile checkout preview showing live conformal ETA windows and a Gate-Meet toggle that tightens the promised range.
- **Settings (`/app/settings`)**: Active demo operator details, local workspace persistence status, and sign-out control.

## Run locally

Install backend dependencies and start the FastAPI server:

```sh
pip install -r backend/requirements.txt
uvicorn app:app --port 8000 --app-dir backend
```

In a second terminal, install frontend dependencies and start Vite:

```sh
cd web
npm install
npm run dev
```

Open `http://localhost:5173` and sign in with any name and email (no password required).

Alternatively, launch both dev servers together from the repository root:

- Windows PowerShell: `.\start.ps1`
- macOS / Linux: `./start.sh`

## Run with Docker

```sh
docker compose up --build
```

Open `http://localhost:8080`. Nginx serves the built frontend on port 8080 and proxies `/api` and `/ws` traffic to the FastAPI backend on port 8000.

## API

- Full endpoint and WebSocket payload contract: [PROMPTS.md](PROMPTS.md#api-contract-backend--web)
- Interactive Swagger documentation (when the backend is running): `http://localhost:8000/docs`

## Tests

```sh
cd backend
python -m pytest -q
```

## Project structure

```text
.
├── backend/
│   ├── app.py                  # FastAPI REST and WebSocket server
│   ├── Dockerfile              # python:3.12-slim backend image
│   ├── requirements.txt        # Python package lower bounds
│   ├── rushless/
│   │   ├── copilot.py          # What-if copilot and TOON state encoder
│   │   ├── engine.py           # 15-second tick simulator and conformal ETA
│   │   ├── geo.py              # Bengaluru South stores, hotspots, flood zones
│   │   ├── metrics.py          # KPI, cost, Gini, and histogram helpers
│   │   └── scenarios.py        # 7 scenario cards and 7 operational levers
│   └── tests/
│       └── test_api.py         # FastAPI integration tests
├── web/
│   ├── Dockerfile              # node:22 build stage -> nginx:alpine
│   ├── nginx.conf              # SPA fallback + /api and /ws proxy rules
│   ├── package.json            # Vite + React 19 + TypeScript dependencies
│   └── src/
│       ├── components/         # UI primitives, 3D scenes, charts, map, shell
│       ├── lib/                # Typed API client, auth, and SimContext
│       └── pages/              # Landing, Login, and /app/* pages
├── docs/
│   └── RushLess_Final_Solution.md
├── docker-compose.yml          # Multi-container backend + web setup
├── start.ps1                   # Local dev launcher (Windows PowerShell)
├── start.sh                    # Local dev launcher (POSIX shell)
├── PROMPTS.md                  # Build specification and API contract
└── README.md
```

Built for Code Red 2026 (Startup track, PS 02 HyperSpeed Quick Commerce)

## Deploy to Vercel

The repo deploys as one Vercel project: the Vite app is served statically and the FastAPI backend runs as a Python function at `/api/*` (`api/index.py`, configured in `vercel.json`).

1. Import the GitHub repo in Vercel and keep the project root at the repository root (the settings come from `vercel.json`).
2. Deploy. No environment variables are needed.

Vercel functions cannot hold WebSockets, so the Live control room automatically falls back to `POST /api/live/chunk`, which replays the same deterministic frames in 6-minute chunks (chaos events included). Simulations are recomputed per cold start; the first request to a scenario takes about a second.
