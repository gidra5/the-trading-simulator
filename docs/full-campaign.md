# Full city campaign

## 2026-12-25 · Milestone 15 · Timed scenarios

Each cell gives the cycle when the prize was paid. All 12 runs started with the scenario’s normal cash and licenses. No extra goods, research or money were added. Each run checked cash conservation and advanced two more cycles to check for duplicate awards.

| Scenario | Seed 17 | Seed 42 | Seed 1729 | Last playable cycle |
| --- | ---: | ---: | ---: | ---: |
| Rail Rush | 62 | 74 | 68 | 96 |
| Hard Winter | 32 | 36 | 34 | 72 |
| Merchant Freeport | 36 | 33 | 28 | 60 |
| People’s Charter | 40 | 40 | 40 | 120 |

The [three commercial routes](../tests/scenario-journeys.test.ts) made at most one decision per six seconds. Rail Rush used fixed seeds to make the experiment repeatable. Selling surplus throughout the race and running Motor works without a cap finished on cycles 81, 87 and 90. Stopping wholesale once Motor works opened and capping Engines at 20 left Tools and Medicine available for orders and saved 19, 13 and 22 cycles respectively. Hard Winter saved materials after deliveries 3 and 7. Freeport put $50 in brokerage and sold surplus in batches of ten.

The [Charter route](../tests/peoples-charter.test.ts) won both Workers elections by cycle 18. With no public jobs, all three cities finished below 70 prosperity. Funding three jobs during the second term won all three. No scenario targets, prizes or starting funds changed.

Reproduce with `pnpm exec vitest run tests/scenario-journeys.test.ts tests/peoples-charter.test.ts`. After `pnpm build`, run `pnpm test:challenge-guide` and `pnpm test:challenge-retry` for the desktop and phone controls, including keeping a checkpoint through a retry.

## 2026-12-24 · Economy Balance & Player Journey

All 18 matched campaigns finished all four landmarks, won three public works and earned three fair golds. Both runs made their first deliveries on cycle 2 and recorded zero strikes and zero missed fairs. Cash reconciled on every cycle. Across the matrix, finish cycles totaled 8,262 → 8,255, freight deliveries 2,942 → 2,937, expired offers 367 → 368 and production 861,068 → 862,155 units. The largest improvement was 13 cycles for the 48-site Merchant on seed 1729. The 60-site Merchant on seed 17 took eight more cycles.

### Campaigns before and after

Each pair compares a fresh run of `4ae07b0` with the rebalanced game. The 60-site layout adds 13 freight roads. Reproduce with `FULL_CITY_REPORT=1 pnpm exec vitest run tests/full-city.test.ts --reporter=verbose --maxWorkers=1`.

| Seed | Charter | 48-site finish | Deliveries | 60-site finish | Deliveries |
| --- | --- | ---: | ---: | ---: | ---: |
| 17 | Manufacturer | 475 → 475 | 178 → 178 | 427 → 427 | 157 → 157 |
| 17 | Merchant | 489 → 486 | 178 → 178 | 441 → 449 | 158 → 163 |
| 17 | Stockbroker | 477 → 477 | 172 → 172 | 431 → 431 | 157 → 157 |
| 42 | Manufacturer | 483 → 483 | 158 → 158 | 434 → 434 | 137 → 137 |
| 42 | Merchant | 457 → 457 | 152 → 152 | 422 → 422 | 134 → 134 |
| 42 | Stockbroker | 482 → 482 | 147 → 147 | 435 → 435 | 120 → 120 |
| 1729 | Manufacturer | 487 → 485 | 183 → 186 | 414 → 414 | 158 → 158 |
| 1729 | Merchant | 511 → 498 | 205 → 191 | 443 → 445 | 178 → 180 |
| 1729 | Stockbroker | 507 → 507 | 194 → 197 | 447 → 448 | 176 → 172 |

Both four-founder campaigns reconciled cash every cycle and finished every landmark, public work and fair. All 16 room tests passed before and after with `pnpm test:rooms`.

| Seed | Finish cycle | Deliveries | Retail sales | Units made |
| --- | ---: | ---: | ---: | ---: |
| 17 | 764 → 764 | 45 → 45 | 1,143 → 1,143 | 52,848 → 52,864 |
| 1729 | 807 → 807 | 45 → 45 | 1,203 → 1,203 | 55,691 → 55,691 |

### Prices and progression

Across all 41 recipes, base value added ranged from **+11.11% to +463.74% before** and **+33.33% to +249.03% after**. Divide batch sale value by the base cost of its raw goods and subtract one. Each intermediate contributes its share of a batch, including fractional yields. At base grade, 40 → 41 recipes beat selling raw goods with the Merchant’s 15% premium. The weakest margin against that premium rose from −3.38% to +15.94%. Live offers can vary with grade, demand and sales bonuses.

| Item | Before | After |
| --- | ---: | ---: |
| Power Substation | $290 | $140 |
| Union Hall | $195 | $160 |
| Rail Switchyard | $320 | $260 |
| Institute | $640 | $520 |
| Brokerage | $1,350 | $960 |
| Drive belt | $41 | $26 |
| Express upgrade | $25 | $35 |

A relay now costs $130 less than a Windmill. Using a belt for express service saves $9 at base prices, reversing a $16 loss. A belt uses $9.25 in raw goods. Flour’s margin rose from +11.11% to +33.33%, the blanket fell from +414.29% to +176.19%, and the photobook fell from +463.74% to +239.34%. Pricing the camera at $194 instead of $195 brought the last recipe above +250% down to +249.03%.

Trading courses now cost $6, $24, $52 and $80 in sequence, down from $8, $35, $70 and $100. One-time cash invitations rose for Trading ($18 → $32), Investment ($15 → $30), Personal Development ($22 → $35) and Government ($30 → $40).

### Walkthrough

`pnpm test:journey` checks the shift milestones, first free shop, two real deliveries and charter selection. It imports a funded copy of that save with a matching bank debit to check later blueprints, workshop margins, tower progress and the completed skyline. Desktop and phone checks cover 1440 px and 390 px. Screenshots are in `test-results/capital-city/journey-balance/`. The balance suite also checks all four challenge starts and reconciles cash through their first six cycles.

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
