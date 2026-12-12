# RushLess results (seeds 1-10, generated 2026-12-12 15:24)

Baseline = nearest store + first available rider + fixed 10-minute promise. Both fleets get identical orders, the same 54 riders, the same 25 km/h cap and mandatory breaks. On-time = delivered within 15 min (cancelled orders count as late). Seed hash `f82c12577c31`: rerun `python -m rushless.evaluate` and you get the same numbers.

| Scenario | Avg min (base -> RushLess) | Faster | On-time % (base -> RushLess) | Cost Rs/order | ETA MAE | ETA coverage | Brief |
|---|---|---|---|---|---|---|---|
| Normal weekday | 11.04 -> **10.37** | 6.1% | 86.08 -> **92.64** (+7.6%) | 64.03 -> 62.52 | 0.52 min | 90.75% | no |
| Monsoon evening | 31.96 -> **19.88** | 37.8% | 26.13 -> **36.23** (+38.7%) | 68.57 -> 65.3 | 3.58 min | 91.29% | yes |
| Rider shortage | 22.38 -> **14.99** | 33.0% | 40.49 -> **56.48** (+39.5%) | 68.14 -> 66.27 | 1.98 min | 91.81% | yes |
| Stock-out at Koramangala | 25.8 -> **11.1** | 57.0% | 25.57 -> **85.81** (+235.6%) | 69.92 -> 65.09 | 0.56 min | 91.09% | yes |
| Match night | 21.31 -> **14.55** | 31.7% | 43.4 -> **59.54** (+37.2%) | 66.85 -> 65.24 | 1.89 min | 92.0% | yes |
| Gated high-rise peak | 13.42 -> **11.47** | 14.5% | 69.32 -> **86.8** (+25.2%) | 67.35 -> 64.12 | 0.65 min | 91.2% | yes |
| Combined chaos | 38.34 -> **24.44** | 36.3% | 16.78 -> **23.96** (+42.8%) | 69.18 -> 63.71 | 4.86 min | 90.43% | yes |

**6 of 7 scenarios meet the brief** (>=15% faster or >=20% more on-time, cost not higher). Mean: 30.9% faster, +19.1 on-time points. Cost per order never higher: True. ETA MAE averaged over scenarios: 2.01 min, coverage 91.2%. Slowest dispatch tick in any run: 288.79 ms.

## Full operating day (08:00-24:00, seeds 1-3)

2961 orders/day. Avg 21.61 -> **14.28 min** (33.9% faster), on-time 53.23% -> **69.77%**, cost Rs 61.2 -> 53.93, ETA MAE 1.73 min.

## Stress test (500+ open orders)

A burst of 709 orders pushed open orders to 751. While 500+ were open, a full dispatch tick (PyVRP batching + Hungarian matching for every store) took 19.4 ms on average and 95.4 ms at worst; a checkout decision (store choice + ETA window) took 1.66 ms (max 4.34 ms). Limit: 2,000 ms.

## Lever ablation (avg minutes, seeds 1-5, levers added in order)

| Scenario | baseline | smart_store | jit | batching | reposition | micro_depot | society | monsoon |
|---|---|---|---|---|---|---|---|---|
| Normal weekday | 10.84 | 10.61 | 10.67 | 10.66 | 10.48 | 10.47 | 10.4 | 10.38 |
| Monsoon evening | 32.71 | 29.26 | 29.48 | 21.88 | 21.15 | 21.21 | 19.6 | 19.86 |
| Rider shortage | 22.54 | 21.5 | 22.03 | 15.85 | 15.48 | 15.64 | 14.77 | 14.88 |
| Stock-out at Koramangala | 26.22 | 12.27 | 11.71 | 11.64 | 11.3 | 11.27 | 11.22 | 11.19 |
| Match night | 21.63 | 20.43 | 20.78 | 15.9 | 15.58 | 15.57 | 14.8 | 14.9 |
| Gated high-rise peak | 13.59 | 11.83 | 12.95 | 11.89 | 11.55 | 11.52 | 11.4 | 11.45 |
| Combined chaos | 38.07 | 32.09 | 32.23 | 25.46 | 25.53 | 25.43 | 24.52 | 24.51 |
