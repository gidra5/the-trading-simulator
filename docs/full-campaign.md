# Full city campaign

## 2026-12-23 · Funded markets and fair deliveries

All 18 campaigns completed the four landmarks, three public works and three gold medals without a strike or missed fair. Every run made its first delivery on cycle 2. The audit reconciled cash held against cash issued on all 7,290 cycles, with 2,685 freight orders delivered. The campaign suite ran in 20.72 seconds with one worker.

On seed 42 the Manufacturer previously missed the second fair by one delivery in both layouts. The test counted two orders as ready before construction took their supplies. It now checks whether both loads fit together after construction and helps the dispatcher send the earliest expiring load on idle shifts. Both layouts earned their third gold on cycle 102, down from 144 with a retry. The 48-site city finished on cycle 416 and the 60-site city on 394. All campaign targets and assertions remain unchanged.

| Layout | Final cycle | Completed freight orders | Expired freight offers | Units made |
| --- | ---: | ---: | ---: | ---: |
| 48 sites | 409–432 | 130–170 | 12–18 | 42,452–44,073 |
| 60 sites with 13 roads | 380–410 | 128–157 | 9–18 | 41,997–44,125 |

Run `FULL_CITY_REPORT=1 pnpm test tests/full-city.test.ts --reporter=verbose --maxWorkers=1` to reproduce the matrix.

## 2026-12-23 · Continuous map and a slower start

All 18 simulated campaigns opened Exchange Tower, Grand Terminal, Metropolitan Hall and Empire Spire, won all three public projects and took gold in all three fairs. The first shipment left on cycle 2. No run lost a fair or triggered a strike. The first two shipments now stay open while a player learns production and hiring. The test waits for two orders to be ready before starting a fair. Earlier runs that opened the fair immediately lost one on seed 17.

| Layout | Final cycle | Completed freight orders | Expired freight offers | Units made |
| --- | ---: | ---: | ---: | ---: |
| 48 sites | 408–463 | 131–180 | 8–18 | 45,947–51,791 |
| 60 sites with 13 roads | 371–401 | 116–156 | 11–21 | 45,026–48,774 |

This exercises seeds 17, 42 and 1729, each with Manufacturer, Merchant and Stockbroker, with and without the Crown Heights expansion. Run `FULL_CITY_REPORT=1 pnpm exec vitest run tests/full-city.test.ts --reporter=verbose --maxWorkers=1` for the raw cycle counts. These simulations use game actions and resources. They measure campaign balance separately from the browser playtests.

## 2026-12-23 · Four boroughs on 24×24 terrain, with seasons

**All 18 runs finished the four landmarks, all three public works and three gold-medal fairs.** Every city started with an empty inventory and zero cash. Every first shipment left on cycle 2. There were no missed fairs, strikes, negative balances or storage overflows.

Expanding Crown Heights cut **7 minutes 24 seconds to 11 minutes 48 seconds** off the completion time in matched runs at 1×. The median time saved was 10 minutes 6 seconds. The same seeds and specialties were tested with and without the expansion.

| Seed | Specialty | Tower | Third fair | Terminal | Hall | Heights open | 48 buildings | 60 buildings | Time saved |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 17 | Maker | 43 | 78 | 73 | 128 | 129 | 336 | 248 | 26% |
| 17 | Merchant | 44 | 82 | 77 | 128 | 129 | 321 | 243 | 24% |
| 17 | Broker | 43 | 80 | 77 | 130 | 131 | 321 | 247 | 23% |
| 42 | Maker | 35 | 78 | 75 | 128 | 129 | 372 | 258 | 31% |
| 42 | Merchant | 34 | 78 | 81 | 131 | 132 | 372 | 254 | 32% |
| 42 | Broker | 36 | 81 | 76 | 124 | 125 | 352 | 248 | 30% |
| 1729 | Maker | 45 | 76 | 81 | 138 | 139 | 367 | 274 | 25% |
| 1729 | Merchant | 41 | 72 | 76 | 131 | 132 | 365 | 259 | 29% |
| 1729 | Broker | 40 | 70 | 76 | 128 | 129 | 356 | 255 | 28% |

Times in the table are cumulative production cycles. Each cycle takes six simulated seconds. The final two cycle columns show when the Empire Spire opened.

| Result | 48 buildings | 60 buildings and 13 road tiles |
| --- | ---: | ---: |
| Median finish at 1× | 35 min 36 s | 25 min 24 s |
| Median time from Spire stage 1 to 2 | 17 min 54 s | 7 min 42 s |
| Deliveries | 121–167 | 86–117 |
| Expired orders | 0–8 | 2–9 |
| Closing cash, rounded | $219,501–$278,156 | $101,599–$135,457 |

### What to watch in playtesting

The longest wait was the 5,200 units of local production required for the second stage of the Empire Spire. All nine compact cities finished with over $219,000 on hand. Adding another industrial block and connecting it to the station shortened that stage by more than half in the median run. A useful hint when a player reaches this stage would show the district’s recent output per cycle and point out that goods produced elsewhere cannot meet the local target. These runs give no reason to lower the cash requirement.

### Reproducing the run

Run `FULL_CITY_REPORT=1 pnpm exec vitest run tests/full-city.test.ts --reporter=verbose` with the project’s nvm Node version. The regular suite covers four of these cases. Report mode runs all 18 and prints one JSON record per city.

The [campaign test](../tests/full-city.test.ts) uses the district’s public actions. It places a free farm or sawmill, dispatches orders, sells local surplus, upgrades raw-material production, sets depot reserves and hires an engineer and dispatcher. Institutes fund research. The company supplies one bid of each kind. Each landmark receives real inventory in partial loads. The expanded build adds a second industrial block in Crown Heights and pays to connect thirteen road tiles to the rail station.

The test uses the central grassland on each seeded map. It grants no cash, goods, study points, career bonuses or saved progress. The freight index follows a fixed oscillation from 0.82 to 1.18, so price inputs repeat across specialties. It measures district economics alone. It leaves out the live stock exchange, player needs, menu navigation, pausing and time spent making decisions. An actual playthrough can take longer.
