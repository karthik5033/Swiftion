# RushLess results (seeds 1-10, generated 2026-12-12 17:35)

Baseline = nearest store + first available rider + fixed 10-minute promise. Both fleets get identical orders, the same 54 riders, the same 25 km/h cap and mandatory breaks. On-time = delivered within 15 min (cancelled orders count as late). Seed hash `141638c6af95`: rerun `python -m rushless.evaluate` and you get the same numbers.

| Scenario | Avg min (base -> RushLess) | Faster | On-time % (base -> RushLess) | Cost Rs/order | ETA MAE | ETA coverage | Brief |
|---|---|---|---|---|---|---|---|
| Normal weekday | 11.02 -> **10.34** | 6.2% | 86.34 -> **92.51** (+7.1%) | 63.89 -> 62.15 | 0.52 min | 91.14% | no |
| Monsoon evening | 31.93 -> **19.68** | 38.4% | 26.29 -> **36.78** (+39.9%) | 68.42 -> 65.26 | 3.62 min | 91.56% | yes |
| Rider shortage | 22.66 -> **15.02** | 33.7% | 39.59 -> **57.44** (+45.1%) | 68.22 -> 66.28 | 1.98 min | 91.7% | yes |
| Stock-out at Koramangala | 25.84 -> **11.12** | 57.0% | 25.44 -> **85.48** (+236.0%) | 70.1 -> 65.1 | 0.57 min | 91.49% | yes |
| Match night | 21.15 -> **14.84** | 29.8% | 43.4 -> **57.34** (+32.1%) | 66.76 -> 65.08 | 1.97 min | 91.8% | yes |
| Gated high-rise peak | 13.49 -> **11.52** | 14.6% | 68.99 -> **86.84** (+25.9%) | 67.32 -> 64.42 | 0.67 min | 91.06% | yes |
| Combined chaos | 38.4 -> **24.46** | 36.3% | 16.78 -> **24.14** (+43.9%) | 69.18 -> 64.3 | 4.8 min | 90.88% | yes |

**6 of 7 scenarios meet the brief** (>=15% faster or >=20% more on-time, cost not higher). Mean: 30.9% faster, +19.1 on-time points. Cost per order never higher: True. ETA MAE averaged over scenarios: 2.02 min, coverage 91.4%. Slowest dispatch tick in any run: 150.29 ms.

## Full operating day (08:00-24:00, seeds 1-3)

2961 orders/day. Avg 21.54 -> **14.25 min** (33.8% faster), on-time 53.17% -> **69.47%**, cost Rs 70.9 -> 63.63, ETA MAE 1.65 min.

## Stress test (500+ open orders)

A burst of 709 orders pushed open orders to 750. While 500+ were open, a full dispatch tick (PyVRP batching + Hungarian matching for every store) took 19.1 ms on average and 109.9 ms at worst; a checkout decision (store choice + ETA window) took 1.36 ms (max 6.41 ms). Limit: 2,000 ms.

## Lever ablation (avg minutes, seeds 1-5, levers added in order)

| Scenario | baseline | smart_store | jit | batching | reposition | micro_depot | society | monsoon |
|---|---|---|---|---|---|---|---|---|
| Normal weekday | 10.86 | 10.63 | 10.63 | 10.68 | 10.5 | 10.47 | 10.34 | 10.34 |
| Monsoon evening | 32.55 | 29.03 | 29.51 | 21.44 | 20.96 | 20.98 | 20.07 | 19.73 |
| Rider shortage | 22.77 | 21.27 | 22.17 | 16.02 | 15.5 | 15.27 | 15.05 | 15.05 |
| Stock-out at Koramangala | 26.25 | 12.34 | 11.71 | 11.54 | 11.26 | 11.26 | 11.2 | 11.2 |
| Match night | 21.45 | 20.22 | 20.45 | 16.11 | 15.6 | 15.44 | 14.95 | 14.95 |
| Gated high-rise peak | 13.74 | 11.87 | 12.9 | 11.86 | 11.56 | 11.56 | 11.44 | 11.44 |
| Combined chaos | 38.15 | 32.27 | 32.57 | 25.82 | 25.84 | 25.5 | 24.41 | 24.38 |
