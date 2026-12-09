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
- [ ] Claude — engine upgrades: tune normal-day gains, ETA coverage under overload, PyVRP-style 2-opt route improvement
- [ ] W11_login_shell_polish — login right panel with live 3D mini-diorama + real stats from /api/sim/compare; shell polish (sidebar groups, active scenario chip, command-k style search)
- [x] W12_diorama_refine — flat hex slabs, real building footprints, closer framing, store labels (running)
- [x] W13_live_polish — Live page: route lines for active Swiftion trips (PathLayer), rider trails (TripsLayer), store queue bars, waterfall y-axis zoomed to data range on Analytics
- [ ] W14_mobile_pass — every page at 375px and 768px: fix overflow, stack layouts, sidebar drawer
