# Night-shift queue
Each item = one agy prompt file in this folder (run with `powershell -File prompts/run.ps1 <name>`), then Claude reviews, builds, tests in the browser, fixes, commits and pushes to `origin main`.
Mark `[x]` when merged and verified.

- [x] W1_shell — design system, app shell, routing, fake login
- [x] W2_landing — 3D landing page
- [x] W3_backend — FastAPI routes, copilot, tests
- [x] W4_overview_scenarios — Overview + Scenarios/Judge pages wired to API
- [x] W5_live — Live control room map (deck.gl, ghost fleet, chaos, Why drawer)
- [x] W6_analytics_riders_stores — Analytics, Riders, Stores pages
- [x] W7_copilot_checkout — Copilot chat + Checkout demo (phone frame, ETA cone)
- [x] W8_polish_landing — landing QA fixes from screenshots, mobile, perf
- [x] W9_readme_docker — README with screenshots, run scripts, docker-compose
- [x] W10_states — loading/empty/error states, 404 page, toasts, keyboard focus pass
- [x] Claude — engine upgrades: tune normal-day gains, ETA coverage under overload, PyVRP-style 2-opt route improvement
- [x] W11_login_shell_polish — login right panel with live 3D mini-diorama + real stats from /api/sim/compare; shell polish (sidebar groups, active scenario chip, command-k style search)
- [x] W12_diorama_refine — flat hex slabs, real building footprints, closer framing, store labels (running)
- [x] W13_live_polish — Live page: route lines for active Swiftion trips (PathLayer), rider trails (TripsLayer), store queue bars, waterfall y-axis zoomed to data range on Analytics
- [x] W14_mobile_pass — every page at 375px and 768px: fix overflow, stack layouts, sidebar drawer
- [x] W15_perf — code-split heavy chunks (manualChunks for three/drei, deck.gl, recharts), lazy-load app pages, check Lighthouse-style basics (preload font, meta description, OG tags, favicon from the Logo mark)
- [x] W16_landing_live_results — landing Results section reads real numbers from /api/sim/compare for 3 scenarios (falls back to static), plus an interactive scenario switcher mini-chart
- [x] Claude — ETA coverage under overload (add queue/backlog features to estimate), 2-opt on batched routes
- [x] W17_stores_settings — Stores page shows peak/avg queue and peak riders waiting from the new /api/stores fields (cart shows 'Mobile depot' instead of 99 pickers); Settings 'Workspace preferences' placeholder becomes real preferences (default scenario, seed, live playback speed, reset demo)
- [x] W18_shell_titles — remove the duplicated page title in the AppShell top bar (each page already has its own H1); Riders 'Last decision' column shows full text on hover and wraps to 2 lines
- [x] W19_landing_truth — landing mockups show invented numbers (10.8 min/-31%, 17.2->11.8 min, Rs 34 cost, 48% TOON, '70 runs'); replace with real simulator outputs
- [x] W20_scenarios_live — Scenario cards show a live baseline->Swiftion avg-time preview; Live page reads the default playback speed from Settings and gets 32px+ touch targets on mobile
- [x] Claude — copilot understands strikes/short-staffing/festival rush; plan times shown as clock times; README results table regenerated from the engine
- [x] W21_landing_real_trend — landing mini dashboard trend chart uses the real stock-out timeline from /api/sim/compare (static fallback)
- [x] Claude — copilot what-ifs replay the base scenario's demand (fair before/after); traffic intent with a road-speed window; default view prewarmed at startup; Overview renders KPIs before the slower ablation
- [x] Claude — timed rider log-offs ('8 riders log off at 7 pm', 'strike at 7pm') instead of whole-shift absence; lifespan startup replaces deprecated on_event
- [x] W22_levers_card + Claude — Vercel deploy (vercel.json, api/index.py, HTTP live fallback /api/live/chunk), scroll story fits the viewport under the nav
- [x] Claude — engine ~45% faster (box prefilter before haversine in flood checks, bit-identical results); judge seeds capped at 20 for serverless limits
