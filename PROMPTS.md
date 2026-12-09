# Swiftion — build spec for agents

Read this whole file before any task. Product spec (background, levers, KPIs): `docs/RushLess_Final_Solution.md` (the product is now called **Swiftion**; never write "RushLess" or "Nimbus" in code or UI).

## What Swiftion is
A quick-commerce operations brain for Bengaluru South (HSR Layout, Koramangala, BTM). It makes deliveries faster through planning, not faster riders: honest ETA windows, demand-aware rider repositioning, smart store choice, just-in-time pick handoff, order batching, society (apartment gate) batching, monsoon rerouting, rider safety caps. The app runs a deterministic simulation of a baseline operator vs Swiftion on the same seed and shows the gap.

## Repo layout
```
backend/            FastAPI app (Python 3.14, deps: fastapi, uvicorn[standard], pydantic only)
  swiftion/         simulation package (written by Claude — do not rewrite engine logic)
    geo.py demand.py engine.py policies.py metrics.py scenarios.py copilot.py
  app.py            FastAPI routes (see API contract)
web/                Vite 6 + React 19 + TypeScript + Tailwind CSS v3 (installed: react-router-dom 7, @react-three/fiber 9, @react-three/drei 10, react-map-gl 8 — import from "react-map-gl/maplibre", deck.gl 9)
  src/pages/        Landing.tsx, Login.tsx, app/* (dashboard pages)
  src/components/   ui/ (design-system primitives), three/ (3D scenes), charts/, map/
  src/lib/api.ts    typed API client (all fetch calls live here)
  src/lib/auth.ts   fake auth (localStorage)
```
Run: backend `cd backend && uvicorn app:app --reload --port 8000`; web `cd web && npm run dev` (port 5173, Vite proxy `/api` and `/ws` → localhost:8000).

## Design system (white theme, Figma-grade, calm)
- **Colors** (Tailwind theme tokens, defined in `web/tailwind.config.ts`):
  - `paper #FFFFFF` page background · `mist #F5F6F4` subtle surfaces · `line #E3E5E1` borders/hairlines
  - `ink #1A1D21` primary text and primary buttons · `slate #5B626B` secondary text · `faint #8D939A` tertiary
  - `teal #0F6E68` the ONE accent (Swiftion fleet, links, focus ring, positive deltas) · `teal-soft #E3F1EF`
  - `amber #B7791F` warnings · `rose #B4402F` breaches/errors · `ghost #A7ADB3` baseline fleet
  - No gradients as decoration, no neon, no purple. Shadows: one soft elevation `0 1px 2px rgba(26,29,33,.06), 0 8px 24px rgba(26,29,33,.06)`.
- **Type**: `Instrument Sans` (npm `@fontsource-variable/instrument-sans`) for everything. Display: 600 weight, letter-spacing -0.03em, sizes 64/48/36. Body 16/1.6, small 14. Numbers use `font-variant-numeric: tabular-nums`. Sentence case everywhere. No ALL-CAPS eyebrow labels, no "→" glued onto button text, no middle-dot meta strings.
- **Shape**: radius 6px for inputs/buttons, 12px for panels, 20px for hero media frames. Borders over shadows inside the app.
- **Layout**: left-aligned content, max width 1200px, 24px gutters, generous vertical rhythm (section padding 128px desktop / 72px mobile). Responsive to 375px.
- **Motion**: one orchestrated hero entrance, scroll-linked 3D storytelling, and motion that responds to user action. No fade-up on every section. Respect `prefers-reduced-motion` (3D scenes render a still frame).
- **Accessibility**: visible focus ring (2px teal), contrast AA, all icon buttons have aria-labels.
- **Icons**: `lucide-react`. Animation libs allowed: `framer-motion`, `gsap` (+ScrollTrigger), `@react-three/fiber`, `@react-three/drei`, `three`. Charts: `recharts`. Map: `maplibre-gl` + `react-map-gl` + `deck.gl` (light basemap `https://basemaps.cartocdn.com/gl/positron-gl-style/style.json`).

## 3D plan (landing page) — the signature element
A **white clay miniature of Bengaluru South**, rendered like a Figma/Spline product shot: matte white materials (`meshStandardMaterial`, color #F7F7F5, roughness .85), soft studio light (drei `Environment preset="city"` low intensity + one warm key light with soft shadows, `ContactShadows` under the model), orthographic-feel camera (perspective fov 30), gentle mouse parallax.
1. **Hero scene `CityScene`**: a hexagonal ground tile (H3-style hex grid, ~400 hexes) with procedurally extruded low-poly blocks (buildings, apartment towers with tiny gates), 3 dark stores as slightly larger blocks with a teal roof inset, a lake (Agara-like) as a soft grey-blue flat shape. Teal delivery routes animate as glowing tube paths (`CatmullRomCurve3` + dashed line offset animation), ~12 small rider pucks travel along routes, a few translucent grey "ghost" pucks lag behind on longer routes (baseline). Subtle idle float of the whole diorama.
2. **Scroll story (pinned section, GSAP ScrollTrigger scrub, same canvas)** — camera moves through 4 states, each with a short text panel on the left:
   a. *Forecast*: hex columns rise as a demand heatmap (teal intensity), Chronos-style.
   b. *Reposition*: idle riders glide to the tallest columns before the rush.
   c. *Batch & route*: routes merge into efficient loops; ghost routes shown longer.
   d. *Monsoon*: rain particles fall, 3 flood hexes sink and turn amber, routes bend around them.
3. **ETA cone object** (small R3F scene in the "Honest promises" section): a translucent cone/interval band that narrows when "Gate-Meet" toggle is switched on (interactive).
4. **Product frame**: a real `<LiveMiniDashboard>` React component (mock data, not an image) inside a browser frame that tilts from `rotateX(18deg)` to flat on scroll (CSS 3D transform + framer-motion `useScroll`).
Performance: `dpr={[1, 2]}`, instanced meshes for buildings and pucks, `frameloop="demand"` when off-screen, lazy-load three via `React.lazy`.

## API contract (backend ⇄ web)
All JSON. Fleet = `"baseline" | "swiftion"`.
- `POST /api/auth/login` `{name, email, role}` → `{token, user:{name,email,role}}` (fake: no password, token = base64 of email)
- `GET  /api/meta` → `{stores:[{id,name,lat,lon}], zone:{bbox}, flood_spots:[{name,lat,lon,radius_m}], levers:[{id,name,description}]}`
- `GET  /api/scenarios` → `[{id,name,description,tags}]`
- `POST /api/sim/run` `{scenario, seed, fleet, levers?: string[]}` → `{kpi, timeline:[{minute, avg_min, on_time_pct, active_orders}], hist:[{bucket_min,count}]}`
- `POST /api/sim/compare` `{scenario, seed}` → `{baseline:{kpi,timeline,hist}, swiftion:{kpi,timeline,hist}, delta:{avg_pct, p90_pct, on_time_pts, cost_pct}}`
- `POST /api/sim/ablation` `{scenario, seed}` → `{steps:[{lever, avg_min}]}` (waterfall: baseline → +each lever → swiftion)
- `POST /api/sim/judge` `{scenario, seeds:int}` → `{rows:[{seed, baseline_avg, swiftion_avg, baseline_on_time, swiftion_on_time}], mean, std, seed_hash}`
- `POST /api/eta/quote` `{lat, lon, items, gate_meet:bool, scenario}` → `{store, eta_lo, eta_hi, coverage, explanation}`
- `GET  /api/riders?scenario&seed` → `[{id, status, fatigue, orders_done, km, hours, fairness, last_decision}]`
- `GET  /api/stores?scenario&seed` → `[{id,name,queue,pickers,stock_alerts,riders_waiting,orders_today}]`
- `GET  /api/decisions/{order_id}?scenario&seed` → `{order_id, store, rider, reasons:[str]}` ("Why?" drawer)
- `POST /api/copilot` `{message, scenario}` → `{reply, plan?:{changes:[str]}, result?:{baseline_kpi, plan_kpi}, tokens:{json, toon, saved_pct}}`
- `WS   /ws/live?scenario=&seed=&speed=` streams per tick: `{"t", "fleet", "riders":[{id,lat,lon,status,fatigue}], "orders":[{id,lat,lon,status,store,eta_lo,eta_hi}], "stores":[{id,lat,lon,queue,riders_waiting,stock_alerts}], "kpi":{avg_min,p90_min,on_time_pct,cost_per_order,breaches,decision_ms,tokens_saved_pct}}`; client may send `{"chaos":"monsoon"|"riders_off"|"stockout"|"match"}`.
- KPI object: `{avg_min, p90_min, on_time_pct, cost_per_order, breaches, orders, delivered, cancelled, utilisation, gini, eta_mae, coverage, decision_ms}`.

## App pages (after fake login)
Sidebar shell (`/app`): Overview · Live control room · Scenarios & judge mode · Analytics · Riders · Stores · Copilot · Checkout demo · Settings. Top bar: scenario picker + seed (global state via React context `SimContext`), user avatar menu with "Sign out".
- **Overview** `/app`: compare KPIs (baseline vs Swiftion cards with deltas), timeline line chart, "Run again" button.
- **Live** `/app/live`: full map, deck.gl riders (teal) + ghost baseline (grey, translucent), stores, orders, flood spots; chaos buttons; KPI strip; click rider/order → "Why?" drawer.
- **Scenarios** `/app/scenarios`: scenario cards, seed count, run judge mode → table + mean ± std + seed hash.
- **Analytics** `/app/analytics`: ablation waterfall, delivery-time histogram overlay, fairness (Gini), ETA coverage.
- **Riders** `/app/riders`, **Stores** `/app/stores`: tables with status chips, fatigue bars, detail drawer.
- **Copilot** `/app/copilot`: chat with suggested prompts, shows plan + before/after KPIs + TOON token saving.
- **Checkout demo** `/app/checkout`: phone-frame customer checkout: basket, address pin, ETA window, Gate-Meet toggle shrinks the window.
- Login `/login`: name, work email, role select (Ops manager / Store lead / Analyst). No password. "Continue" → `/app`. Route guard redirects to `/login` when signed out.

## Rules for every agent task
- Use the tokens and components above; reuse `src/components/ui/*` (Button, Card, Badge, Input, Select, Drawer, Tabs, Stat, Skeleton, EmptyState).
- All server calls via `src/lib/api.ts`. Show skeletons while loading and an error state with a retry button.
- TypeScript strict, no `any` where a type is easy. No new dependencies beyond those listed here.
- Keep files under ~300 lines; split components.
- Do not run long-running commands. Do not touch `backend/swiftion/` engine files unless the task says so.
- When done reply with one line per file changed, nothing else.
