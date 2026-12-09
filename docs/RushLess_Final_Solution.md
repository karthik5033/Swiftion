# ⛈️ RushLess — Faster Deliveries Without Faster Riders

> **Code Red '26 · Startup Track · MyStartupWave PS 02 — HyperSpeed Quick Commerce**
> *A rain-proof, rider-safe quick-commerce brain that keeps every delivery promise — and proves it in a reproducible Bengaluru simulation.*

---

## 0. TL;DR (the 30-second pitch)

In **January 2026**, India's Labour Ministry asked Blinkit, Zepto, Swiggy Instamart and others to **drop the "10-minute delivery" promise** after a nationwide rider strike over unsafe working conditions. Speed is still what customers pay for — but it can no longer come from riders racing.

**RushLess makes deliveries faster through planning, not speed.** It:

1. **Promises honestly** — every customer gets a *calibrated* ETA window ("9–12 min, 90% guaranteed") using **conformal prediction**, not a fake countdown.
2. **Thinks ahead** — a **time-series foundation model (Chronos-2)** forecasts demand per store zero-shot, and idle riders are pre-positioned before the rush.
3. **Plans like a champion** — batching and routing use **PyVRP**, the open-source solver whose algorithm won the **DIMACS 2021 VRPTW challenge** and the **EURO-meets-NeurIPS 2022** routing competition.
4. **Knows Bengaluru floods** — rain mode reroutes around known **waterlogging hotspots**.
5. **Protects riders** — hard caps on speed, shifts and breaks, a fatigue-aware fairness score, and a **"Why did I get this order?"** explanation for every automated decision — in the spirit of Karnataka's 2025 Gig Workers Act, which requires *transparency in automated monitoring and decision-making systems*.
6. **Brings the store to the customer** — **Zipf Micro-Depots**: pre-loaded e-carts with the top 15–20 SKUs roam to forecast hotspots, so picking time is zero.
7. **Models the last 100 m** — gate and lift delays in Bengaluru's apartment societies, with **society-cluster batching** and a **Gate-Meet** checkout option.
8. **Talks to operators** — an **AI Ops Copilot** (LLM agent over **MCP**) answers *"What if it pours in Koramangala at 7 pm and 8 riders log off?"* by **forking the live simulation** and returning a tested plan. Simulation state is sent to the LLM in **TOON** instead of JSON to cut tokens.

**Target result:** ≥15% lower average delivery time **and** ≥20% higher within-SLA rate vs. the baseline, at equal or lower cost per order, with **zero** speed or break violations.

---

## 1. Why this wins against 1,000+ teams

| What most teams will build | What RushLess does differently |
|---|---|
| "10-minute" countdown ETA from a regression model | **Calibrated ETA windows** (conformal prediction) with a measured coverage guarantee — and a "promise-kept rate" KPI |
| LightGBM / ARIMA demand forecast | **Chronos-2 foundation model**, zero-shot, with weather covariates (LightGBM as fallback + comparison) |
| OR-Tools greedy routing | **PyVRP (Hybrid Genetic Search)** in a rolling horizon, benchmarked against OR-Tools |
| Generic "rain = slower" | **Flood-aware routing** using Bengaluru waterlogging hotspots |
| Rider safety as a slide | Safety as **hard constraints + live fairness/fatigue meter + per-decision explanations** |
| Fixed dark stores only; delivery time ends at OSRM road time | **Mobile Zipf Micro-Depots** (pick time = 0) + **last-100 m gate/lift friction** modelled and optimised |
| Static before/after charts | **Ghost-Baseline Map** — the baseline fleet runs as translucent "ghost riders" on the *same* map, same seed, in real time |
| Chatbot bolted on | **AI Ops Copilot** that runs *counterfactual forks* of the simulation via MCP tools, fed with **TOON** (token savings measured) |
| "Trust us, it's reproducible" | **Judge Mode** — judges pick a seed + scenario card, hit Run, and see the same numbers we reported (seed hash shown on screen) |

**Story judges remember:** *"After the 10-minute ban, the question isn't 'how fast can riders go' — it's 'how smart can the system be.' RushLess is 15–20% faster with riders driving at the same speed."*

---

## 2. Research basis (what's new and why we use it)

| Trend / technology | What it is | How RushLess uses it |
|---|---|---|
| **India's "10-minute" rollback (Jan 2026)** | Govt asked q-comm platforms to drop 10-minute branding after rider strikes on 25 & 31 Dec 2025 | Core narrative: gains from planning, not speed. Speed caps are hard constraints. |
| **Karnataka Platform-Based Gig Workers Act, 2025** (Rules notified 19 Nov 2025) | Places obligations on aggregators incl. transparency in automated monitoring & decision-making | Every assignment logged with a plain-language reason; rider-facing "Why this order?" view |
| **Conformal prediction for delivery times** | Distribution-free method giving prediction intervals with coverage guarantees; recent research applies it to order-fulfilment time | Customer ETA windows with ~90% guaranteed coverage; late-risk flags for operators |
| **Time-series foundation models (Chronos-2, TimesFM 2.5)** | Pretrained forecasters that work zero-shot; Chronos-2 supports multivariate + covariates | Per-store, 15-min-bucket demand forecast with rain/match covariates, no training needed |
| **PyVRP / Hybrid Genetic Search** | State-of-the-art open-source VRP solver (MIT), supports time windows, release times, heterogeneous fleets | Batching + multi-drop routing inside each decision tick |
| **Agentic digital twins + MCP** | LLM agents operating simulation/optimisation tools via the Model Context Protocol (2025–26 research trend) | AI Ops Copilot calls `fork_sim`, `inject_event`, `compare_kpis` tools |
| **TOON (Token-Oriented Object Notation)** | Compact, LLM-friendly format (YAML-style nesting + CSV-style tables), designed for LLM input; often ~half the tokens of JSON on uniform tabular data | Rider/order/store tables sent to the Copilot as TOON; token savings measured vs JSON and shown in the UI |
| **deck.gl TripsLayer** | GPU-accelerated animated vehicle trails | Live map with animated rider trails + ghost baseline fleet |
| **Bengaluru waterlogging data** | Traffic police / BBMP lists of waterlogging and flood-prone spots (e.g. ORR, Hebbal, Bommanahalli zone) | Rain-mode edge penalties / closures in routing |

---

## 3. The official requirements → how RushLess covers each

| Brief requirement | RushLess component |
|---|---|
| 01 One clear operational innovation | **Six connected levers** (§4): JIT pick-handoff, smart store choice + stock-out recovery, PyVRP batching, predictive repositioning, **mobile Zipf micro-depots**, **last-100 m gate/society handling** |
| 02 Realistic city-zone simulator | **Bengaluru South zone**: 4 dark stores, 40 riders, ~5,000 orders/day, OSM + OSRM road times, peaks, 300 SKUs (§5) |
| 03 Fair baseline | Nearest store + first-available rider, no batching — same simulator, same seeds |
| 04 Live operations dashboard | **RushLess Control Room** with Ghost-Baseline Map, store load, rider status, SLA breaches, KPIs (§8) |
| 05 Adaptive decisions | **Monsoon Mode**, rider-shortage mode, stock-out recovery, surge mode (§4.5) |
| 06 Customer ETAs | **Conformal ETA windows** at checkout (§4.6) |
| Optional: predictive positioning | ✅ Chronos-2-driven repositioning of riders **and pre-loaded micro-depots** (§4.4, §4.8) |
| Optional: stock-out recovery | ✅ split orders / substitutes |
| Optional: rider-aware assignment | ✅ fatigue + fairness cost terms, hard break limits |
| Optional: ordering prototype | ✅ checkout with ETA window + **"Green Slot" nudges** + **"Gate-Meet" option** (§4.9) |
| Optional: real open maps | ✅ OpenStreetMap, Bengaluru |

---

## 4. The solution — six levers + two intelligence layers

### 4.1 Lever 1 — Just-in-Time Pick-Handoff ("Zero-Wait Handoff")
**Problem:** riders often wait at the store while orders are picked, or packed orders wait for riders.
**Fix:** the dispatcher schedules **rider arrival = predicted pack-complete time**. Picker queues are prioritised by *rider ETA to store*, not by order arrival.
**Metric:** average rider wait at store, order dwell time after packing.

### 4.2 Lever 2 — Smart Store Choice + Stock-out Recovery
```
score(store) = picker_queue_wait + pick_time(basket)
             + rider_to_store_eta + store_to_customer_eta
             + stockout_cost(split | substitute | cancel)
→ choose argmin(score)
```
- Not "nearest store" — the store with the **lowest total delivered time**.
- Missing items → split across 2 stores (if SLA holds) or offer a substitute (same category, similar price) at checkout.
- **Mobile micro-depots (§4.8) are candidate "stores" here too**, with `pick_time = 0` for baskets covered by their loaded SKUs.

### 4.3 Lever 3 — Rolling-Horizon Batching & Routing (PyVRP)
Every **15 simulated seconds**:
1. Collect unassigned orders + available riders.
2. Build a small VRP: riders = vehicles (capacity 2–3 orders), orders = clients with **time windows** (SLA deadline) and **release times** (pack-complete).
3. Solve with **PyVRP** under a strict time budget (e.g. 300 ms); fallback to Hungarian matching (`scipy.linear_sum_assignment`) if the budget is exceeded.
4. Cost = lateness + distance + **fatigue/fairness penalty**.
5. **Society-cluster bonus (§4.9):** orders into the same apartment complex get a negative cost so the gate/lift dwell is paid once.
6. Hard constraints: max batch size, max detour, speed cap, mandatory breaks, max shift.

Hold-to-batch window adapts: **60–90 s off-peak, shorter in surges** when the SLA is tight.

### 4.4 Lever 4 — Predictive Rider Repositioning (Chronos-2)
- Forecast orders per store per 15-min bucket for the next 30–60 min with **Chronos-2** (covariates: hour, weekday, rain intensity, match-night flag).
- If forecast demand > riders expected near that store → **nudge idle riders** there (riders only move to *dark stores* with rest areas, not idle on roads).
- The same forecast also drives **micro-depot deployment** (§4.8).
- **Benchmark:** Chronos-2 zero-shot vs LightGBM vs seasonal-naive; report MAE / pinball loss. If Chronos-2 isn't better on our data, we say so and use the winner.

### 4.5 Adaptive modes
| Trigger | Response |
|---|---|
| **Monsoon Mode** (rain intensity > threshold) | Speeds ×0.7, flood-hotspot edges penalised/closed, ETA windows widen, batching tightened, extra break buffer |
| **Rider shortage** | Larger batches allowed (within SLA), Green-Slot nudges at checkout, cross-store rider sharing |
| **Stock-out** | Split/substitute; demand re-routed to nearest store with stock |
| **Demand surge** (match night, festival) | Pre-positioning triggered early by forecast; pickers re-allocated |

### 4.6 Intelligence Layer A — Conformal ETA ("Promise Engine")
1. Base model: **LightGBM quantile regression** on simulator logs (features: distance, picker queue, idle riders nearby, rain, hour, basket size, batch state).
2. **Split-conformal calibration** on a held-out set → intervals with guaranteed ~90% coverage.
3. Customer sees: **"Arriving in 9–12 min"**; internally the point estimate is used for routing.
4. KPIs: **ETA MAE < 2 min** (brief requirement), **interval coverage ≈ 90%**, **promise-kept rate**.
5. Operators see **late-risk flags** when an order's interval crosses the SLA.

> SLA KPIs are always measured against a **fixed** SLA (e.g. 15 min) for both systems, so a wide ETA window can't be used to "game" on-time rate.

### 4.7 Intelligence Layer B — AI Ops Copilot (LLM agent + MCP + TOON)
**Not in the critical path.** Dispatch decisions are deterministic and < 2 s; the LLM is an advisor.

- **Tools exposed via an MCP server:** `get_state(zone)`, `fork_sim(minutes, seed)`, `inject_event(type, params)`, `apply_policy(params)`, `compare_kpis(run_a, run_b)`, `explain_order(id)`.
- **Example prompt:** *"Heavy rain expected in Koramangala at 7 pm and 8 riders just logged off — what should I do?"*
  → Copilot forks the sim 60 min ahead with rain + shortage → tests 3 policies (bigger batches / repositioning / Green-Slot nudges) → returns a ranked plan with predicted SLA %, cost/order and rider load. **Operator approves** before anything changes.
- **TOON in practice:** rider, order and store tables (uniform rows) are encoded as TOON before they're sent to the LLM. The UI shows a live **"tokens saved vs JSON"** counter — measured on our own data, not claimed.
- Model: any (Gemini / GPT / Claude / local Llama via Ollama). Document paid API use as the brief requires.

---

### 4.8 Lever 5 — Mobile "Zipf Micro-Depots" (Zero-Pick-Time Roaming E-Carts)

**The insight:** the catalogue follows a **Zipf popularity distribution** (§5.2), so a tiny share of SKUs (milk, bread, cold drinks, snacks) drives most orders, especially in `match_night` and `monsoon_evening`. Without this lever, RushLess only repositions *empty riders* to *fixed* dark stores (§4.4).

**The innovation:** before a surge predicted by **Chronos-2**, dispatch **1–2 electric cargo bikes/autos** pre-loaded with the **top 15–20 Zipf SKUs** to high-demand **H3 hex centroids** (e.g. large apartment clusters).

**How it plugs into the engine**
- A micro-depot is a **mobile store** in the SimPy twin: limited SKU stock, a position, a travel speed (within urban limits), and restock trips back to its parent dark store.
- In **Smart Store Choice** (§4.2) it competes like any store, with **`pick_time = 0`** for baskets fully covered by its loaded SKUs (already packed in crates) and a very short rider-to-customer leg. Baskets it can't fully serve fall back to a dark store or a split order.
- **Deployment rule:** send a depot when `forecast_orders(hex, next 30 min) × share_of_top_SKUs_in_basket` exceeds a threshold *and* the expected time saved beats the cost of the trip. Recall it to restock when its stock falls below a threshold.
- **Cost accounting:** depot vehicle cost, operator pay and restock trips are added to cost per order, so the "no cost increase" rule still holds.

**Why it wins:** it removes about **2.5 min of picking** (public reporting on Blinkit pick-and-pack time) and most of the first-mile ride, **without increasing rider speed**.

**What to measure:** share of orders served by a depot, delivery time of depot orders vs dark-store orders, depot utilisation, stock-out rate on loaded SKUs, cost per depot-served order, and an **ablation** (RushLess with vs without depots).

**Safety and compliance notes:** depots obey the same speed and shift caps as riders, park only where permitted, and carry only items that suit an unrefrigerated cart (or a cooled box for cold drinks). Real-world legality (street-vending and food-safety rules) is out of scope and stated as an assumption.

### 4.9 Lever 6 — "Last-100m" Vertical & Gate-Friction Modelling + Society Drop-Offs

**The insight:** in Bengaluru zones like HSR, Koramangala and BTM, OSRM road time **stops at the apartment gate**. Security check-ins, lift waits and tower walks can add roughly **3–5 minutes** per order, and two riders often enter the same gated society minutes apart. The 3–5 min figure is a **working assumption** we state and sensitivity-test, not a measured fact.

**The innovation:** add a **vertical/gate dwell-time layer** per H3 hex in the SimPy twin, then two levers on top.

1. **Gate/vertical dwell layer.** Each hex gets a dwell-time distribution: `dwell = gate_check + lift_wait + walk(floor, tower)`, with parameters by hex type (gated high-rise, independent houses, commercial). Delivery time = road time + dwell. This also makes the **ETA model and the baseline** more realistic, and both systems pay the same friction.
2. **Society-Cluster Batching.** Give **PyVRP** a strong bonus for putting orders into the **same apartment complex** into one batch, so the gate/lift penalty is paid **once instead of twice**. Implemented as a negative cost on same-society consecutive stops and by merging same-society orders into one multi-drop stop.
3. **"Gate-Meet" Nudge (extends Green Slot).** During surges or monsoon, checkout offers **"Meet at the main gate: ₹10 off and a ~4-minute tighter ETA."** The customer sees their **conformal ETA window shrink in real time** when they opt in. In the simulator, an accepting customer has dwell ≈ gate-only (no lift or tower time).

**Assumptions to state in the README**
- Dwell parameters are synthetic and **swept in a sensitivity analysis** (e.g. 1–3, 3–5 and 5–7 min) so conclusions don't hinge on one number.
- **Gate-Meet acceptance rate** is a parameter (e.g. 10%, 25%, 40%), not a measured value. Report results at each level.
- The ₹10 discount is included in cost per order.

**What to measure:** average dwell per order, share of orders batched within the same society, orders per rider-hour, delivery time with and without gate-friction modelling, and **separate ablations** for society batching and Gate-Meet.

---

## 5. Simulator ("Bengaluru South Digital Twin")

### 5.1 Zone
- **HSR Layout · Koramangala · BTM Layout · Bommanahalli edge** (~6 × 6 km).
- Road network from **OpenStreetMap** (`osmnx`), travel times from local **OSRM** (Docker).
- Zone split into **H3 hexagons** (res 9, ~170 m); precomputed hex-to-hex travel-time matrix → microsecond lookups.
- **Flood layer:** a small set of known waterlogging spots in/near the zone (from published traffic-police/BBMP lists) as edges that get penalised or closed in Monsoon Mode. Assumptions documented.

### 5.2 Entities & calibration
| Entity | Model | Calibration anchor |
|---|---|---|
| Dark stores (4) | SKU stock, 3–5 pickers, restock 2×/day, rest area for riders | Public reporting: picking & packing in ~2.5 min |
| Riders (40) | Shifts, statuses (idle/to-store/at-store/delivering/break/repositioning), fatigue score | Avg urban speed ≤ 20–25 km/h; deliveries mostly < 2 km |
| Catalogue | 300 SKUs, Zipf popularity, 3–8 items/basket | Brief: 200–500 SKUs is sufficient |
| Orders | Per-hex non-homogeneous Poisson; peaks 8–10 am, 7–11 pm | ~4,000–6,000 orders/day |
| **Micro-depots (1–2)** | Mobile store: top 15–20 SKUs loaded, crate stock, speed cap, restock trips, vehicle + operator cost | Zipf head of the catalogue; deployment driven by the forecast |
| **Apartment societies** | Each hex has a society type with gate/lift/tower dwell distributions; same-society orders share one gate entry | Dwell ~3–5 min for gated high-rises (stated assumption, sensitivity-swept) |
| Cost model | Rider pay per order + per km + idle-hour cost; picker cost; micro-depot vehicle/operator/restock cost; Gate-Meet discount | Cost/order must not increase |

### 5.3 Scenario cards (YAML, fixed seeds)
1. `normal_weekday`
2. `monsoon_evening` — rain 6–8 pm: demand ×1.5, speed ×0.7, 20% riders log off, flood edges active
3. `rider_shortage` — 25% riders absent
4. `stockout_store2` — milk/bread out at Store 2
5. `match_night` — snacks/drinks ×2 from 9–11 pm
6. `gated_peak` — evening peak with a high share of gated high-rise orders (stress-tests last-100 m friction and Gate-Meet)
7. `combined_chaos` — monsoon + shortage + stock-out + match surge (the demo finale)

Each scenario × **10 seeds** → mean ± std reported.

### 5.4 Engine
- **SimPy** discrete-event simulation, runs faster than real time.
- Decision engine on a **15 s tick**; target **< 2 s per decision at 500+ active orders** (logged and shown on the dashboard).

---

## 6. KPIs & targets

| KPI | Target / role |
|---|---|
| Average & P90 delivery time | **≥15% lower** than baseline |
| On-time rate (fixed 15-min SLA) | **≥20% higher** than baseline |
| Cost per order (₹) | **≤ baseline** |
| Orders per rider-hour, rider utilisation | Higher |
| ETA MAE | **< 2 min** |
| ETA interval coverage / promise-kept rate | ≈ 90% |
| Decision latency @ 500+ active orders | **< 2 s** |
| Cancellations, stock-out losses | Lower |
| Rider safety: max speed violations, missed breaks | **0** |
| Rider fairness: workload Gini, max consecutive hours | Lower / within limits |
| Micro-depots: share of orders served, avg delivery time vs dark-store orders, utilisation | Shows the lever's contribution |
| Last-100 m: avg dwell per order, % orders society-batched, Gate-Meet uptake | Shows friction savings |
| Copilot: tokens TOON vs JSON | Measured % saved |
| Forecast: Chronos-2 vs LightGBM vs naive | MAE / pinball loss table |

**"Why the improvement happens" waterfall chart:** start from baseline average delivery time → subtract the gain from each lever (JIT handoff, smart store, batching, repositioning, micro-depots, society batching + Gate-Meet) → RushLess result. Built by ablation runs (each lever switched on one at a time, same seeds).

---

## 7. Safety, fairness & responsible design

- **Speed is never a lever.** Rider speeds are capped at realistic urban limits; gains come only from planning (brief requirement).
- **Hard constraints:** max shift length, mandatory 15-min break every 3 h, max batch size, max detour.
- **Fatigue-aware assignment:** cost penalty rises with consecutive active time; the rider with the lowest load is preferred when costs tie.
- **Rest at stores:** repositioned riders wait at dark stores, not on the roadside.
- **Explainability:** every assignment carries a reason ("You got this order because you are 400 m from Store 2, it'll be packed when you arrive, and it pairs with an order on your way").
- **Data:** 100% synthetic customers and locations; no private q-comm data.
- **Honest limits:** simulation ≠ real-world proof; all assumptions listed in the README.

---

## 8. RushLess Control Room (the demo UI)

1. **Ghost-Baseline Map** — RushLess riders as bright animated trails (deck.gl TripsLayer); the baseline fleet on the same seed as translucent "ghosts". Judges see the gap with their own eyes.
2. **Live KPI strip** — avg delivery time, on-time %, cost/order, breaches, decision latency (ms), tokens saved.
3. **Store panels** — picker queue, stock alerts, riders waiting.
4. **Rider panel** — status, fatigue meter, fairness score, breaks.
5. **Micro-depots & societies** — roaming e-carts as distinct markers moving to hex hotspots; apartment clusters with a live dwell-time badge.
6. **Chaos buttons** — 🌧️ Monsoon · 🚫 −10 riders · 📦 Stock-out · 🏏 Match night. Both fleets react live.
7. **Customer checkout** — basket → ETA window → Green-Slot nudge and **Gate-Meet** toggle (the ETA window visibly shrinks).
8. **"Why?" drawer** — click any order or rider for the decision explanation.
9. **AI Ops Copilot chat** — natural-language what-ifs → forked-sim results → approve/reject.
10. **Judge Mode** — pick scenario card + seed → run → results match the report (seed hash displayed).

---

## 9. Architecture

```
                 ┌──────────────────────────────────────────┐
                 │  Scenario cards (YAML) + seeds           │
                 └───────────────────┬──────────────────────┘
                                     ▼
┌───────────────┐    ┌──────────────────────────────────────┐
│ OSM + OSRM    │───▶│  SimPy Digital Twin (Bengaluru South)│◀──── fork_sim()
│ H3 matrix     │    │  stores · pickers · riders · orders  │
│ Flood layer   │    └───────────────┬──────────────────────┘
└───────────────┘                    │ events / 15 s tick
                                     ▼
          ┌───────────────────────────────────────────────────┐
          │                RushLess Decision Engine             │
          │  JIT handoff · Smart store · PyVRP batching ·     │
          │  Repositioning · Micro-depots · Society batching  │
          └───────┬───────────────────────┬───────────────────┘
                  │                       │
      ┌───────────▼──────────┐   ┌────────▼─────────────────┐
      │ ML services          │   │ Metrics & decision log   │
      │ Chronos-2 forecast   │   │ (DuckDB / Parquet)       │
      │ LightGBM + conformal │   │ KPIs · explanations      │
      └───────────┬──────────┘   └────────┬─────────────────┘
                  └──────────┬────────────┘
                             ▼
          ┌──────────────────────────────────────┐      ┌──────────────────┐
          │ FastAPI + WebSocket stream           │◀────▶│ MCP server       │
          └──────────────────┬───────────────────┘      │ (sim tools)      │
                             ▼                          └────────┬─────────┘
          ┌──────────────────────────────────────┐               │ TOON
          │ React Control Room (deck.gl, charts, │◀──────────────┤
          │ checkout, Judge Mode, Copilot chat)  │      ┌────────▼─────────┐
          └──────────────────────────────────────┘      │ LLM (any)        │
                                                        └──────────────────┘
```

---

## 10. Tech stack (open-source first)

| Layer | Tools |
|---|---|
| Simulation | Python, **SimPy**, NumPy, Polars |
| Maps & routing | **OpenStreetMap**, osmnx, **OSRM** (Docker), **H3** |
| Optimisation | **PyVRP** (primary), **OR-Tools** (comparison), SciPy (fallback matching) |
| Forecasting | **Chronos-2** (zero-shot), LightGBM (fallback/benchmark) |
| ETA | LightGBM quantile + **split-conformal** calibration (MAPIE or hand-rolled) |
| Agent | **MCP** server (Python SDK), **TOON** encoder, any LLM (cloud or local via Ollama) |
| Storage / analytics | DuckDB + Parquet |
| Backend | FastAPI + WebSockets |
| Frontend | React, **deck.gl** (TripsLayer, H3HexagonLayer), MapLibre, Recharts |
| Ops | Docker Compose (one command), `make eval` → KPI tables + charts, fixed seeds |

Runs on a standard laptop; GPU optional (Chronos-2 small/bolt runs on CPU for this scale — verify early).

---

## 11. Team split (4 people)

| Role | Owns |
|---|---|
| **Sim & data** | SimPy twin, OSM/OSRM/H3, scenario cards, cost model, flood layer |
| **Optimisation** | Smart store, JIT handoff, PyVRP batching, repositioning, safety constraints |
| **ML & agent** | Chronos-2 + LightGBM forecasts, conformal ETA, MCP tools, TOON, Copilot |
| **Full-stack & DevOps** | FastAPI/WebSocket, React Control Room, deck.gl, Docker, Judge Mode, deployment |

---

## 12. Build plan

| When | Milestone | Exit check |
|---|---|---|
| **By 30 Nov** | Round 1 PPT submitted | — |
| Dec wk 1 | OSRM + H3 matrix + SimPy twin (incl. gate/lift dwell layer) + baseline | Baseline numbers look realistic (avg ~12–16 min incl. dwell) |
| Dec wk 2 | Smart store + JIT handoff + PyVRP batching + society-cluster bonus | **First measurement vs ≥15% / ≥20% bar** |
| Dec wk 3 | Chronos-2 repositioning + micro-depots, Gate-Meet, conformal ETA, Monsoon Mode, ablations | ETA MAE < 2 min, coverage ≈ 90%, < 2 s decisions |
| Dec wk 4 | Control Room, Ghost Map, Copilot (MCP + TOON), Judge Mode, rehearsal | Full demo end-to-end twice without errors |
| 28–29 Dec | 24-hour finale build/polish + live demo | — |

> Confirm with organisers whether code may be written before the finale; if not, prepare data, OSRM, design and scripts in advance.

**Scope-cut order if time runs short:** Copilot → Micro-depots → Green-Slot / Gate-Meet UI → Chronos-2 (keep LightGBM) → flood layer. (Keep the gate/lift dwell layer and society batching: they are cheap and make the baseline more realistic.) **Never cut:** baseline, simulator, batching, ETA, dashboard, safety constraints.

---

## 13. Round 1 PPT outline (10 slides)

1. **Title** — RushLess: Faster deliveries without faster riders
2. **The moment** — Jan 2026: "10-minute" branding dropped after rider strikes; speed must now come from planning
3. **Why today's dispatch fails** — nearest store, first-free rider, no batching, idle riders misplaced, fake countdowns
4. **RushLess in one picture** — 6 levers + Promise Engine + Ops Copilot on one order-flow diagram
5. **What's new** — conformal ETA windows, Chronos-2 forecasting, PyVRP (competition-winning solver), flood-aware routing, **Zipf micro-depots**, **last-100 m gate friction + Gate-Meet**, MCP + TOON copilot
6. **The Bengaluru digital twin** — zone map, 4 stores, 40 riders, 1–2 micro-depots, ~5,000 orders, 7 scenario cards
7. **Proof plan** — KPI targets, 10 seeds per scenario, ablation waterfall, Judge Mode
8. **Rider safety by design** — hard caps, fatigue/fairness, explanations (Karnataka Gig Workers Act spirit)
9. **Demo preview** — Ghost-Baseline Map + Copilot mock screenshot
10. **Impact, pilot plan & team** — shadow mode → assisted → full; roles; timeline

---

## 14. Pilot plan (operational value)

1. **Shadow mode** (2 weeks, 1 zone): RushLess recommends, humans decide; compare with actual outcomes.
2. **Assisted mode** (4 weeks): smart store + batching automated; repositioning as suggestions; Copilot for shift leads; pilot Gate-Meet in a few societies and one micro-depot on match nights.
3. **Full mode** (zone → city): A/B by store; track on-time %, cost/order, rider fatigue & earnings per hour.

---

## 15. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Gains below the bar | Measure in Dec week 2; tune batching window, JIT timing, repositioning thresholds |
| PyVRP too slow per tick | Hard time budget + Hungarian fallback; keep VRP small (only unassigned orders) |
| Chronos-2 not better than LightGBM | Report honestly; use the better model (benchmark itself is a credibility point) |
| LLM latency/cost | Copilot is advisory only; local model option; TOON reduces tokens |
| OSRM setup issues | Fallback: haversine × 1.4 at 20 km/h |
| Dashboard lag at 500+ orders | Stream diffs, 2–5 fps, aggregate server-side |
| Venue Wi-Fi | Everything runs locally in Docker; labelled recorded backup demo |
| Micro-depots look unrealistic (legality, stock, cost) | Model full cost; deploy only on forecast; ablation shows value; state legality as an assumption; drop first if time is short |
| Dwell and Gate-Meet numbers are assumed | Sensitivity sweeps (dwell 1–3 / 3–5 / 5–7 min, acceptance 10/25/40%); both systems pay the same friction |
| "Simulation isn't reality" | State all assumptions; calibrate to public figures; pilot plan |

---

## 16. References

- Labour Ministry asks q-comm platforms to drop 10-minute delivery (Jan 2026) — Entrepreneur India, Gulf News, Al Jazeera, Outlook Business
- Karnataka Platform Based Gig Workers (Social Security and Welfare) Act, 2025 — India Code / PRS India; Rules notified 19 Nov 2025 (Khaitan & Co)
- Blinkit pick-pack ~2.5 min, ~8 min ride under 2 km — via AOL/BBC report
- Ye, Hijazi, Van Hentenryck — *Conformal Predictive Distributions for Order Fulfillment Time Forecasting* (arXiv 2505.17340)
- *Chronos-2: From Univariate to Universal Forecasting* (arXiv 2510.15821); Darts unified foundation-model forecasting (arXiv 2606.27438)
- Wouda, Lan, Kool — *PyVRP: a high-performance VRP solver package* (INFORMS JoC; arXiv 2403.13795)
- Xu et al. — *Agentic Digital Twins and Model Context Protocol for urban logistics* (arXiv 2506.13068)
- TOON — Token-Oriented Object Notation (github.com/toon-format/toon)
- deck.gl TripsLayer documentation (deck.gl)
- Bengaluru waterlogging / flood-prone spots — Deccan Herald, Citizen Matters (BBMP list), Public TV
- MyStartupWave PS 02 brief — codered26.xyz
