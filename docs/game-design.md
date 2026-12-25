# Capital City • Game design document

**Implemented rules · 25 December 2026 · Milestone 30 · save format `capital-city/6`**

Capital City is a real-time career, trading and city-building game for one founder or a shared city of up to four. A founder starts by delivering papers for wages or growing food. They can turn that experience into a profession, a business, a portfolio or political power. The city keeps running as the founder changes jobs. A missed shipment can hurt the Exchange, a wage law can make a factory unprofitable, and a family business can finance a different career in the next generation.

The rules describe observable behavior, including exceptions to the UI summaries. Tables give base values before modifiers. Where order, rounding or a seeded draw matters, the accompanying source links identify the implementation to use for exact replay. The development market lab has its own controls. The market rules include the three persistent trading regimes and the archive-calibrated presets. The [reference playthrough](#115-reference-playthrough-and-acceptance-tests) gives exact inputs and expected results for checking a rebuild.

### Reading guide

| Chapter | Design question |
|---|---|
| [1. Playing a city](#1-playing-a-city) | What does the player do first, what unlocks, and what runs each cycle? |
| [2. Founder, household and careers](#2-founder-household-and-careers) | What can I learn, earn, equip and automate? |
| [3. Land, buildings and production](#3-land-buildings-and-production) | Where can I build, how much will it make and how will it reach a customer? |
| [4. Goods, fabrication and collections](#4-goods-fabrication-and-collections) | What can I make, use, swap, sell, consign or collect? |
| [5. People, firms and finance](#5-people-firms-and-finance) | Who works, spends, competes, borrows and owns shares? |
| [6. Government and public life](#6-government-and-public-life) | How do policy, elections and events change the economy? |
| [7. Exchange and brokerage](#7-exchange-and-brokerage) | How do orders, risk controls, courses, charts and settlement work? |
| [8. Market simulation](#8-market-simulation) | How are prices, trades, book depth and volatility generated? |
| [9. The Night Line, landmarks and succession](#9-the-night-line-landmarks-and-succession) | How do decisions, civic goals and accomplishments carry forward? |
| [10. Playing together](#10-playing-together) | What belongs to a founder, what belongs to the city and how do partners trade? |
| [11. Interface, saves and reproduction checks](#11-interface-saves-and-reproduction-checks) | What should the player see, what persists and how can a rebuild be checked? |

| Quick lookup | Sections |
|---|---|
| Start a run | [Scenarios](#12-founding-rules-and-goals) · [Cycle order](#14-time-and-settlement-order) · [Shifts](#21-work-and-the-time-card) · [Needs](#22-needs-recovery-and-exhaustion) · [Seed 17 replay](#115-reference-playthrough-and-acceptance-tests) |
| Plan a build | [Licenses and courses](#24-licenses-training-and-scheduling) · [Honors and mastery](#25-career-invitations-honors-and-advanced-practice) · [Research tree](#26-study-and-the-institute) · [Buildings](#32-construction-catalog) · [Recipes](#44-workshop-recipe-catalog) |
| Move and sell goods | [Resources](#41-resources-and-basic-production) · [Logistics](#36-freight-movement-and-storage) · [Freight and charters](#37-freight-orders-charters-and-the-worlds-fair) · [Trade Desk](#43-barter-and-the-trade-desk) · [Market Hall](#47-market-hall-consignments) |
| Trace money | [Money supply](#15-accounts-and-conservation) · [Residents](#51-the-six-household-budgets) · [Bank and securities](#55-union-savings--trust) · [Treasury](#63-labor-pacts-and-the-hearing-budget) · [Broker ledger](#74-position-accounting-and-a-worked-trade) · [Price drivers](#81-what-moves-the-index) |
| Finish or continue | [Story branches](#91-the-night-line) · [Victory](#92-building-the-skyline) · [Inheritance](#94-inheritance-and-the-city-record) · [Partner contracts](#105-the-company-board) · [Save and rewind](#113-saves-catch-up-and-rewind) |

**Notation.** A cycle is six simulated seconds. Money is in dollars. Costs and elapsed times are per action unless a table specifies a rate. Multipliers stack by multiplication unless the rule adds them first. In formulas, `floor` rounds down, `ceil` rounds up, `round` uses JavaScript nearest-integer rounding and `clamp(x, a, b)` limits x to [a, b]. Names in code type are internal identifiers. A lot can mean a parcel in City or a quantity of one product in the Workshop. Calm is the name shown for the stored Stress meter. Higher is better.

## 1. Playing a city

[Contents](#reading-guide) · [The loop](#11-the-loop) · [Founding rules and goals](#12-founding-rules-and-goals) · [Navigation and discovery](#13-navigation-and-discovery) · [Time and settlement order](#14-time-and-settlement-order) · [Accounts and conservation](#15-accounts-and-conservation)

### 1.1 The loop

1. **Meet basic needs.** Choose paid work or gathering. Deliver papers for cash and food or grow food and sell the surplus. Eat, rest and manage Food, Sleep, Health and Calm. Manual shifts resolve immediately. A city cycle is six simulated seconds.
2. **Choose a skill and follow its checklist.** Plan a route in Career. Delivering papers opens better jobs, harvesting opens recipes, and selling food opens wholesale trading. A founder can pursue several goals at once. Reply to professional invitations for cash or an ongoing partnership, specialize and earn honors.
3. **Invest the surplus.** Spend cash, stock, study points and time on a workshop, a crew, research, a position in the market or a political program. The founder's wallet pays daily expenses. Cash deposited at the broker has to be withdrawn before it can buy a building.
4. **Watch the consequences.** Read the receipt, check the next freight deadline and inspect payroll, shortages and public sentiment. A higher-value product can require an extra worker, two deliveries and a larger buffer of cash. A strike, weather front or change in demand can make a previously viable plan stall.
5. **Choose the next horizon.** Fix the bottleneck, automate the job or specialize elsewhere. Deliveries open permits and districts. A career honor allows succession even without a city. Exchange Tower opens fairs and a victory screen. All four landmarks give the metropolitan ending. Both screens allow continued play.

**What changes as the city grows.** These are examples of connected decisions. The player can pursue several in the same generation.

| Player goal | First decision | Repeatable loop | Longer-term payoff |
|---|---|---|---|
| Run a freight company | Sell 30 single portions of Food, learn Wholesale and complete at least eight orders worth $100 in total to learn Enterprise. Choose Food or Timber as the first output. | Meet a manifest, use its payment for the next site and solve shortages with routes or purchases. | Learn City charters at two deliveries. Build the first tower stage at three and the last at twelve if materials and cash are ready. |
| Build a manufacturing business | Gather timber and stone, make Tools and learn Workshop trades to open the Bakery. | Gather or buy inputs, craft a batch, then choose between cash now, better equipment and an order that needs more parts. | High-grade lots support editions. Successful auctions lead to the Engineering honor. |
| Trade for a living | Take Trading and move only the stake to the broker. | Compare the spread and available sizes, open a position, manage it, then close and evaluate the result after costs. | Fifteen fills, Limit orders and Trade journal qualify for Advanced orders. Eight profitable closed positions qualify for the Trading honor. |
| Leave knowledge to the family | Eat eight meals, take three walks and read six times to reach Research. The library provides another study source. | Spend study on a subject, publish it, earn royalties and decide whether to teach, license or study another branch. | Five publications qualify for the Science honor. Pass one book to a child to unlock its subject at founding. |
| Run the council | Take Government and choose a constituency. | Win support, use favors and limited public funds, then face the electorate again. | Three wins qualify for the Government honor. Services and wage laws affect other businesses while the founder is in office. |

**[Worked opening](#115-reference-playthrough-and-acceptance-tests).** A worker can queue Standing shift and earn it with 180 paper shifts. A grower can learn Quarrying at 24 Gathering or Materials attempts, learn Forestry at 40 and deliver 30 Food to start Paid work. A worker can buy a $160 seed kit to start Gathering. Either founder can queue a longer route immediately. See the [complete skill catalog](#complete-skill-catalog) for the exact prerequisites.

### 1.2 Founding rules and goals

The title offers Start working or Continue, scenario setup, Play together and How to play. Starting over asks before replacing an active family. A name is trimmed to the field's 24-character limit, with Alex Ellis as fallback. Choose a decimal seed from 0 to 4,294,967,295 or roll one. Rail Rush locks the seed to the UTC date as YYYYMMDD. The first generation starts on cycle 0, unpaused at 1×. Ordinary inventory, brokerage, study, training, personal production and delivery counters start empty. All needs start at 100. Riverside is open, with no buildings, freight orders, roads, staff, charters or active projects.

| Scenario | Changes at founding | Completion condition, inclusive | Gross award |
|---|---|---|---:|
| First Avenue (`classic`) | $0, no license, protected opening, Night Line available later | Open-ended | — |
| Rail Rush (`rush`) | $36, freight and construction skills, clock already running, no protection, shorter generated freight deadlines | 20 deliveries by cycle 96 (9 min 36 s) | $2,500 |
| Hard Winter (`winter`) | $45, Entrepreneurship, winter and snow at cycles 0–35. Rejoin the normal calendar at 36 | Exchange Tower stage 2 by cycle 72 (7 min 12 s) | $2,000 |
| Merchant Freeport (`freeport`) | $120, Entrepreneurship and Trading | Net worth ≥ $1,500 by cycle 60 (6 min) | $1,500 |
| People's Charter (`commons`) | Government official, $0 personal cash, treasury $10, bond $33, all three legitimacy scores 38 | ≥ 2 election wins and mean prosperity ≥ 70 together by cycle 120 (12 min) | $1,800 |
| Open City (`builder`) | $100,000, every skill, all boroughs, 48 effective permits, three starting orders, rail access, free building, roads and upgrades | Sandbox with normal production, expenses and landmark requirements. No succession | — |

Timed scenarios start with Duty, Freight, BatchCraft and Crisis. People’s Charter adds Services, Treasury and Labor. The other three add Staffing, Charters, Clinics, Foundries, Warehousing, Roads, Renovations and Exports. Rail Rush also grants Factories. Merchant Freeport adds TradingAdvanced, PriceAlerts, Retail, Barter and TradeDesk. Open City grants the entire tree. Grants include prerequisite chains. They use Paid work as the starting path unless Gathering was chosen first. They bypass milestone checks and leave the founder’s action counters, stock and study unchanged.

A challenge can finish once, in cycles 1 through its limit. Check at cycle end and on dispatch or tower investment. Freeport and Charter also react to wealth and prosperity changes between steps. Freeport sums the finance balance sheet and marked brokerage equity. Buildings and raw warehouse inventory do not count. Charter averages all six resident households before display rounding. Record the finish cycle only on successful payment from freight through the ordinary award ledger. The progress panel changes to a result, and the city continues after either outcome.

**Timed challenge panel.** Show the gross prize and last eligible cycle in setup. During play, the [goal panel](../src/components/game/ChallengeProgress.tsx) appears at City Hall or in the current sidebar outside Settings. At widths up to 800 px a flag in the header jumps to it. When there is room the flag shows cycles remaining. The panel highlights the final five cycles, distinguishes the last actionable cycle from a miss and keeps updating the city totals even after the result is fixed.

The question mark beside the scenario name opens the [next move](../src/components/game/challengeGuide.ts). Recompute it from current inventory, cash, permits, contracts and government data. It spends nothing and never places orders.

| Race | How to choose the next move |
|---|---|
| Rail Rush | Check the number of possible departures first. Each town has at most `max(0, 1 + floor((deadline − max(cycle, return)) / 3))` slots. Quote current garden and sawmill prices and explain owner operation. Prefer ready orders in expiry order, with undated loads last. Otherwise identify a truck that returns by the challenge deadline and strictly before order expiry. Show missing units rounded up. Suggest capping Engines when Motor works consumes Tools or Medicine needed for a load. |
| Hard Winter | Check freight capacity against the second stage’s delivery gate. Work toward the next gate, then show missing cash and materials for that stage, including the snow bonus when short of Medicine. Once funded, direct the player to Landmarks. |
| Merchant Freeport | Show the gap to target. Prefer a ready delivery. Reserve the cargo of orders with usable trucks and offer unlocked surplus the wholesale fund can afford. Release those reserves on the final cycle. With no viable load, suggest immediate income or explain the brokerage balance. |
| People's Charter | Check whether three hearings per remaining term still fit. Track the actual pledge, favor cost, hearing close and projected vote. During the second term suggest three public jobs when prosperity is short. After two wins show the six-food relief requirement, cooldown and next market. At the last market check whether a permitted relief grant can still meet the average after household caps. |

**Result and retry.** A winning payment takes precedence over the last-cycle pause. A missed award becomes final when the cycle exceeds the limit, even if the player meets the goal later. Both outcomes offer **Retry same seed**. Confirming reuses the mode, founder name and exact seed, including yesterday’s Rail Rush date. Reset to a new first generation at 1× with an empty rewind history and replace the resume save. Keep the manual checkpoint, preferences and local best. Cancel leaves the city in place.

The [local record](../src/components/game/challengeRecords.ts) is the smallest positive paid finish cycle seen in solo play, including restored completed cities. Standard challenges share one record per mode across seeds. Rail Rush keeps one per dated seed. Store a decimal cycle under `capital-city:best:<mode>` or `capital-city:best:rush-<seed>` in local storage and compare with the stored value before writing. Without storage the current session still shows its record. These totals live outside the city file and have no economic effect.

### 1.3 Navigation and discovery

The table gives the desktop and keyboard order as destinations unlock. The mobile bar can put favorite destinations first. A permit normally means one completed freight delivery. Only dispatched orders earn permits. Each building also needs the construction skill in [the catalog](#complete-skill-catalog).

| Destination | Visible when | Main activity |
|---|---|---|
| Work | Paid work | Pick a shift, sell a portion of Food, set duty, reply to letters, take a story assignment, collect honors |
| Crafting | Gathering | Gather Food, Timber, Stone, Iron ore and Native copper. Make tools, medicine and engines in the Workshop and learn trades |
| After hours | Either starting path | Eat, heal, rest, manage a home or use crafted supplies |
| Career | Either starting path | Inspect milestones, learn and queue skills, inspect active bonuses, use Training and the Institute |
| City | Enterprise | Build, manage sites, use Freight, Landmarks and the city news desk |
| Goods | Wholesale | Manage stock, retail, exports, the Trade desk, Market Hall and logistics |
| Exchange | Spot trading | Place financial orders, monitor depth and prices. The separate chart icon opens Account Profile |
| City Hall | Public office | Represent a constituency, legislate and stand for election |
| Invest | Savings | Loans, securities, derivatives, ownership and disclosures |
| Company | Management | Register the firm, employ staff and run projects |
| Neighbors | Trade relations | Rivals, supply tenders and founder contracts |
| Settings | Gear icon, always | Time history, saves, sound, multiplayer and preferences |

Home is City with Enterprise, otherwise City Hall in People’s Charter, otherwise the chosen starting path. The destination bar is empty until a founder chooses a path. Learn the other path to keep both available. With a city, the side panel gives access to the freight and landmark loop from other management screens. On desktop the main panel and sidebar scroll back to the top when switching tabs.

**Action visibility.** Show an action only after the founder learns its required skills. Apply this to individual controls, options, shortcuts and whole sections. When a queued skill completes, reveal its actions immediately on the open screen. For example, Paid work starts with paper shifts. Learning Freight adds a second job, while automatic shifts need Duty. Career keeps every unlearned skill, its requirements and its queue controls visible for planning. Workshop products stay hidden until the founder knows the trade skills and research for the entire recipe. Insufficient stock, money or a cooldown can still disable a visible action. [Action checks](../src/progression/actions.ts) also apply to keyboard input and multiplayer commands.

**Phone navigation.** Place the destination bar below the footer at widths up to 800 CSS pixels. Also use it on a coarse-pointer device in landscape up to 960 px wide and 480 px tall. Leave room for the bottom safe area. Reserve the right edge for **All**. The rest scrolls horizontally, usually showing four tabs at a time, or three at widths up to 380 px. Give each tab an icon above the label and a height of 50 px. At heights up to 480 px, use 44 px text buttons.

**All** opens a grid and pauses the solo clock. List every unlocked destination, Settings and, with Trading, Account. Selecting an entry closes the sheet. Toggle its pin to change the order without opening it. The question mark explains pinning and returns to the same grid when dismissed. Account and Settings retain their header buttons and appear on the bar only when pinned.

- Keep the two most recently pinned unlocked destinations in place as the other tabs scroll. Show other unlocked pins next, newest first. Store tab identifiers under `capital-city:pinned-tabs` on this device. A pin cannot unlock a destination.
- With more than four main tabs or any available pins, put the remaining Work, City, Goods, Exchange, City Hall, Invest and Company destinations before the rest in table order. Otherwise use table order.
- Selecting a destination brings its button into view. Tapping the active tab scrolls to the top. On a return through the bar or header, restore the previous scroll position for ordinary tabs within the current city. Career opens at the top. Goods and Crafting remember the selected subpage. These positions are temporary.

See the [mobile navigation](../src/components/game/MobileTabs.tsx), [bar and sheet layout](../src/components/game/mobile-tabs.css) and [touch walkthrough](../scripts/play-mobile-navigation.mjs).

### 1.4 Time and settlement order

The normal solo clock waits for the opening decision in First Avenue. Choosing either path starts the clock. In every mode except Rail Rush and Open City the first **20 cycles** with a path protect against ordinary need decay. Freight and crafting still consume Calm. Solo time skips advance the simulation.

Use Space or Pause, or choose 1×, 2×, 4× or 8×. A normal frame advances `min(real elapsed ms, 250) × speed`. Skip accepts a positive duration up to 120 seconds, default 30s, including compound input such as `1m 15s`. Skips, sleep and catch-up process at most 2,000 ms at a time, yielding between steps. Cancel preserves elapsed simulation and applied recovery. Normal frames stop while hidden, paused, loading, switching to a shared world, skipping, exhausted, or behind the title, search, feedback, catch-up, succession or victory dialogs. The player can pause to plan and transact. A hidden tab does not run a background solo city.

**Last opportunity.** In a solo challenge, the first normal frame or fast-forward chunk entering the deadline cycle without a paid win pauses the clock. End a skip, catch-up, break or sleep at that chunk, applying the recovery already earned. The player can still dispatch, sell, build or count a vote. Resume or a new explicit skip can cross the deadline. The pause only triggers on entry.

A production cycle begins whenever `floor(gameTimeMs / 6000)` exceeds the completed cycle count.

| Order | Work done |
|---:|---|
| 1 | Remember whether the founder was awake. Advance the order book and clock in event substeps. Apply time-dependent account and need changes. Credit eligible executions as they fill. |
| 2 | For each crossed boundary increment the cycle, multiply wholesale pressures by 0.9 and freight sentiment by 0.75, advance civic events, set the circulation cycle. |
| 3 | Fail overdue public works, advance crew jobs, pay company salaries or dismiss staff, apply health-plan trust and replace expired freight orders. |
| 4 | Process transport, workforce and production. Charge wear on successful batches. Update total and local production. Run rival firms, study, population, rent, royalty, patent and spoilage checks. Settle logistics. |
| 5 | Run fabrication, council, residents and finance, in that order. Advance orientation. Process auction bidding then the Trade desk. |
| 6 | Score fair production, try the dispatcher and depot routes, then expire an unfinished fair. Check the scenario. Every fourth cycle append a city sample. |
| 7 | At a crossed boundary, if awake at step start, run office benefits, health progress and duty, then an extra paper shift with Habits. Tick the solo story even during sleep. On awake multiples of ten attempt a rewind snapshot. |

A freight order due now has already expired when the dispatcher runs. An automatic export can still secure the fair on its expiry cycle. A story goal reached on its deadline is secured before failure is considered. Direct player actions settle immediately between steps. Shared cities use the owner sequence in chapter 10.

### 1.5 Accounts and conservation

The player has nine inventory keys. Money is spendable cash. Food, Timber (`Commodities`), Medicine, Tools, Engines, Stone, Iron ore (`Iron`) and Native copper (`Copper`) occupy separate capacities. Basic goods may be fractional. Whole-unit actions usually floor available stock. Workbench lots, freight in transit, machine inputs, signed contracts, resident possessions and financial positions are separate records. The Exchange trades a single simulated index. The wholesale Trade desk trades inventory. Invest deals in local businesses and claims.

| Sector | Opening cash | Examples of counterparties |
|---|---:|---|
| Bank | $1,500,000 | Grants, finance, taxes, repayments |
| Exchange | $100,000 | Brokerage settlement |
| Wholesale | $900,000 | Purchases, sales and exports |
| Industry | $450,000 | Development rights, construction, roads, projects and salvage |
| Employers | $180,000 | Job pay, checks, tutoring, advertising, authors |
| Households | $275,000 | Payroll, rents and retail |
| Freight | $360,000 | Delivery rewards, tenders for public works, awards and refunds |
| Auction | $220,000 | Auction receipts |

Add $191 in six family accounts, $300 per rival firm and $24 in the treasury. Opening issue is **$3,986,415**. For a solo save, total sector cash + household cash + treasury + rival cash + invoice escrow + wallet + nonnegative broker cash must equal opening issue + cumulative printed money within $0.00001. Broker cash enters this check at face value. The public market starts with all eight goods at the [yard targets](#41-resources-and-basic-production). The five common gathering reserves start full. Both the yard and founders draw on these reserves.

Transfers require a funded payer. A grant or infirmary fee transfers money to or from the bank. Ordinary cash addition only snaps to a cent if within 1e−10 of that cent. Each economic mechanism applies its own rounding. Keep the last 64 circulation entries, merging consecutive movements of the same item between the same parties in one cycle. The founder's district ledger separately keeps 30 entries, newest first. Positive district receipts add to gross revenue except salvage and refunds. Apply successful profit sharing, corporate tax and public dividends from gross eligible receipts. Direct finance bookings contribute zero to district revenue. Shift earnings, investment returns and company revenue are different progress counters.

**Implementation references** · [Title](../src/components/game/Title.tsx) · [game loop and input](../src/routes/GamePage.tsx) · [game assembly](../src/routes/game/createGame.ts) · [district](../src/economy/district.ts) · [scenarios](../src/economy/campaign.ts) · [inventory](../src/economy/inventory.ts) · [circulation](../src/economy/circulation.ts) · [last-cycle tests](../tests/scenarios-logistics-presets.test.ts)

## 2. Founder, household and careers

[Contents](#reading-guide) · [Work and the time card](#21-work-and-the-time-card) · [Needs, recovery and exhaustion](#22-needs-recovery-and-exhaustion) · [The founder's home](#23-the-founders-home) · [Licenses, training and scheduling](#24-licenses-training-and-scheduling) · [Career invitations, honors and advanced practice](#25-career-invitations-honors-and-advanced-practice) · [Study and the Institute](#26-study-and-the-institute)

A founder can build a lifetime around any of nine professions. Paid shifts earn cash and job qualifications. Library work and reading earn study points for a career specialty, a research path or a book. A career can lead to succession without the founder owning land. For example, a scientist can publish five handbooks, collect the Science honor and pass on Science and one learned technology.

### 2.1 Work and the time card

The first job shows its pay beside the action. Its question mark explains the periodic food or timber bonus or the study award. On Work and Career, show the time card once the founder has at least one credited shift. Keep the next queued skill or a relevant local milestone beside Work and Crafting while available.

**Take a shift** resolves immediately. It has no timer and can be repeated while on duty. Require the job skill. The shift counts below qualify the founder to learn that skill. Scenario or family grants can open the same job immediately. Keep separate counters for actual paper, freight and library shifts. A shift requires the employers sector to cover the full wage and the founder to be free of employment by another player.

| Job | Paid shifts to qualify | Wage factor | Base study | Cost and goods |
|---|---:|---:|---:|---|
| Deliver papers (`papers`), `Handwork` | 0 | 1 | 0 | Every fourth paper shift transfers 1 food |
| Unload boxcars (`freight`), `Freight` | 120 | 1.55 | 0 | Requires ≥5 Calm. Costs 1 Calm, or 0.5 with Personal development. Every fourth freight shift transfers 1 timber, or 2 after the second Express chapter |
| Sort library books (`library`), `Library` | 300 | 0.85 | 4 | Science partnership raises base study to 8. No goods |

**Clock in** requires Standing shift, available after 180 paid shifts. Choose one job for one automatic shift per awake six-second cycle. Switch jobs directly or clock out. An unaffordable or ineligible automatic shift clears duty. Habits then attempts a separate papers shift even if papers is already on duty. The city sidebar's work button also runs a full paper shift. In a partner job, the contract panel replaces the regular board and accepting the hire clears duty. Each paid contractor batch adds its actual wage to cash and work income, one freight shift, one Handwork credit and one FreightShifts credit. Apprenticeships adds 2 base study points per paid contract batch. This bypasses ordinary shift costs, goods and home effects.

**Wage calculation.** Use current conditions before doing the job. The rush job gets ×1.2 for 12 cycles at a time, starting with freight at cycles 0–11, library at 12–23, papers at 24–35, then repeating. For a true flag use its listed multiplier, otherwise 1.

```text
base = (Handwork learned ? 1 : 0.50) × (Proficiency ? 2 : 1) + (Hardworking ? 1 : 0)
wage = base × condition pay factor × Personal development (1.2)
law = (100 + 20 × wage law level + 5 × labor projects) / 100
cents = round((Handwork partner ? 125 : 100) × wage × Journeyman (1.5)
              × first chapter Express (1.2) × law × active bargaining (1.15)
              × job factor × rush factor + (supplied work coat ? 35 : 0))
```

Bargaining lasts 24 cycles. The coat is a flat addition after multipliers. Pay `cents / 100` from employers to the wallet. Increment Handwork and the applicable FreightShifts or LibraryShifts counter. Apprenticeships gives paper and freight shifts 2 base study and doubles library base study to 8 or 16. Add 2 for a supplied Library vest on any job. On library shifts also add 8 for Archivist, 2 for Distance learning, 2 for an active Main Street grant and 2 for the second Local chapter. Apply the study multiplier in §2.6 to the sum.

Apply freight's Calm cost, then Mindful worker recovery. Transfer any fourth-shift goods from wholesale, capped by whole units available and free warehouse space. A missed bonus creates no debt. The first Local chapter also restores 6 Food on every fourth **total** shift. Apply household effects, then save the actual job count and wage total. The time card shows wages to date, study once the founder learns Library desk or Research, home status when eligible, current duty and career progress.

**Opening pay.** Choose Paid work with full needs at cycle 0. Papers pay $1.10 each. Six shifts produce $6.60, 1 Food and 6 Handwork. Study stays at zero. After 120 paper shifts the founder can learn Freight shifts. After 180, the founder can learn Standing shift. Learning either skill preserves the full shift count toward Library desk.

**Awake cycle order.** After city settlement, apply the following once when the game step crossed a cycle boundary.

1. Every eighth cycle the final Night Line chapter grants 6 Calm and 2 Health for Local or transfers $8 from employers for Express. The $8 bypasses the wage tally.
2. While the council's hearing timer is still set, transfer $2 from employers if available and include it in wages. A Labor grant adds 1 Food through its final funded cycle, inclusive. Funded clinics add half the services level in Health and the full level in Calm.
3. Ruby's partnership eats one stored food when the Food meter is below 65. Then, with Personal development, increment healthy cycles if **all four** meters are at least 80. The count survives a later bad cycle.
4. Attempt duty, then Habits. Solo Night Line checks follow even on sleep cycles. In shared worlds the personal work update requires an awake, connected founder who is neither waiting to start nor employed by a partner.

See [jobs](../src/economy/jobs.ts), [the work board](../src/components/game/Work.tsx), [game integration](../src/routes/game/createGame.ts), [partner payroll](../src/partners/contracts.ts) and [job tests](../tests/jobs.test.ts).

### 2.2 Needs, recovery and exhaustion

Food, Sleep, Health and Calm each start at 100. Calm is stored as `Stress`, with higher values better. Food as a meter is distinct from food in storage. Keep fractional points internally and clamp ordinary spending and recovery to 0–100. After hours floors each reading. Footer shortcuts round up and open After hours. The footer shows onboarding guidance instead while settling with Calm ≥90.

| Lowest current meter | Status | Shift pay and basic goods yield factor | Penalty for recovery calculation |
|---|---|---:|---:|
| Below 35 | Critical | 0.50 | 0.40 |
| 35 to below 70 | Warning | 0.80 | 0.20 |
| 70 to below 90 | OK | 1.00 | 0 |
| 90 or higher | Perfect | 1.10 | 0 |

For physiology, use the strongest single penalty `p`. The recovery factor `Q` is `1 − p × (1 − 0.5 × min(1, Health / 100))` when penalized, 1.1 when all four meters are perfect, otherwise 1. The underlying status function also classifies any reading ≥150 as overflow with penalty 0.40. Ordinary actions cap at 100. The wage calculation always uses the lowest meter.

**Awake.** Each simulated second consumes 0.1 Food, 0.1 Sleep and `0.1 / Q` Calm. Health recovers 0.05 per second while Food, Sleep and Calm all remain ≥90. It loses 0.1 per second while any of those three is below 35. Low Health alone does not trigger further Health loss. Nutrition coach halves the natural Food and Health losses. While settling, all natural loss rates are zero. Explicit costs and recovery still apply. Split an interval at crossings of the Health support thresholds. For a meter starting at `v` and decaying at rate `r`, time at or above `b` in a step of length `dt` is `clamp((v − b) / r, 0, dt)` for positive rates, otherwise the whole step if already high enough. Use the shortest support time across the three meters. Apply capped recovery before damage.

**Midnight diner.** The single-letter shortcuts work in After hours outside editors and dialogs. A player with the stock can eat or take medicine even at full meters.

| Action | Spend or duration | Effect before caps and elapsed decay |
|---|---|---|
| Eat food · E | 1 food | +25 Food, +1 Health, +2 Calm. With Personal development, +40 Food, +3 Health, +6 Calm |
| Use medicine · M | 1 medicine | +35 Health, +4 Calm |
| Take a break · R | 12 s | +30 Calm, or +45 with Personal development |
| Fireside break | Warm hearth, 1 timber up front, 12 s | +55 Calm and +5 Health, or +70 Calm and +5 Health with Personal development |
| Sleep · N | Nominally 60 s | Follow the sleep curve below |
| Walk in the park | Personal development, 4 Sleep, 8 Food | +15 Health and +15 Calm. Available at full Health and Calm |
| Read at the library | Independent study, 4 Sleep, 8 Calm | +8 base study |
| Personal public service | Public services and one open seat in the relevant council program | Health care gives +25 Health and +12 Calm if either is below 100. Education gives +12 base study. Each has a 12-cycle personal cooldown and costs 2 legitimacy with every bloc |

The walk and reading are immediate. For a break, credit the fraction `(t / 12)²` of its total by elapsed second `t`, adding only each step's difference after normal time advances. A solo break advances the world in chunks of at most 2 s and allows automatic work. An online break uses the shared clock and suspends the work update. Interrupting keeps accrued recovery and spent timber.

**Sleep.** Sample a normal duration with mean 60,000 ms and standard deviation 5,000 ms from the game RNG. Clamp to at least 1 ms and round to an integer. Store start and wake times. While asleep, suspend automatic work, consume Food at a quarter of its awake rate, heal 0.05 Health/s while Food ≥70 and apply normal Health loss while Food <35. Use actual sleep time for Food and Health. For recovery, define `R(t) = t + 8 × (exp(−t / 8) − 1)` for seconds since falling asleep. Add `2 × ΔR` Calm and `2.4 × Q × ΔR` Sleep, using condition at the start of the sleep portion. Upon reaching a full 60 s, set Sleep to 100. Process any awake tail separately. Wake early to keep partial gains. A new nap starts the ramp again. As with breaks, solo play fast-forwards and shared play uses the room clock.

**Exhaustion.** At zero Health the recovery dialog blocks ordinary actions. Recover interrupts sleep, charges 10% of current wallet cash and sets Health to 100, Food, Sleep and Calm to 90. The city, holdings and career survive.

**Household supplies.** Select an in-stock Workshop product in After hours. The player must be conscious with at least one affected meter below 100. Consume one item and add `round(base × current lot grade / 100)` separately to each affected, depleted meter. Dashes mean no change.

| Item | Food | Sleep | Health | Calm |
|---|---:|---:|---:|---:|
| Bakery loaves (`bread`) | 42 | — | — | 6 |
| Fruit preserves (`preserves`) | 32 | — | 12 | — |
| Hand soap (`soap`) | — | — | 6 | 30 |
| First aid kits (`remedy`) | — | — | 65 | 12 |
| Berry shortcake (`cake`) | 30 | — | — | 42 |
| Boxed lunches (`packedLunch`) | 70 | 25 | — | — |
| Quilted blanket (`blanket`) | — | 60 | — | 18 |
| Cotton dressings (`dressing`) | — | — | 30 | — |
| Field hospital kit (`fieldKit`) | — | 24 | 95 | 30 |
| The City Weekly (`weekly`) | — | — | — | 36 |
| Photo albums (`photobook`) | — | 25 | — | 85 |

See [needs](../src/economy/needs.ts), [sleep](../src/economy/sleep.ts), [routines](../src/economy/routine.ts), [supplies](../src/economy/fabrication.ts), [solo timing](../src/routes/GamePage.tsx), [room timing](../src/partners/world.ts) and [threshold and sleep tests](../tests/needs-status.test.ts).

### 2.3 The founder's home

Open **After hours → Find a place to live** with Housekeeping. These residences belong to the founder and occupy no city lot. Buy any affordable tier above the current one. Pay the full one-time price. Moving fills water and clothing, enables the bonuses and retains the outfit, supplied-shift count and improvement. There is no rent or timed depletion.

| Residence | Price | Water capacity | Benefit per supplied shift |
|---|---|---:|---|
| Boarding room (`room`) | $7 | 8 | Outfit and improvement only |
| City apartment (`flat`) | $36 | 16 | +1 Calm |
| Garden cottage (`cottage`) | 10 timber, 2 tools | 24 | +1 Calm, +1 Sleep |
| Townhouse (`townhouse`) | 16 timber, 4 tools, 1 engine, $60 | 32 | +1 Calm, +1 Sleep, +1 Health, +1 base study |

A shift is supplied if a home exists, supplies are enabled and both water and clothing have a positive balance when it starts. Count each supplied shift, including duty and Habits. Deduct one clothing use and normally one water. **Save supplies** suspends bonuses and consumption. Running out leaves ordinary work available.

- **Water.** Pay $1 to add up to 8 water, or fill completely with Sanitation. Spend 1 timber instead to fill any tank. When either Calm or Health is below 100, drink 1 water for +6 Calm and +2 Health, even while shift supplies are paused.
- **Clothes.** Start with a Work coat (`coat`, +$0.35 per supplied shift). A Library vest (`vest`) grants 2 base study, Walking boots (`boots`) grant 2 Health. Pay $4 to replace the current outfit or $2 to mend a depleted or partially worn one. Each fill gives 16 uses, or 32 with Textiles. Research changes future fills without refilling supplies.

At 24 supplied shifts choose **one** free improvement for the remainder of this generation. Use the cumulative supplied count after each increment for periodic effects.

| Improvement | Rule |
|---|---|
| Dig a well (`well`) | Deduct water only on even supplied shifts. Remaining shifts are the lesser of clothing uses and `max(0, 2 × water − shifts mod 2)` |
| Plant a garden (`garden`) | Every fourth supplied shift harvest up to 1 food, limited by storage space. The common plot must cover that amount |
| Home Library (`study`) | +3 base study every fourth supplied shift |
| Sunroom (`solar`) | +1 Food, +1 Sleep and +1 Calm per supplied shift |
| Home Workbench (`workbench`) | Add 1 to each Gathering and Materials yield after quality, before space and raw supply caps, while equipped. These actions spend no water or clothing |

See [household rules](../src/economy/household.ts), [home controls](../src/components/game/Household.tsx), [household tests](../tests/household.test.ts) and [home upgrade tests](../tests/home-tenders-build.test.ts).

### 2.4 Licenses, training and scheduling

A first-generation founder on First Avenue sees just two offers before play begins. **Work for wages** gives Paid work and opens paper shifts. **Start crafting** gives Gathering and opens the food plot. Either path enables one-unit Food sales, basic survival in After hours and planning in Career. The first choice is free. The nine professional invitations in §2.5 are separate from the ten branches below.

#### How a skill is earned

**Switching paths.** Open the other starting skill or put it first in the queue. A worker can buy a seed kit for $160, transferring the money to wholesale. A grower can deliver 30 Food for a lunch order, transferring the food from the wallet to the table. The action button stays disabled until the resources are available. Confirm the transaction once. The founder can then learn the skill and keep both livelihoods. Queuing a goal never authorizes a purchase or delivery.

**Milestones.** After choosing an origin, each successful action advances its named [counters](#milestone-counters). All goals that reference a counter see its full value, including goals outside the current plan. For example, the 40th food harvest qualifies for Forestry and leaves 40 of the 75 hand batches required for Herbal remedies. It adds nothing to paid shifts, wholesale orders or research. Producing timber by hand advances both Crafts and Timber. Failed attempts, navigation and idle time earn nothing. Paid shifts completed during a skip count like manual shifts.

**Eligibility.** Check every direct prerequisite and every listed threshold. Once all hold, the player can select **Learn** immediately, including while solo time is paused. Learning leaves all counters intact. The skill itself has no price. The underlying actions can still cost money, materials, study points, permits or time. Cash on hand cannot replace turnover from actual orders. Study points stay in the Academy until spent on knowledge or training. Only a completed technology advances Studies.

**Grants.** Scenarios and inheritance can give a skill and its prerequisite chain directly. Preserve the player's true action totals. A grant of Library desk opens the job even with zero previous shifts.

**Pacing.** The opening design target is about two real minutes per skill for a player who reads the options, decides, changes tabs and checks results between bursts of 4–5 taps per second. A worker concentrating on 180 shifts can finish the inputs in 36–45 seconds. A grower makes fewer taps but needs Calm, storage and buyers. Milestone thresholds are fixed. A player can complete the actions at any pace. See the [career playtests](career-playtests.md) for the routes, assumptions and observed results.

#### Planning a route

Search titles and effects or filter by branch and status. Group results under branch headings only when several branches can appear. A check mark identifies a learned skill, a padlock identifies missing prerequisites and a branch symbol identifies a skill with all prerequisites learned. Each blocked row names the missing direct prerequisites and unfinished actions with counts. Show Learn as soon as the skill is available.

**Inspect a skill.** Tap its name for the effect, requirements checklist, controls and follow-on skills. The network button selects the same skill in the tree. The [checklist](../src/components/game/SkillRequirements.tsx) shows direct prerequisites as links and every action as a current/required count, capped at its goal. Check off each fulfilled condition. Display leveraged exposure in whole seconds and turnover and construction spending in whole dollars. Tap the name again to collapse the row.

**Next step.** If the path has unlearned prerequisites, the shortcut selects the first one in learning order. Otherwise take the player to the activity for the first unfinished action. For example, a missing sale opens wholesale trading in Goods, a Timber, Stone, Iron or Copper requirement opens Gathering, a Tools or Medicine requirement opens the basic workshop recipes, a trade batch requirement opens the Bakery and a technology requirement opens the Institute. The Food sales shortcut returns to the starting trade. An affordable seed kit or lunch order has its own action button. Hide the shortcut when all requirements are met. **Up next** displays only the unmet conditions for the first queued skill and updates when the order changes.

**Plan ahead.** Queue accepts any unlearned skill. Visit prerequisites in listed order, depth first, then append the goal. Skip learned skills and keep each entry once. Full path counts the unlearned skills in this sequence. The number after Queue counts only entries the current plan lacks. Rebuild that order after a move. Moving to the front brings prerequisites with the skill. Sending a prerequisite to the back takes its dependents with it. Removing an entry also removes all later entries that depend on it, leaving independent entries in order.

Automatically learn consecutive eligible entries from the front. Stop at the first missing requirement. The player can move a different goal ahead, learn an eligible skill manually or fulfill the missing milestone. Learning a skill manually removes it from the plan. A [saved plan](#114-reconstructing-a-city) keeps its exact order.

**Player feedback.** Work and Crafting show the next planned skill and a progress bar for its first unfinished milestone. For a seed kit or lunch order, show current cash or food against the cost. With an empty queue, show a local skill ready to learn first, otherwise suggest an unfinished local goal. The local branch is Gathering for basic goods and Workshop trades for trade recipes. Tapping the strip opens that skill. If the branch is complete, the shortcut opens the skill list. The question mark beside the Career controls explains how to earn skills and use the queue.

**Example.** Queue Futures from either start. The nine entries are Wholesale, Investment, Equity, Trading, Options, LimitOrders, Journaling, TradingAdvanced and Futures. Wholesale appears once even though both finance and trading need it. Funding the account alone cannot qualify for Options. After $150 turnover, learn Savings and make four bank transactions for Equities. Options needs 12 Exchange executions and two company share deals. Futures needs Advanced orders and cumulative totals of 24 executions and four share deals. Move a different branch up while waiting for a fill.

#### Milestone counters

| Counter | What advances it |
|---|---|
| Handwork | One paid paper, freight or library shift, including duty and Morning round. A partner job counts once per paid batch. |
| FreightShifts | Each paid freight shift, including a paid partner batch. |
| LibraryShifts | Each paid library shift. |
| Letters | Reply to a professional invitation after learning Negotiation. Either the check or the partnership qualifies. |
| SeedKits | Buy the $160 seed kit from the Gathering checklist after starting with Paid work. |
| LunchOrders | Deliver 30 Food from the Paid work checklist after starting with Gathering. |
| Crafts | One successful Gathering or Materials attempt, even for fractional yield. Batch work counts each successful attempt in the group. |
| Timber | Gather one batch of timber. |
| Stone | Quarry one batch of stone. |
| Iron | Mine one batch of iron ore. |
| Copper | Mine one batch of native copper. |
| Tools | Make one batch of tools in Workshop. |
| Medicine | Make one batch of medicine in Workshop. |
| Meals | Eat one Food through the founder’s meal action. |
| Walks | Complete a walk in After hours. |
| Readings | Complete a reading session in After hours. |
| FoodSales | Sell one Food through either starter before learning Wholesale. |
| Sales | After learning Wholesale, complete a manual goods purchase or sale, including a workshop product sale from either screen. Any lot size counts as one order. |
| Turnover | Add the absolute dollar value of each order counted by Sales. Workshop products use gross proceeds before profit sharing. Round the cumulative amount to cents after each transaction. |
| Builds | Count every building placed individually or in a completed blueprint, including replacements. Roads earn nothing. |
| Construction | Add the actual dollar cost paid for each qualifying building. |
| Shipments | Dispatch one manual freight order. Count it when the manifest leaves. |
| Batches | Complete one manual batch in any of the six Workshop trades, including an intermediate ingredient or a Make next step. Count once per batch regardless of yield. Exclude Materials and automatic production. |
| Studies | Learn a technology directly, through a research plan or from a shared handbook. Count each subject in a group. |
| Books | Publish one handbook. |
| Assignments | Assign one job to a crew member. |
| Banking | Borrow, buy a bond or savings certificate, back a venture through the bank, buy an option, place a prediction or settle an eligible future. |
| StockDeals | Buy or sell company shares in Invest. Each successful transaction counts once. |
| Trades | Each non-liquidation Exchange fill, including partial executions and resting orders. Deposits, cancellations and unfilled orders earn nothing. |
| LeveragedTime | Accumulate simulated milliseconds while carrying debt or a short position. |
| Council | Stand for office, sign a pact, fund a grant, commission or enroll in a service, hold an election, conduct a forum or make a hearing move. |

**Futures.** Opening a contract gives zero. A manual close earns one Banking credit if its mark changed or at least one cycle has passed since opening. An immediate round trip at an unchanged price gives zero. Expiry and margin calls count once per settled contract.

The [action rules](../src/progression/actions.ts) apply to buttons, keyboard controls and room commands. Passive income and automatic factory production leave these counters unchanged. A qualifying action can finish another event. For example, a library shift that pays for a planned technology advances Handwork, LibraryShifts and Studies.

#### Complete skill catalog

Each row lists the stable identifier, displayed name, direct prerequisites, cumulative thresholds and gameplay effect. All listed conditions apply together. The two starting skills list the requirement for learning them later. Waive it for the initial choice. A dash means no prerequisite. Of the 101 skills, 47 have at least one prerequisite from another branch. All 31 named counters appear above. Game rules apply to clicks, keyboard actions and shared commands. Automation checks its own authorizations. For example, an apprentice assigned to dressings must qualify for both the laboratory and the textile mill that makes yarn, even with yarn already in stock.

##### Paid work · 10 skills

| ID | Skill | Requires | Milestones | Effect |
|---|---|---|---|---|
| `Handwork` | Paid work | — | LunchOrders 1 | Deliver papers for wages and get food every fourth shift. |
| `Freight` | Freight shifts | `Handwork` | Handwork 120 | Move freight for higher wages and timber. |
| `Duty` | Standing shift | `Handwork` | Handwork 180 | Repeat a chosen job every waking cycle. |
| `Library` | Library desk | `Handwork` | Handwork 300 | Earn extra research from library shifts. |
| `HandworkProficiency` | Skilled hands | `Freight`, `Crafting` | FreightShifts 40, Crafts 60 | Double base wages and raise hand yield by 50%. |
| `Hardworking` | Piece rates | `HandworkProficiency`, `Duty` | Handwork 600, FreightShifts 100 | Add $1 per shift before pay modifiers. |
| `Habits` | Morning round | `Duty`, `PersonalDevelopment` | Handwork 420, Meals 20 | Deliver papers each waking cycle alongside your regular shift. |
| `Story` | Night Line | `Freight` | FreightShifts 50 | Sign local and express railway assignments. |
| `Negotiation` | Negotiation | `Freight` | FreightShifts 32 | Accept career invitations for cash or a lasting partnership. |
| `Honors` | Professional honors | `Negotiation`, `Library` | LibraryShifts 80, Handwork 500 | Claim career awards and pass skills to heirs. |

##### Gathering · 10 skills

| ID | Skill | Requires | Milestones | Effect |
|---|---|---|---|---|
| `Crafting` | Gathering | — | SeedKits 1 | Gather food by hand to eat or sell one portion at a time. |
| `Forestry` | Forestry | `Crafting` | Crafts 40 | Gather timber by hand for tools and fires. |
| `Quarrying` | Quarrying | `Crafting` | Crafts 24 | Gather stone for tools and learn to spot iron ore. |
| `Prospecting` | Prospecting | `Quarrying` | Stone 20 | Mine iron ore to build engines and find copper deposits. |
| `CopperMining` | Copper mining | `Prospecting` | Iron 16 | Extract native copper for engines and coils. |
| `Apothecary` | Herbal remedies | `Crafting` | Crafts 75 | Turn two food into medicine in the workshop. |
| `BatchCraft` | Batch work | `Crafting` | Crafts 110 | Gather or make basic goods in up to five batches per tap. |
| `Smithing` | Smithing | `Forestry`, `Quarrying` | Timber 35, Stone 12 | Make tools in the workshop using one unit each of timber and stone. |
| `Machining` | Engine assembly | `Engineering`, `CopperMining` | Tools 16, Copper 10 | Use 2 tools, 2 units of iron ore and 1 unit of native copper per engine. |
| `Stewardship` | Conservation | `Forestry`, `PersonalDevelopment` | Timber 25, Meals 12 | Spend one less calm per handmade batch. |

##### Self-care · 6 skills

| ID | Skill | Requires | Milestones | Effect |
|---|---|---|---|---|
| `PersonalDevelopment` | Self-care | — | Meals 8 | Walk, earn 20% more and recover more from meals and breaks. |
| `Reading` | Independent study | `PersonalDevelopment` | Walks 3 | Read for eight research points. |
| `Hearth` | Warm hearth | `Forestry` | Timber 12 | Burn timber to improve health and calm during breaks. |
| `Housing` | Housekeeping | `PersonalDevelopment`, `Handwork` | Handwork 240, Meals 15 | Move house, refill water and manage household supplies. |
| `Tailoring` | Tailoring | `Housing`, `Crafting` | Crafts 90 | Tailor work clothes for bonuses. |
| `Renovation` | Renovation | `Housing`, `Smithing` | Tools 12 | Build a permanent home improvement. |

##### Enterprise · 21 skills

| ID | Skill | Requires | Milestones | Effect |
|---|---|---|---|---|
| `Wholesale` | Wholesale | — | FoodSales 30 | Trade goods in bulk and sell workshop products by the unit or lot. |
| `Entrepreneur` | Enterprise | `Wholesale` | Sales 8, Turnover $100 | Open a district, build farms and mills, maintain and dispatch. |
| `LocalHiring` | Local hiring | `Entrepreneur` | Builds 1 | Hire or release a local worker at an individual site. |
| `Housebuilding` | Housebuilding | `Entrepreneur` | Shipments 2 | Build apartments for tenants, workers and rent. |
| `Roads` | Road building | `Entrepreneur` | Builds 1 | Pave roads and relocate facilities. |
| `Blueprints` | Blueprints | `Roads` | Builds 3, Construction $65 | Sketch and construct multiple sites together. |
| `Clinics` | Community clinics | `Entrepreneur`, `Apothecary` | Builds 1, Medicine 8 | Build clinics to produce medicine. |
| `Foundries` | Industrial forge | `Entrepreneur`, `Smithing` | Builds 2, Tools 10 | Open forges for mass tool production. |
| `Factories` | Engine works | `Foundries`, `Machining` | Shipments 5, Construction $400 | Build engine factories. |
| `Warehousing` | Warehousing | `Entrepreneur` | Shipments 3 | Build depots and vaults and set stock limits. |
| `Renovations` | Facility upgrades | `Entrepreneur` | Builds 2, Construction $30 | Upgrade a working facility. |
| `Rail` | Rail yards | `Roads`, `Warehousing` | Shipments 7, Construction $240 | Build rail yards and connect supply lines. |
| `Power` | Power network | `Engineering`, `Roads` | Builds 4, Construction $180 | Build turbines and substations. |
| `CityPlanning` | City planning | `Roads`, `Housebuilding`, `Government` | Shipments 6, Council 2 | Build parks and halls. Annex and fund boroughs. |
| `Campus` | Campus design | `CityPlanning`, `Science` | Builds 7, Studies 3 | Build colleges and offices. |
| `Charters` | City charters | `Entrepreneur` | Shipments 2 | Choose a city charter and fund landmarks. |
| `Wonders` | World wonders | `Charters`, `CityPlanning` | Shipments 12, Construction $800 | Fund metropolitan wonders. |
| `Exports` | Export routes | `Entrepreneur` | Shipments 4, Turnover $300 | Set automated sales with price floors. |
| `Fairs` | Trade fairs | `Exports`, `Negotiation` | Sales 32, Shipments 8 | Host fairs and fill tenders. |
| `Retail` | Retail stand | `Wholesale` | Sales 15, Turnover $200 | Set a stand price, reserve stock and offer crafted products. |
| `Neighbors` | Trade relations | `Wholesale` | Sales 5, Turnover $60 | Answer neighbors, settle invoices and trade with other players. |

##### Workshop trades · 12 skills

| ID | Skill | Requires | Milestones | Effect |
|---|---|---|---|---|
| `Engineering` | Workshop trades | `Smithing` | Tools 8 | Open the workshop bakery. Mill flour and bake bread to eat or sell. |
| `RecipePlanning` | Baking plans | `Engineering` | Batches 4 | Follow a step-by-step plan for one batch of bread or any other workshop recipe. |
| `BatchPlanning` | Multi-batch plans | `RecipePlanning` | Batches 12 | Plan up to ten batches of different products together and share ingredients across recipes. |
| `Laboratory` | Laboratory | `Engineering`, `Apothecary` | Batches 4, Medicine 6 | Make laboratory recipes. |
| `Textiles` | Textile mill | `Engineering` | Batches 3 | Process cotton, weave fabric and sew clothing. |
| `Metalwork` | Metalwork | `Engineering` | Batches 6, Tools 12 | Process ore, glass and precision parts. |
| `Printing` | Print shop | `Engineering`, `Science` | Batches 10, Studies 2 | Make paper, prints and cameras. |
| `Railshop` | Rail workshop | `Metalwork`, `Machining` | Batches 22, Tools 20 | Assemble electrical and mechanical equipment. |
| `Tooling` | Machine installation | `Metalwork`, `Entrepreneur` | Batches 15, Builds 3 | Install machines and equip city workshops. |
| `Artisan` | Artisan contracts | `Engineering` | Batches 8 | Choose a trade, tune equipment and fill commissions. |
| `Editions` | Signature collections | `Artisan`, `Retail` | Batches 18, Sales 25 | Launch, discount and archive branded goods. |
| `Auctions` | Auctioneer | `Engineering`, `Wholesale` | Batches 5, Sales 10 | List and close auctions. |

##### Research · 8 skills

| ID | Skill | Requires | Milestones | Effect |
|---|---|---|---|---|
| `Science` | Research | `Reading` | Readings 6 | Research technologies at the institute. |
| `ResearchPlan` | Study plans | `Science` | Studies 1 | Queue a chain of technologies. |
| `Publishing` | Publishing | `Science` | Studies 2 | Publish research as books. |
| `Patents` | Patent law | `Publishing`, `Neighbors` | Studies 5, Books 2 | License patents to neighboring firms. |
| `Trials` | Field trials | `Science`, `Engineering` | Studies 3, Batches 6 | Test prototypes to advance research. |
| `Teaching` | Teaching | `Publishing`, `Neighbors` | Studies 3, Books 1 | Teach neighbors and hire a tutor. |
| `Mentoring` | Mentoring | `Negotiation`, `Science` | Studies 6 | Choose a mastery track for each qualified career. |
| `Scholarships` | Scholarships | `Science` | Studies 4 | Choose institute perks. |

##### Management · 7 skills

| ID | Skill | Requires | Milestones | Effect |
|---|---|---|---|---|
| `Management` | Management | `Negotiation` | FreightShifts 80, Letters 1 | Register a company and assign a crew. |
| `Hiring` | Recruiting | `Management` | Assignments 1 | Hire company specialists. |
| `Benefits` | Employee benefits | `Hiring`, `PersonalDevelopment` | Assignments 5, Meals 16 | Offer benefits and share profits. |
| `Projects` | Public projects | `Hiring`, `Wholesale` | Assignments 3, Sales 12 | Bid for projects and supply materials. |
| `Staffing` | Factory staffing | `Management`, `LocalHiring` | Builds 2, Assignments 2 | Automate hiring, set wages and offer jobs to other founders. |
| `Automation` | Automation | `Staffing`, `Engineering` | Builds 4, Batches 12 | Automate, tend and upgrade production lines. |
| `Apprentices` | Workshop apprentices | `Hiring`, `Engineering` | Batches 9, Assignments 6 | Assign a workshop recipe to an apprentice. |

##### Savings · 9 skills

| ID | Skill | Requires | Milestones | Effect |
|---|---|---|---|---|
| `Investment` | Savings | `Wholesale` | Turnover $150 | Open deposits and buy bonds. |
| `Credit` | Credit | `Investment` | Banking 2 | Borrow from the bank and renew deposits. |
| `Equity` | Equities | `Investment` | Banking 4 | Trade shares in borough firms. |
| `Venture` | Venture capital | `Investment`, `Neighbors` | Banking 6, Turnover $300 | Back local firms and co-fund shared projects. |
| `Listing` | Public offering | `Equity`, `Management` | StockDeals 8, Assignments 4 | List your company and vote on policy. |
| `Directors` | Boardroom | `Equity`, `Negotiation` | StockDeals 6 | Set board directives and respond to disclosures. |
| `Options` | Options | `Equity`, `Trading` | Trades 12, StockDeals 2 | Buy calls and puts. |
| `Futures` | Futures | `Options`, `TradingAdvanced` | Trades 24, StockDeals 4 | Open and close futures contracts. |
| `Prediction` | Forecasting | `Investment`, `Science` | Studies 2, Banking 3 | Trade event predictions. |

##### Spot trading · 10 skills

| ID | Skill | Requires | Milestones | Effect |
|---|---|---|---|---|
| `Trading` | Spot trading | `Wholesale` | Sales 12 | Fund a brokerage account and place market orders. |
| `Journaling` | Trade journal | `Trading` | Trades 3 | Review your order history. |
| `LimitOrders` | Limit orders | `Trading` | Trades 6 | Leave orders at a chosen price. |
| `PriceAlerts` | Price alerts | `Journaling` | Trades 9 | Set alerts for price crossings. |
| `TradingAdvanced` | Advanced orders | `LimitOrders`, `Journaling` | Trades 15 | Set post-only or immediate-or-cancel limits, split orders, protect exits and buy more slots. |
| `TradingLeverage` | Margin trading | `TradingAdvanced`, `Investment` | Trades 30, Banking 3 | Borrow against capital to amplify exposure. |
| `LiquidationJournaling` | Liquidation journal | `TradingLeverage` | Trades 40, LeveragedTime 30 s | Review forced exits. |
| `RecurringOrders` | Recurring orders | `TradingAdvanced`, `Habits` | Trades 22 | Schedule repeated exchange orders. |
| `Barter` | Barter | `Trading` | Sales 18, Trades 5 | Swap cargo or trade directly at the desk. |
| `TradeDesk` | Standing instructions | `Barter`, `LimitOrders` | Sales 30, Trades 18 | Create and manage conditional goods orders. |

##### Public office · 8 skills

| ID | Skill | Requires | Milestones | Effect |
|---|---|---|---|---|
| `Government` | Public office | `Negotiation`, `Library` | LibraryShifts 40, Letters 1 | Run for office, hold public forums and call elections. |
| `Outreach` | Public outreach | `Government` | Council 1 | Lobby, sign agreements and fund blocs. |
| `Legislation` | Legislation | `Outreach` | Council 3 | Move laws and pass civic charters. |
| `Ordinances` | Ordinances | `Legislation`, `CityPlanning` | Shipments 10, Council 6 | Set borough ordinances. |
| `Treasury` | Treasury | `Government`, `Investment` | Council 4, Banking 5 | Issue money, restructure debt and sell bonds. |
| `Services` | Public services | `Legislation` | Council 8 | Create public jobs, commission services and enroll residents. |
| `Labor` | Labor relations | `Retail`, `Negotiation` | Sales 24 | Give relief, negotiate wages and settle strikes. |
| `Crisis` | Crisis response | `Government` | Council 2 | Choose how to respond to city events. |

See [skill data](../src/progression/data.ts), [learning and scheduling](../src/progression/interface.ts), [Career](../src/components/game/Career.tsx), [build ledger](../src/components/game/BuildLedger.tsx), [account metrics](../src/economy/account.ts), [pacing tests](../tests/learning-pace.test.ts) and [scheduling tests](../tests/progression-scheduling.test.ts).

### 2.5 Career invitations, honors and advanced practice

**Career focus.** A pending letter brings up the [career guide](../src/components/game/careerJourney.ts). Work, Career and City Hall also show it for a founder with several licenses, Negotiation, an invitation threshold met or a related skill to unlock. A single career with some invitation progress is visible in Career. After learning Professional honors, Career lists every licensed track and Work shows the focused one. A claimable honor or its missing skill appears even without that focus. Picking a license, answering a letter or choosing a practice path sets the focus. Without an explicit selection prefer the first pending invitation, then the first licensed path without an honor, then the first license. Preserve the choice across tabs and a challenge victory. Reset it on a new founder, a restored solo city or a change of room or seat. It is local interface state.

Display the sender, capped invitation progress and a route to the next action. Use fills for the Trading invitation and profitable closed positions for its honor. Show the check or partnership received after a reply. Continue advising toward the honor, with a shortcut to Training after replying and a library shift when study is needed and the founder can work. Opening Training or the Institute pins the selected path so a new letter cannot change the purchase. Show the chosen mastery once trained. The honor cards below retain their own counters.

| License | Guidance before the next achievement |
|---|---|
| Entrepreneurship | First shop, freight for the next tower stage, then stage funding |
| Trading | Check a recurring plan and resting orders before closing, buying, depositing or earning more cash |
| Handwork | Paid shifts or an active employment contract |
| Engineering | Parts for a radio, listing funds, an eligible product, then bids and auction close |
| Management | Name the company, book a dispatcher, then check active bookings |
| Investment | Existing certificate maturity, otherwise the largest affordable principal and 12-cycle due date |
| Science | Library prerequisites, a subject to research or a handbook to publish |
| Personal development | Restore low needs or maintain healthy waking cycles |
| Government | Chair access, ticket selection, hearings, countdown and voting |

**Letters.** Work displays the focused invitation when available, otherwise the first eligible unanswered letter in license order. With multiple offers the player can switch letters before replying. **Read and reply** opens Work and moves keyboard focus to the letter. Each reply requires Negotiation, the corresponding license and the current threshold. Existing accomplishments count. Choose once per career per generation. Each reply increments Letters, including the first reply required for both Management and Public office. Cash comes from employers and increases wages to date. Insufficient employer funds leave that decision open. Partnership grants the listed ongoing benefit. Either reply opens advanced practice. Honors have their own thresholds and require Professional honors, the license and the achievement. Use **Collect honor** on the time card to record each once.

| Path and sender | Invitation threshold | Check | Partnership | Honor threshold |
|---|---|---:|---|---|
| Entrepreneurship · Riverside Freight Co. | Tower stage 1 | $180 | +36 base storage per good | All 3 Exchange Tower stages |
| Trading · The Exchange Club | 4 fills | $32 | Exchange execution fee falls from 0.01% to 0.005% | 8 profitable closed positions |
| Handwork · Local 27 | 30 shifts | $25 | ×1.25 shift pay | 200 shifts |
| Engineering · Atlas Machine Works | 1 auction sale | $150 | ×1.5 Gathering and Materials yield | 12 successful auction sales across all lot types |
| Management · City Dispatch | 4 completed crew bookings | $55 | ×1.25 crew fee before rounding, excluding cost reimbursement | 24 completed crew bookings |
| Investment · Union Savings & Trust | $1 net investment income | $30 | Certificate interest rises from 20% to 30% | $100 net investment income |
| Science · Dr. Mae Bell | 1 published handbook | $75 | Base study on library shifts rises from 4 to 8 | 5 published handbooks |
| Personal development · Ruby's Diner | 16 healthy waking cycles | $35 | Automatically eat one food below 65 Food if stocked | 96 healthy waking cycles |
| Government · League of Neighborhoods | 1 election win | $40 | Begin each subsequent term with 3 favors instead of 2 | 3 election wins |

For Trading count a profitable round trip once when the position reaches zero or crosses to the opposite side. Include entry and exit fees and borrowing costs. Split a reversal's execution value and fee between its closed and newly opened portions. Exclude forced liquidation and require net profit above `1e−10`. For Investment count `max(0, floor(finance.income))` using realized local returns including losses. Unrealized price changes and Exchange gains are separate. A falling score can make an unanswered letter or unclaimed honor unavailable.

**Advanced practice.** Learn Mentoring and spend 60 study at Career → Training or in the graph for one of the following two mutually exclusive choices per answered career. Other careers retain their own choices. These choices do not require Institute access.

| Career | Specialist | Mentor |
|---|---|---|
| Entrepreneurship | **General contractor** multiplies base building price by 0.8 before rounding up. Applies to upgrades too | **Freight agent** adds 8 to each depot's per-good export rate before terminal multipliers |
| Trading | **Floor broker** reduces the shared barter cooldown from 4 to 2 cycles | **Market maker** halves the current execution fee, stacking with the partnership |
| Handwork | **Journeyman** multiplies regular shift pay by 1.5 before the coat addition | **Guild instructor** grants 3 base study per manually made Workshop batch |
| Engineering | **Master artisan** adds 20 grade points to manual and automated Workshop batches before the 150 cap | **Plant designer** adds 1 output to powered producing lots, including dynamo-powered lots |
| Management | **Personnel director** multiplies permanent specialist wages including Union dispatch surcharges by 0.7. Benefits and shop labor are separate | **Crew chief** reduces each new booking duration by 1 cycle |
| Investment | **Savings banker** adds 10 percentage points to certificate interest | **Equity analyst** multiplies total neighborhood dividends by 1.5, rounding down after Investment trusts |
| Science | **Editor** lowers publishing cost from 40 to 20 study per book | **Archivist** adds 8 base study per library shift after Apprenticeships |
| Personal development | **Mindful worker** restores 3 Calm after each regular shift | **Nutrition coach** halves natural Food and Health losses |
| Government | **Comptroller** raises the household collection target by $8 per hearing, limited by funds | **Campaign manager** raises the kept-pledge vote bonus from 7 to 13 points |

**Family choices.** In solo play outside Open City, collecting an honor exposes the next-generation action on the time card. Opening succession also attempts to collect the Entrepreneurship honor. Enter the child's name, trimmed, up to 24 characters. Select one honored license or start without one. If any books exist, pick one to pass down. Both selectors default to the first eligible entry. Inheriting a book teaches its subject immediately, even without prerequisites, and leaves it available to publish again in the new generation. Family album records the current founder, mode, family copy, Night Line ending, crest progress and up to 20 previous founders. **Save postcard** exports a 1600 × 900 PNG named `Capital-City-<seed>.png` with the current mode, founder, generation, revenue, wages, honor count, cycle, seed, deliveries, landmarks and medals.

See [career decisions](../src/economy/jobs.ts), [mastery choices](../src/components/game/Career.tsx), [family controls](../src/components/game/Family.tsx), [specialization tests](../tests/specialization.test.ts) and [Institute tests](../tests/academy.test.ts).

### 2.6 Study and the Institute

Study points are the learning currency for research, publishing and advanced practice. They accumulate before the Institute opens. Research unlocks the Institute. Learn Study plans for automatic research and Publishing to write handbooks. Store points in eighths without discarding fractions. For every study award use

```text
points gained = base × (1 + 0.5 × Observatory stage) × (House of Letters active ? 1.25 : 1)
```

| Source | Base points before this multiplier |
|---|---|
| Paid job | Shift formula in §2.1, plus the home's separate awards |
| Gathering or Materials | 2 per completed batch with Apprenticeships, otherwise 0 |
| Workshop | 3 per manual batch with Guild instructor |
| Read, public education, field trial | 8, 12, 60 respectively |
| Active Institute building | 2 per cycle, +1 with Night school and +1 with Distance learning |
| Research Campus ordinance | Per cycle, +3 per active Institute and +1 per active Pharmacy or Brokerage in that borough |
| Tutor | Pay $250 from the wallet to employers. +3 for the next 20 cycles, including the final one. Cannot overlap |
| Training stipend | +2 every fourth cycle while enabled |
| Expo bid, choice A | +15 on funding |
| Partner room | +2 per paid contractor batch with Apprenticeships. +15 to each contributor on fully funding Exchange Hall |

**Automatic study.** Use the three-branch list or graph to inspect any subject, its prerequisite chain, total remaining cost, next unlocks and estimated library shifts. The estimate is the positive study shortfall divided by the current library shift award, rounded up. Learn a ready subject immediately or choose one target. Build its ordered list backwards through the single prerequisite chain, stopping at the first known subject. Buy from the beginning until funds run short, immediately and again on each positive district study award. Replacing or canceling a plan retains learned subjects. Manual study removes that subject from the plan. Partner payroll and venture credits add directly to points without running this purchase loop. The skill queue checks milestones independently. Each technology learned advances Studies.

**All 27 research subjects** cost 4,149 points in total if purchased normally. An em dash marks a root. Each recipe named below lists its direct technology requirement. Fabrication also checks the technologies of every component recursively.

#### Public health

| Technology | Study | Prior ID | Effect or recipe access |
|---|---:|---|---|
| Refrigeration (`coldStorage`) | 28 | — | Stops food and medicine spoilage, raises Cold Vault capacity from 90 to 140 per good, gives Market gardens their heat bonus. Fruit preserves and fresh cream |
| Sanitation (`sanitation`) | 110 | `coldStorage` | +6 housing per Apartments, full home water delivery. First aid kits and cotton dressings |
| Urban planning (`zoning`) | 167 | `sanitation` | +2 prospective arrivals per borough every fourth cycle |
| Industrial chemistry (`chemistry`) | 120 | `coldStorage` | Solvent and hand soap |
| Glassmaking (`glassworks`) | 165 | `chemistry` | Sheet glass |
| Antibiotics (`antibiotics`) | 160 | `chemistry` | +1 medicine per Pharmacy batch. Field hospital kit |
| Agronomy (`agronomy`) | 84 | `coldStorage` | +1 food per Market garden batch. Berry shortcake |
| Public nutrition (`dietary`) | 150 | `agronomy` | Feed up to 10 tenants per food instead of 8. Boxed lunches |

#### Arts and letters

| Technology | Study | Prior ID | Effect or recipe access |
|---|---:|---|---|
| Apprenticeships (`apprentices`) | 36 | — | Doubles base library study. Adds 2 base study per paper or freight shift, partner batch and batch in Gathering or Materials |
| Printing press (`library`) | 80 | `apprentices` | Publish any known subject and exchange local handbooks |
| Investment trusts (`dividends`) | 180 | `library` | Multiply total local dividends by 1.5 and floor |
| Commercial printing (`printing`) | 150 | `library` | Paper rolls, printing ink, The City Weekly and street atlas |
| Book syndication (`syndication`) | 210 | `printing` | Raise base royalties from $14 to $24 per book. Photo albums |
| Distance learning (`correspondence`) | 140 | `library` | +2 study per library shift and +1 per active Institute each cycle |
| Textiles (`textiles`) | 72 | `apprentices` | Clothing refills last 32 uses. Spun yarn, duck canvas, quilted blanket and work overalls |
| Forestry (`forestry`) | 105 | `apprentices` | +1 timber per Sawmill batch |

#### Industry

| Technology | Study | Prior ID | Effect or recipe access |
|---|---:|---|---|
| Machine tools (`machining`) | 48 | — | +1 tool per Tool shop batch. Drive belts |
| Rail signals (`switchyard`) | 140 | `machining` | +3 units per good per depot per cycle. Allows rail beyond 192 blocks |
| Assembly lines (`assembly`) | 240 | `switchyard` | +1 engine per Motor works batch. Electric tram |
| Automatic controls (`automation`) | 320 | `assembly` | Enables machine shifts and automated Workshop production. Converting a lot still costs $150 and 2 engines |
| Industrial robotics (`robotics`) | 480 | `automation` | Enables automation, +2 output per machine batch and free service of 5 wear per cycle for eligible upgraded workshops. Assembly robot |
| Motor freight (`trucking`) | 100 | `machining` | +5 blocks per cycle to ground travel and 16-unit loads on ordinary 8-unit routes |
| Container freight (`containers`) | 192 | `trucking` | Raise per-good depot capacity from 72 to 120 |
| Electrical engineering (`electrics`) | 160 | `machining` | Copper coils and ticket machines |
| Electrical grids (`powerGrid`) | 200 | `electrics` | +1 more engine beside an active powered substation. Workshop dynamo and table radio |
| Metallurgy (`metallurgy`) | 132 | `machining` | Iron ingots |
| Precision machining (`precision`) | 180 | `metallurgy` | Precision gears, optical lenses, ball bearings, press camera and precision lathe |

For example, planning Industrial robotics from scratch spends 48 + 140 + 240 + 320 + 480 = **1,228**. Inheriting Assembly lines reduces that plan to 800. Building the robot still requires the separate technology paths for its components.

#### Field trials, books and licensing

Learn Field trials. Show a trial only once the founder knows every trade and technology needed to make its kit. Hide the section until a trial qualifies. Consume the entire kit to run the trial. All branches share an eight-cycle cooldown. Remove the inputs first, add 5 grade to each remaining nonempty lot in both affected trades up to 150, then grant 60 base study. The improvement applies to current stock only.

| Trial | Kit | Trades improved |
|---|---|---|
| Public health | 1 solvent, 1 sheet glass | Bakery and Laboratory |
| Arts and letters | 2 paper rolls, 1 printing ink | Textile mill and Print shop |
| Industry | 1 precision gear, 1 copper coil | Foundry and Rail works |

With Printing press, spend **40 study** per distinct known subject, or **20** with Editor. Publishing is immediate and includes Printing press itself. Every fourth cycle, after rent, employers pay one combined royalty of `book count × ($24 with Book syndication, otherwise $14) × (2 with Publishing house, otherwise 1)` if they can cover it. Books stay in print during every use below.

| Local seminar partner | Share this published subject | Learn immediately |
|---|---|---|
| Riverside · Keel & Co. Remedies | Agronomy | Antibiotics |
| Ironworks · Red Hook Tool & Die | Forestry | Precision machining |
| Uptown · Linden Greenhouses | Sanitation | Distance learning |
| Crown Heights · Sterling Motors | Assembly lines | Electrical grids |

Use **Exchange handbooks** when research and Printing press are unlocked and the active firm has made at least one unit. Show an exchange only after learning the subject the firm wants. Publish its handbook to enable the exchange. The received subject must be unknown. It bypasses prerequisites and costs no study. Increase the firm by one level up to 5, rebuild the current plan and spend available points. Reading another player's published book in a partner room instead requires normal Institute access and the immediate prerequisite. Transfer $1 per listed study point to the author, learn the subject and resume the plan.

**Patents.** In Neighbors, select a published book for an active firm. Assign one title per borough, replaceable at no charge. Multiple firms can license the same title. The firm's first license raises trust by 1 up to 4. Every fourth cycle after book royalties, each active license with at least $6 in firm cash above its reserved tender pool transfers $6 to the founder, adds 1 to firm stock and production, and caps any pending bid from that firm to its remaining unreserved cash. Skip an unfunded payment. Both ordinary book and patent payouts enter district revenue and undergo profit sharing, taxes and public-company payouts.

#### Revenue opportunities

Offer a choice when cumulative district revenue reaches **$250, $2,000, $12,500 and $60,000**, indexed by the number chosen. Regular shift wages and letter checks do not advance this counter. For each offer, remove prior picks from the ordered list below. Initialize a separate Mulberry32 stream with `city seed + 397 × number chosen`. Three times, remove the entry at `floor(sample × remaining count)` and display it. Pick one free, permanent city benefit. Unselected options may recur. A founder already past the next threshold can choose again immediately.

| Order | Opportunity | Effect |
|---:|---|---|
| 1 | Precision tools (`patent`) | +1 unit per level 3 production batch |
| 2 | Union dispatch (`union`) | Dispatcher tries every second cycle instead of every third. +$3 per permanent staff member per cycle before pay multipliers |
| 3 | Express service (`press`) | ×1.25 freight payout and 4 fewer cycles on newly generated timed freight orders |
| 4 | Storage easement (`survey`) | +50 base storage per good |
| 5 | Seed cooperative (`harvest`) | +1 food per Market garden batch |
| 6 | Night school (`nightSchool`) | +1 study per active Institute per cycle |
| 7 | Rail priority (`freight`) | +2 units per good per depot per cycle before terminal multipliers |
| 8 | Publishing house (`endowment`) | Double ordinary book royalties |

See [research data](../src/economy/knowledge.ts), [Institute controls](../src/components/game/Academy.tsx), [district settlement](../src/economy/district.ts), [study multipliers](../src/economy/campaign.ts), [patent controls](../src/components/game/Neighbors.tsx) and [patent and trial tests](../tests/quality-patents.test.ts).

## 3. Land, buildings and production

[Contents](#reading-guide) · [Map, permits and expansion](#31-map-permits-and-expansion) · [Construction catalog](#32-construction-catalog) · [Zoning and residents in apartments](#33-zoning-and-residents-in-apartments) · [Weather, reserves and spoilage](#34-weather-reserves-and-spoilage) · [Staffing, equipment and the batch calculation](#35-staffing-equipment-and-the-batch-calculation) · [Freight movement and storage](#36-freight-movement-and-storage) · [Freight orders, charters and the World’s Fair](#37-freight-orders-charters-and-the-worlds-fair)

The player turns a free, owner-operated producer into a supply network. **City** is where they choose sites, connect businesses and deliver freight. **Goods → Logistics** appears at two workshops. It lists sites by borough, workers, wages, trips, stock and connections, with filters for trouble and routes and a shortcut back to each lot. **Needs attention** flags vacancies, unpaid wages, strikes, depleted reserves, maintenance, blocked output, full storage and missing inputs without sufficient inbound freight. Paused and intentionally capped sites stay off this list. Three different inventories matter here. A parcel holds natural reserves, a workplace holds inputs and finished batches, and the founder holds goods available for immediate use.

### 3.1 Map, permits and expansion

[World addressing](../src/economy/world.ts) · [Terrain](../src/economy/terrain.ts) · [Boroughs](../src/economy/metropolis.ts) · [Camera](../src/ui-kit/mapCamera.ts) · [Map controls](../src/ui-kit/CityMap.tsx)

The map is a square of one trillion cells, with integer X and Y each from −499,976 through 500,023. Start at (12,11) in Riverside. The lines X = 24 and Y = 24 divide the **entire** world into four boroughs. Permits equal completed freight deliveries, or 48 in Open City, where every borough starts open. The city directory sells development rights for whole boroughs. Each additional borough adds 60 storage per good. All boroughs draw on one wallet and warehouse per founder.

| Borough in index order | Coordinates | Development rights | Local advantage |
|---|---|---|---|
| Riverside (`riverside`) | X < 24, Y < 24 | Free | Starting district and Exchange Tower |
| Ironworks (`foundry`) | X ≥ 24, Y < 24 | 4 deliveries and $350 | +1 Tool per Tool shop batch |
| Uptown (`uptown`) | X < 24, Y ≥ 24 | 9 deliveries and $1,800 | +1 Medicine per Pharmacy batch, base rent coefficient 2 |
| Crown Heights (`heights`) | X ≥ 24, Y ≥ 24 | 22 deliveries, the other three landmarks complete and $9,000 | +1 Engine per Motor works batch |

- The central 48 × 48 square starts at (0,0). Each borough core occupies 24 × 24 cells. Its IDs start at `576 × boroughIndex` and add `24 × localY + localX`. Display lot numbers 1–576. Outside, display coordinates and use ID `2304 + (y + 499976) × 1000000 + x + 499976`, excluding duplicate central addresses. A borough jump selects its offset + 276. Adjacency always uses the four cardinal neighbors, in left, right, up, down order. Distance is Manhattan distance.
- Project offsets from the local origin to `(100 × (dx − dy), 50 × (dx + dy))`. Round the origin to multiples of 16 cells for large coordinates and draw the visible diamond in increasing X+Y order. Start zoom at 1. For aspect ratio A use base width `W = max(1120,940A)`, view width `W / zoom`, zoom range `min(0.76,W / √(6000000A))` to 3.6. Drag at least 5 pixels to pan, pinch or wheel about the pointer to zoom, or use the overview. Arrow keys move the cursor, Enter/Space selects, +/− zoom by a factor of 1.3, Home resets. Jump to coordinates or save, rename and remove up to 16 places with trimmed names of 1–32 characters.
- Toggle **Land**, **Workers**, **Freight** or **Zoning**. Find a problem cycles through reserves below 25%, vacant jobs, full or waiting sites, or conflicted apartments respectively. The freight layer draws supply arrows and outbound quantities. Selecting a workplace opens its operator, buffers, destination, boosts, maintenance and management actions.

#### Reproducing terrain

A cell depends only on seed and coordinates. Use the following in order. All comparisons are strict except where specified. Let s be the world seed. The hash uses 32-bit multiplication, unsigned right shifts and unsigned final division. In this block `^` means XOR. `L` interpolates the two neighboring integer X samples in one row using the smoothstep weight `e(t) = t²(3−2t)`. `F` interpolates two such rows on Y with the same weight.

```text
C(s,x,y)
  n = s ^ imul(x,0x9e3779b1) ^ imul(y,0x85ebca77)
  n = imul(n ^ (n >>> 16),0x7feb352d)
  n = imul(n ^ (n >>> 15),0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296

rail(t) = t − 96 × round(t / 96)
dx = rail(x − 16), dy = rail(y − 11)
bend(s,t,c)
  a = e(clamp((abs(t − 23.5) − 25) / 144,0,1))
  return c + a × (51 × (L(s,t/100,1) − .5) + 13 × (L(s,t/36,2) − .5))
           + 4.2 × (L(s,t/14,3) − .5) + 1.6 × (L(s,t/6,4) − .5)
channel(s,t,c,r,k)
  b = bend(s,t,c)
  if abs(r) ≥ 18 return b
  d = bend(s,t−r,c) − k
  return b + (−1 if d < 0 else 1) × max(0,7−abs(d)) × e(1−abs(r)/18)
```

1. Place a freight station where dx = dy = 0. In each of the four cores, force another station at local (16,11), a civic square at (11,7), and meadow throughout local `[8,15] × [8,15]`.
2. In the belt `abs(y−21.8) ≤ 38` or `y ≥ 0 and abs(x−22.5) ≤ 38`, let `R = channel(s,x,21.8,dx,11)`. Place water if `abs(y−R) < 1.4 + 0.75 L(s,x/21,5)` or if `y ≥ R` and `abs(x−channel(s+397,y,22.5,dy,16)) < 1.35 + 0.6 L(s,y/28,6)`.
3. Compute `wild = e(min(1,max(0,abs(x−23.5)−24,abs(y−23.5)−18)/19,(dx²+dy²)/56))`. Relief is `0.73 F(s+71,x/49,y/45) + 0.27 F(s+73,x/13,y/14)`. Below `0.235 × wild` place water. With `rock = F(s+101,x/7,y/6)`, place a ridge when `relief + 0.17 × rock > 1.17 − 0.33 × wild`.
4. Let `soil = F(s+127,x/5,y/4)` and `stand = F(s+193,x/4,y/5)`. Choose iron deposit when rock > 0.77 and soil < 0.68, else fertile land when soil > 0.73, else woodland when `stand + 0.13 × soil > 0.73`, else meadow. These four terrain types accept development. Water, ridges, stations and civic squares stay reserved.

### 3.2 Construction catalog

[Construction rules and batch calculation](../src/economy/district.ts) · [Construction UI](../src/components/game/EconomyBody.tsx) · [Site management](../src/components/game/Workplace.tsx)

Choose a blueprint and tap an unoccupied site in an open borough, or select the site first. The Blueprints skill opens **Plan layout**, which stores a cross-borough draft. A plan also requires every building’s own skill. Tapping the same plan again erases it, and a different one replaces it. Undo removes the last site. Clear discards the draft. Build checks every site, permit and total cash before applying entries in order. Rival sites, roads and partner occupancy block building. Open City waives road, construction and level upgrade costs.

**Roads.** Learn Road building to pave a vacant site for $3 or remove an existing road without a refund. With Quarrying as well, select a vacant site outside Plan layout and choose **Pave road · 1 stone**. The `paveStone` command requires an open site without a road or building, consumes 1 Stone, records the transfer from wallet to land and places a normal road without charging cash. Disable the button below 1 Stone. Open City hides this option. Blueprints always use the cash price. Neither method advances Builds or Construction.

| Facility and ID | Permits | Base cost | Level 1 batch or ongoing function |
|---|---:|---:|---|
| Market garden `farm` | 0 | $32 | Crops → 3 Food, worth $9 |
| Sawmill `mill` | 0 | $36 | Trees → 2 Timber, worth $10 |
| Pharmacy `clinic` | 1 | $80 | 2 Food → 1 Medicine, $6 added value. Enables $6 private treatment |
| Tool shop `forge` | 2 | $125 | 2 Timber plus local ore → 1 Tool, $8 added value |
| Freight depot `depot` | 3 | $165 | Freight hub, export rules, +72 per good or +120 with Container freight |
| Cold Vault `vault` | 3 | $145 | +90 per good or +140 with Refrigeration, spoilage protection, +1 adjacent garden or pharmacy output |
| Apartments `homes` | 2 | $96 | Base 16 tenants, commute origin, rent and worker pool |
| City park `park` | 4 | $135 | +2 adjacent livability, buffers heavy industry, raises rent, protects adjacent gardens in heat |
| Union Hall `hall` | 4 | $160 | +2 adjacent livability. Any active hall adds 1 union influence every 12 cycles and reduces strike settlement from $8 to $5 |
| Windmill `turbine` | 5 | $270 | Powers adjacent workshops, starts relay chains and amplifies high winds |
| Institute `college` | 5 | $520 | +1 adjacent livability, 2 study per cycle (3 with Night school, +1 with Distance learning), $10 private tuition |
| Rail Switchyard `yard` | 5 | $260 | Road hub and train terminal, faster carts at adjacent workshops, +12% freight rewards per yard up to +36% |
| Power Substation `substation` | 6 | $140 | Relays power and boosts adjacent Tool shops and Motor works when energized |
| Motor works `works` | 7 | $480 | 2 Tools + 1 Medicine → 1 Engine, $32 added value |
| Brokerage `office` | 9 | $960 | Index-linked client fees per tenant every rent day |

Displayed batch value uses base output value less nominal inputs, before wages, travel, stock limits or price changes. Construction price is `ceil(base × Entrepreneurship specialist 0.80 × Patron crest 0.85 × Market Quarter 1.15)` with absent factors set to 1. Charge every building at the quoted price, including the first and all replacements. Sum every site in a layout at its own borough price. Open City alone waives these charges. All new plots start active at level 1, wear 0, no gear, no cap. Only the five producers upgrade, to levels 2 and 3. Each upgrade costs `2 × current level × current construction price`.

- **Pause** removes production, infrastructure effects and active building counts. It preserves stock, employment and routes. Pausing also clears a strike on that lot.
- **Move** is free. Pick another open, unplanned site or swap two of your buildings. Move stock, gear, wear, paid cost, strike and line endpoints with the workplace. Hired workers restart at home. A single staffed job moving across boroughs needs a free worker there. Check both resulting routes and the distance from each inbound cargo's current stop against the 192-block rail gate. Let freight finish its current leg before forwarding. Parcel reserves stay with the land.
- **Remove** attempts to refund `floor(0.65 × total paid for building and upgrades)`. Return gear and input/output buffers to stock, disconnect lines, clear affected commutes and divert incoming goods to storage. Capacity reductions leave stock intact. Installed machinery, express fees and maintenance have no salvage value.

### 3.3 Zoning and residents in apartments

[Zoning rules](../src/economy/zoning.ts) · [Borough policy controls](../src/components/game/EconomySidebar.tsx) · [Council modifiers](../src/economy/council.ts)

With Ordinances and four permits an open borough can hold one ordinance. Enacting or switching costs $120, free in Open City. Repeal is free. Apply locally except where noted.

| Ordinance | Effects |
|---|---|
| Industrial District `industry` | +1 output and −1 wear per batch, rent ×0.80 |
| Market Quarter `commerce` | Rent ×1.25, construction and upgrades ×1.15, citywide freight multiplier gains 0.08 per such borough |
| Garden Suburb `garden` | +2 livability, −1 wear on gardens and sawmills, −1 output on Tool shops and Motor works |
| Research Campus `campus` | Extra study every cycle from active buildings, +3 per Institute, +1 per Pharmacy or Brokerage |

Count active adjacent buildings. Each park or hall adds 2 livability, each Institute or water tile adds 1. Each Sawmill, Tool shop or Motor works subtracts 2, reduced to 1 if any adjacent park exists. Apply Garden Suburb. An active apartment and adjacent heavy industry both show conflict unless that apartment has a park. Vacant lots show potential livability. The **ideal** flag applies to positive residential livability, matching natural sites (vacant or matching producer), a garden or Pharmacy beside a vault, or a park, hall or Institute beside apartments.

Show status in priority order **conflict → grid → ideal → neutral**. The map score is `clamp(50 + location + 10 × grid + 10 × ideal, 0, 100)`. Use `8 × livability` for location on empty lots or apartments, −16 on other conflicting sites and 0 otherwise. Green Belt adds 1 to apartment livability for housing after the score is computed.

Every four cycles resolve boroughs in opening order. Apartment tenants are a population count, separate from the six named households.

1. Housing is the sum of `max(0, 16 + 6 × livability + 6 if Sanitation)` for active apartments. Prospective population is the smaller of housing and current population plus arrivals. Arrivals are 4 (8 with Housing finance policy) + 2 with Urban planning + [0,2,5] by immigration level + Main Street labor-market project count.
2. Require `ceil(prospective / 8)` Food, or divide by 10 with Public nutrition. Spend it and accept the prospective count if supplied. Otherwise spend none and set the count to `max(0, prospective − 10)`.
3. For each borough, rent is `floor(tenants × ordinance rent factor × (base + park + 0.45 × active brokerages × clamp(exchange mid,0.5,1.8)))`. Base is 2 in Uptown and 1 elsewhere, park is 0.25 if any park is active there. Pay the combined amount up to the households sector cash balance.

### 3.4 Weather, reserves and spoilage

[Weather calendar](../src/economy/weather.ts) · [Land stock](../src/economy/sources.ts) · [Seeded draws](../src/rng.ts)

Every 12 cycles all boroughs change sky together. One season contains four fronts. Let `i = floor(cycle/12)`, `b = floor(i/4)`. Use row `b mod 4` below and entry `(i + offset) mod 4`. Offset is zero in block 0, otherwise `floor(4 × first draw(seed + 7919b))`. Hard Winter forces winter and snow for cycles 0–35, then returns to the ordinary calendar at cycle 36. Show the next sky and `12 − cycle mod 12` cycles remaining.

| Season | Front sequence before rotation | Seasonal effect |
|---|---|---|
| Spring | Clear, showers, wind, showers | Crop and timber renewals ×1.25, rounded |
| Summer | Heat, showers, heat, clear | Possible heat-related Food losses |
| Fall | Wind, clear, wind, showers | Freight payouts ×1.10 |
| Winter | Snow, clear, snow, wind | Wholesale Timber ×1.12, families prioritize blankets |

Clear adds nothing. Showers give gardens +1 output. High winds give any producer directly beside a working Windmill +1. Heat gives a garden +1 if it has Refrigeration or an adjacent active park or vault. Snow gives pharmacies +1 and adds one cycle to off-road freight carts.

Each parcel stores separate crop, timber and iron records. A successful batch uses **one reserve unit per final output unit**, including bonuses. Start full at twice base renewal. For each row, variation is `floor(9 × C(seed + variation key,x,y))`, and offset is `floor(interval × C(seed + offset key,x,y))`, with the terrain hash from section 3.1.

| Source | Interval | Base renewal before variation | Variation / offset keys | Action when below full |
|---|---:|---|---|---|
| Garden crops | 6 | 32, +21 on fertile land or −9 on iron | 319 / 373 | Tend with 2 Food + 1 Timber |
| Sawmill trees | 9 | 34, +21 on woodland or −9 on iron | 353 / 373 | Tend with 2 Food + 1 Timber |
| Tool shop iron | 16 | 52 on iron or 32 elsewhere | 397 / 419 | Prospect with 1 Tool + 1 Timber |

Renew when `(cycle + offset) mod interval = 0`. Apply the season at each renewal, including while vacant. Tending or prospecting doubles the next three renewals after seasonal rounding, capped at capacity. No repeat until those three have elapsed. A site with insufficient reserves waits for a full batch.

Spoilage acts on shared storage within the founder's city. Every 10 cycles Food loses `max(0, ceil((floor(stock) − 12) × 0.04))`. Every 20 cycles Medicine uses 0.02. Apply modifiers to the rate before rounding. One active vault halves rates, two or Refrigeration stop all losses. In heat with no vault multiply Food's rate by 1.5. Any Observatory stage prevents Food spoilage during heat.

### 3.5 Staffing, equipment and the batch calculation

[Shift and inventory logic](../src/economy/logistics.ts) · [Output and wear](../src/economy/district.ts) · [Strike rules](../src/economy/residents.ts)

**City controls.** Preview the shift beside the batch value when placing a single producer. Selecting a working site shows the current shift, finished batches and any blockage. Tap the vacancy notice to inspect the first job in that borough. Learn **Local hiring** directly at the vacancy after building once, then choose **Hire**. Without apartments, workers commute from the local station. **Factory staffing** unlocks automatic recruitment and wage controls. Company specialists use **Recruiting** separately.

After the first shop, show progress toward **Apartments** beside construction. Open the skill checklist on tap. Count only manual freight deliveries. After two, offer **Learn Housebuilding** in place. Select the new apartment plan and a lot. Selecting an active block shows borough occupancy, workers available and food needed at the next rent date. See the [city walkthrough](../scripts/play-journey-balance.mjs).

Opening a producer creates an **owner** job if no other site has one. The owner needs no commute or wage. Further jobs are **vacant** until hired or automated. The hiring hall fills all eligible vacancies immediately when enabled, on new construction and before each logistics tick. Ending one employment disables automatic hiring. Local vacancies draw from

`max(0, 12 + floor(local tenants / 3) + 3 × immigration level + shared labor adjustment − locally hired jobs − public jobs)`.

Count signed workers even when away or paused, excluding named partner hires. Each worker goes home → commute → working → return → home. At arrival set the end to current cycle + 8. Produce on the arrival cycle through the following seven. Start the return on the end cycle or when paused. A returned worker can leave again immediately. For each journey use a closer active apartment if one beats the nearest terminal. A blocked shift runs down on schedule. Pay only completed batches.

| Operator or decision | Rule |
|---|---|
| Local hire | Base, Fair and Premium have bands 0, 1, 2. Choose at least the legal floor. Charge `$1 + $0.20 × max(band, wage code) + $0.05 × labor projects`. Raising a striking job above minimum clears the strike and adds 1 labor trust |
| Named partner | Charge the higher of agreed pay and statutory wage. Credit the worker's contract in cents |
| Install machinery | Spend $150 + 2 Engines at a producer. Requires Automatic controls, Industrial robotics, a hired company engineer, or a socketed robot there. Changes operator to machine and cancels worker trips and strike. Runs without wages or commutes |
| Local stock cap | Unlimited by default, or 20, 40, 80, 160. Stop replenishment and new production if warehouse units of this output are already at or above the cap. A final full batch can cross it. An outbound supply or partner route bypasses it |

**One equipment socket per producer.** Consume one fabricated item when fitted. Return displaced gear, using existing lot quality if stocked or 100 otherwise. A Drive belt adds 1 output. A Precision lathe adds 2 to Tool shops and Motor works, 1 elsewhere. A Ticket machine (`meter`) halves base wear gain. A Workshop dynamo powers this site only. An Assembly robot clears and prevents wear and permits installation of machinery. Removing the robot vacates a machine-operated job if global automation is unavailable.

**Power and streets.** An active Windmill energizes itself and cardinal neighbors. Every active substation within two blocks of a Windmill or another reached substation joins the grid and energizes the full two-block radius. Repeat until no new relay joins. Roads connected through cardinal road tiles to any station, active depot or active switchyard provide a separate freight bonus. A road usable for fast carts can be disconnected from all hubs.

**Output per eligible cycle.** Multiply base units and each input by level. Add the following once for each satisfied condition. Multiple neighbors of one qualifying type confer the same bonus as one. Evaluate active buildings even if their own batches are waiting.

| Source | Add to output |
|---|---|
| Land and layout | +1 for matching fertile garden, wooded Sawmill or iron Tool shop. +1 beside a connected road. +1 for an adjacent producer whose output satisfies any input, even without a route. +1 to a garden or Pharmacy beside a vault |
| Borough and weather | Apply the borough advantage, ordinance and current sky from sections 3.1–3.4. A completed Grand Observatory adds 1 to pharmacies and Motor works |
| Power | +1 if powered by the grid or socketed dynamo. If powered, add 1 each for Engineering mentor, Industrial Power Surge effect and Power Line venture. Tool shops and Motor works beside an energized active substation gain 1 more, plus another 1 for Motor works with Electrical grids |
| Equipment and operator | Apply socket bonus. +2 for machinery with Industrial robotics. A hired engineer gives +1 to all recipes requiring inputs |
| Research | +1 Food with Agronomy, Timber with Forestry, Medicine with Antibiotics, Tools with Machine tools, Engines with Assembly lines |
| Other | Manufacturer gives gardens and Sawmills +1. Seed cooperative gives Food +1. Precision tools gives level 3 producers +1 |

Subtract 1 if wear ≥70, floor the result at one unit, then add 1 for a hired worker actually on shift with 10% profit sharing. Require a complete recipe. The status check tests cap, wear ≥100, operator on site, strike, natural reserves, cash for wage, all inputs, space in the 24-unit output bin and, for local production, warehouse room for the entire batch, in that order. On success debit reserves, wage and inputs, increment batch count, add the output to the bin and credit both citywide and local production totals. Shipping can still drain existing output on a blocked attempt.

**Wear.** After production, each successful level 2 or 3 batch adds `max(0,(level−1) × k − health plan − ordinance protection)`, capped at 100. Use k = 1 with a Ticket machine and 2 otherwise. Each deduction is 1 when present. Industrial District protects all workshops, Garden Suburb only gardens and Sawmills. Level 1 and socketed robots are exempt. Industrial robotics repairs 5 wear each cycle for free. Otherwise a hired engineer repairs 5 per site each cycle, including idle sites. On multiples of ten this requires one Tool total, spent only if service occurs. At any positive wear, **Maintain** resets wear to 0 for 1 Tool if available, else $8.

### 3.6 Freight movement and storage

[Freight pathfinding, reservations and rail](../src/economy/logistics.ts) · [Rival accounts](../src/economy/neighbors.ts)

The following sequence makes travel time matter. A new shipment can only become usable on a later cycle, except for the owner sending unlinked output directly into storage.

1. Complete due trips, including transfers and forwarded cargo. Deposits into storage accept whatever whole units fit and retry the remainder next cycle. Reserve destination space against inbound quantities. Count goods moving to an explicit depot or directly to the warehouse together. Each input has its own 24-unit bin, separate from the 24-unit output bay.
2. Schedule rival commuters and purchases from rival suppliers. Then process player workplaces in stored key order. Advance shift state, skip paused and vacant workplaces, arrange replenishment, attempt a batch, and send output. Commuting shops may order supplies.
3. For each input without an explicit supplier or reserved partner import, check on-site stock plus inbound. Below two batches, dispatch enough from storage to reach three batches, limited by whole stock. Use the closest terminal as the warehouse access point unless an active depot is closer. A route replaces automatic replenishment for its good even if the supplier has run dry.
4. **Route output** connects one destination per producer to a compatible workshop, active or paused, a depot for storage, or a rival that buys this input. Multiple sources can feed a destination. Changing destinations retains express service. Disconnecting loses it. Partner exports or imports reserve their respective endpoints. Unlinked output defaults to storage. Dispatch up to 8 units, 16 with a paved path, long haul or Motor freight. Express doubles this, capped at 24. Bound by actual stock and unreserved destination space. Paused destinations wait. Owner-operated sites without an explicit line immediately deposit the amount that fits.

**Routing and time.** Search breadth-first from the source through streets to the destination. A path of at most 576 cells with only road interiors counts as paved, including a direct adjacent destination. Otherwise step toward X first unless the next tile is water and Y still differs, then step toward Y. Ferries can cross water. Travel cycles are `ceil(edges / speed)` with speed 14 paved or 5 off-road, +5 with Motor freight. Workers use this time unchanged. For carts add 1 off-road in snow, subtract 1 if either workshop endpoint adjoins an active switchyard, 1 on pavement under Transit Act, and 1 for an express line, minimum one cycle. Upgrade an existing line to express by automatically spending one Drive belt if stocked, otherwise $35.

**Rail.** Trips beyond 192 Manhattan blocks require Rail signals or Open City. Select the nearest grid station (round each axis to the closest in-world 96-cell repeat anchored at 16,11), replacing it with a strictly closer core station or active yard. First send a collection cart, then a train, then a delivery cart. The train takes `max(1, 2 + ceil(log₂(1 + station distance / 96)) − terminal bonus)` cycles where the bonus is 1 if any Transcontinental Terminal stage exists. Re-evaluate the destination station on arrival. Express affects cart legs only.

**Rival sites.** At settlement each active firm in an open borough adds at most one site per cycle until it has `ceil(level / 2)`. Pick the free, unplanned cell in its 24 × 24 core closest to local (17,11), breaking ties by lowest ID. Riverside opens pharmacies, Ironworks Tool shops, Uptown gardens and Crown Heights Motor works. Select their sites to buy output through a line, or route a producer to them to sell inputs. These supply contracts settle cash at departure and goods on arrival.

| Direction | Whole-dollar unit price | Per-cycle constraints |
|---|---|---|
| Buy from firm | `round(base output price × (1.18 − 0.05 × trust))`. With its Supply board directive multiply that quote by 0.85 and round again | At most 6 units, 12 express, bounded by firm stock, destination room and affordable units |
| Sell to firm | `round(base input price × (0.90 + 0.05 × trust))` | Same 6/12 limits, own output, 24 less firm raw stock and inbound to this site, and cash after reserving the firm's tender reward, bonus and outstanding invitation bid |

**Warehouse capacity per good.** Start at 48. Add 20 for Magnate, 50 for Storage easement, 36 for the Entrepreneurship partner deal, 60 per additional borough, depot and vault bonuses from section 3.2, 24 per Exchange Tower stage and 10 per Hospital win up to 10 wins. Multiply the sum by `1 + 0.25 × Central Reserve Vault stage` and floor. This limit applies separately to each item. Capacity checks distinguish warehouse stock, in-transit reservations and workshop bins.

**Reproduction check.** With seed 17, seven deliveries, $1,000, no skills and a neutral index, build a Sawmill at ID 274, Tool shop at 275 and Windmill at 276, then hire for the Tool shop. On cycle 1 the worker commutes. On cycle 2, the base Tool plus one adjacent supplier bonus and one power bonus put three Tools in transit. Pause the Windmill and advance once. Three arrive. Move the Sawmill to 298, breaking adjacency. The already dispatched two bring storage to five on cycle 4. See [district checks](../tests/district.test.ts) and [infrastructure checks](../tests/infrastructure-zoning.test.ts).

### 3.7 Freight orders, charters and the World’s Fair

[Freight desk and previews](../src/components/game/EconomySidebar.tsx) · [Contract generation and scoring](../src/economy/district.ts) · [Fair and freight tests](../tests/district.test.ts)

**First contracts.** In a non-builder game opening an owner-operated producer before any deliveries creates an untimed Union Station order for twice its nominal output (6 Food or 4 Timber), base reward $55. An unboosted owner-run starter fills this in two cycles. Dispatch consumes the entire manifest from the warehouse immediately. Product origin is irrelevant. Each destination has its own three-cycle truck turnaround and one open order. A truck can deliver again exactly on its return cycle. Require the freight fund to cover the full reward.

After a dispatch, keep untouched orders and fill missing slots up to `min(3, permits + 1)` in order **Union Station** (`orchard`), **West Side Yards** (`quarry`), **Pier 19** (`station`) with indices 0, 1 and 2. After the first delivery outside Rail Rush and Open City the first two yards request 12 Food for $60 and 8 Timber for $66, both untimed. Union Station asks for Timber if the owner's shop is a Sawmill, Food otherwise. The untouched tutorial order remains until filled. Open City opens with three generated contracts.

**Generate a timed manifest.** Let D be actual deliveries, X expired orders, c current cycle and j town index. Reset the Mulberry32 stream to `seed + c + 197D + 53X + 117j`. Use fresh draws U in [0,1) in this order.

1. Restrict the freight pool to unlocked building outputs in the order Food, Timber, Medicine, Tools, Engines. Minerals can be exported through depots but never appear in these contracts. Choose the favorite at `(j + D) mod pool size`. Use it if U < 0.5. Otherwise draw uniformly across the whole pool, including the favorite.
2. Quantity is `min(36, ceil((25 + 8 × min(D,24)) × (1+U) / base price))`. At D ≥ 4, if the good differs from the favorite, add `ceil(36 / favorite base price)` units of the favorite.
3. Lock the base reward at `ceil(base cargo value × (1.55 + 0.05 × min(10, prior deliveries here)))`. Due cycle is `c + 14 + min(10, Metro project wins) + floor(10U)`. Substitute 9 for 14 in Rail Rush and subtract 4 with Express service. At the beginning of the due cycle increment X, lower sentiment by 0.12 and regenerate the expired contract before dispatchers act.

**Settle a dispatch.** If the last dispatch was at most six cycles ago, increase streak up to 5, otherwise restart at 1. Pay `round(base reward × (1 + 0.10 × (streak − 1)) × freight multiplier)`. Add the manifest to regional freight supply, increment deliveries and that partner's history, add 0.20 sentiment and credit one Fair order. Clamp freight sentiment to [−0.60,0.60] after changes and multiply by 0.75 each cycle before new events. A hired Dispatcher takes the ready order with earliest due value, including 0, every third cycle or every second with Union dispatch.

Multiply together all applicable factors **at dispatch**. These include `1 + 0.08 × Market Quarters`, `1 + 0.15 × Transcontinental Terminal stage`, `1 + 0.12 × min(3, active switchyards)`, Champion crest 1.10, Regional Rail Delay 1.15 or 0.90 by choice, Canal venture 1.10, Public Transit Act 1.10, Express service 1.25 and fall 1.10.

**City Charter.** Learn City charters and choose once from two permits onward. Manufacturer gives +1 per garden and Sawmill batch and raises each limited auction cap from 3 to 4. Merchant multiplies wholesale sales and exports by 1.15, cuts Market Hall ads from $60 to $40 and changes rival selling discounts. Stockbroker ties wholesale prices to the Exchange and removes barter commission.

**World’s Fair.** With Exchange Tower complete, an active depot and at least one configured export route, open a 24-cycle Fair. Reset all three counters on entry. With `t = min(previous medals,8)` require **4 + t** new freight deliveries, **180 + 45t** newly produced map goods and **24 + 12t** depot exports. The closing cycle counts through automatic exports. Hitting all three closes the Fair immediately, awards a medal, records a headline and adds $50 to the next founding grant. Each medal adds 0.01 to Exchange order-flow bias up to 0.06 total. Otherwise record a miss and allow another attempt at the same targets.

## 4. Goods, fabrication and collections

[Contents](#reading-guide) · [Resources and basic production](#41-resources-and-basic-production) · [Wholesale and depot exports](#42-wholesale-and-depot-exports) · [Barter and the Trade Desk](#43-barter-and-the-trade-desk) · [Workshop recipe catalog](#44-workshop-recipe-catalog) · [Planning, quality, sales and automation](#45-planning-quality-sales-and-automation) · [Signature editions](#46-signature-editions) · [Market Hall consignments](#47-market-hall-consignments)

### 4.1 Resources and basic production

[Inventory](../src/economy/inventory.ts) · [Gathering and Materials controls](../src/components/game/Career.tsx) · [Batch action](../src/routes/game/createGame.ts) · [Skill parameters](../src/economy/crafting.ts) · [Random sampling](../src/distributions.ts)

**Money** pays for purchases and projects and can move to the separate brokerage account. The eight physical goods below start at zero in personal storage. The wholesale yard starts at its target for each good. Use table order for prices, demand, exports and trade history.

**Market access.** In Goods, Wholesale unlocks buying and selling. Each of the first five goods enters the market at its producer’s permit threshold, even if the player owns no producer. Learning a gathering skill also makes its raw good available. Workshop trades (`Engineering`), Spot trading (`Trading`) or Management opens the entire list. Importing minerals can supply a recipe but grants no extraction credit. The inputs below apply to manual attempts.

| Good | Base price | Yard target | Permits or skill | Manual inputs | Demand headline |
|---|---:|---:|---|---|---|
| Food | $3 | 210 | 0 | Draw on common gardens | Ballpark opening |
| Timber (`Commodities`) | $5 | 180 | 0 | Draw on common forest | Bridge repairs |
| Medicine | $12 | 110 | 1 | 2 Food | Hospital supply drive |
| Tools | $18 | 95 | 2 | 1 Timber + 1 Stone | Subway expansion |
| Engines | $80 | 60 | 7 | 2 Tools + 2 Iron ore + 1 Native copper | Fleet renewal |
| Stone | $2 | 160 | Quarrying | Draw on the quarry | Stonework for the quay |
| Iron ore (`Iron`) | $7 | 120 | Prospecting | Draw on the iron vein | Steel mill expansion |
| Native copper (`Copper`) | $9 | 90 | Copper mining | Draw on the copper vein | Grid rewiring |

**Crafting → Gathering** starts with Food. Learn Quarrying after 24 successful basic batches and Forestry after 40. Quarry 20 batches of Stone to learn Prospecting, then mine 16 batches of Iron ore to learn Copper mining. Each action displays the whole amount still available at its source. Both starting livelihoods allow one-unit Food sales. After 30 such sales learn Wholesale to open general trading. It also enables selling one unit of an unlocked good directly from its gathering or workshop card.

**Crafting → Workshop** appears when the founder learns Herbal remedies (Medicine) or Smithing (Tools). Smithing needs both Forestry and Quarrying, 35 Timber batches and 12 Stone batches. Initially the Workshop shows only the learned basic recipes. Make eight batches of Tools and learn Workshop trades to add the trade selector. Basic recipes now sit under **Materials**. Engine assembly needs Workshop trades, Copper mining, 16 Tools batches and 10 Native copper batches. Spent or sold goods still count toward these milestones.

**Industrial production.** The [building recipes](#32-construction-catalog) use the local freight network. Tool shops consume 2 Timber and draw on their parcel’s ore reserve. Motor works consume 2 Tools and 1 Medicine. These industrial batches leave the founder’s manual activity counters unchanged.

**Batch work** enables up to five consecutive attempts per tap for these eight basic goods. Each successful attempt advances Crafts and any matching resource counter. Each immediate attempt requires room for a positive amount, all ingredients, a nonempty common reserve for raw goods and 3 Calm. Self-care reduces the cost to 2 and Conservation to 1. Grant 2 base study points with Apprenticeships and zero otherwise. Consume the full inputs even when storage caps the result. Draw the following **fractional** output for each attempt, then charge Calm.

- Compute `Z = sqrt(−2 ln(1−U₁)) × cos(2πU₂)`. Per-resource quality parameters start at 1 and 0.1. The lognormal sampler treats them as median and log volatility, yielding `exp(0.1Z)`.
- Multiply by the lowest-meter pay factor (0.50 below 35, 0.80 below 70, 1 below 90, 1.10 otherwise), by 1.5 for an Engineering partnership and by 1.5 for Handwork Proficiency. Add 1 for an equipped Home Workbench. Cap at free space and, for raw goods, remaining common supply.
- Take the exact fractional yield from the shared source when gathering. An empty source suspends gathering until it recovers. Common reserves are shared among founders and the regional yard, independently of [parcel reserves](#34-weather-reserves-and-spoilage). Every fourth cycle before the yard refills, restore the following amounts up to capacity.

| Source | Good | Starting stock and capacity | Renewal per market day |
|---|---|---:|---:|
| Allotment | Food | 600 | 38 |
| Woodlot | Timber | 480 | 26 |
| Quarry | Stone | 400 | 22 |
| Iron vein | Iron ore | 300 | 16 |
| Copper vein | Native copper | 200 | 10 |

### 4.2 Wholesale and depot exports

[Wholesale screen](../src/components/game/Goods.tsx) · [Prices and settlement](../src/economy/district.ts) · [Scarcity](../src/economy/circulation.ts) · [Regional restocking](../src/economy/residents.ts)

**Goods → Wholesale** displays the highlighted demand, stock, space, yard depth, inbound and delayed loads, spoilage forecast and cash activity. Buy or sell 1 or a custom whole lot (default 5, range 2 to capacity, shortcut L). Open the price trace to load the corresponding sale ticket. Activity shows the most recent five entries, expandable to 30. A manual trade requires the full lot, space, seller stock and buyer funds.

**Workshop goods.** With Workshop trades and Wholesale, list each known product in stock below the basic goods. Show units, grade, demand and the [workshop price](#45-planning-quality-sales-and-automation). Sell one unit, the selected lot size if smaller than stock, or the entire lot. Omit duplicate choices. These sales use the workshop quote for every unit. The following yard calculation applies to the eight basic goods.

**Quote the entire lot.** Freeze all factors except pressure at the start of the quote. Multiply base price by each applicable common factor.

| Factor | Calculation |
|---|---|
| Yard | Let d = actual yard stock / target. Scarcity = `clamp(0.55 × (clamp(d,0.7,1.3) − d), −0.15, 0.55)`. Factor = `(1 + scarcity + min(0.25, 0.04 × current shortage)) × (1 + min(0.30, printed dollars / 4000))` |
| Council | Buying uses `1 + 0.10 × exchange law level`. Selling uses `1 + 0.08 × level + 0.05 if Trade mission + 0.03 × Industry projects + 0.08 if Tariff Shield` |
| Neighbor | `1 + firm flow for this good + sum(0.03 × trust + 0.25 if festival)` over firms requesting it |
| Demand | Filter the goods table to unlocked goods, preserving order. Apply ×1.65 to the good at index `(seed + floor(cycle/12)) mod unlocked count` in that list. Use its matching headline. Learning a new skill can change the active good mid-period |
| Season and story | Timber ×1.12 in winter. The Night Line's final Local choice gives Food ×1.15, Express gives Tools ×1.15 |
| Events and charter | Medicine ×1.20 under flu relief. Stockbroker multiplies all prices by `1.12 × clamp(Exchange mid,0.85,1.30)` |

For each unit calculate `round(100 × max(1, adjusted base × (1 + pressure)) × side multiplier)` in cents. Buying uses 1.45, reduced to 1.26 by a hired Agent. Selling multiplies any applicable Merchant 1.15, completed Central Reserve Vault 1.15, flu market-rate Medicine 1.30, Regional Trade Exposition effect 1.12 and Exchange Hall venture 1.08. Each executed unit moves this good's pressure +0.012 for purchases or −0.012 for sales, clamped to [−0.60,0.30]. Sum the rounded cents. Commit the new pressure and exchange goods and cash only on settlement. Pressure starts at zero and decays by ×0.90 each cycle. Revenue is gross before sharing, taxation and shareholder payments.

**Automatic export.** With Export routes and an active freight depot, set a nonnegative whole reserve (default 12) and a minimum unit sale price (default $0) for each desired good, including all three minerals. Apply changes or stop that route. Every cycle after automatic freight dispatch, offer up to `min(floor(stock − reserve), active depots × rate)` per good in table order. Stop the lot before the first unit below the floor. Require the yard to afford the accepted portion. Credit actual exported units toward city exports and Fair progress. An inactive depot gives no throughput and existing rules persist.

Per-depot rate is 4 + 3 for Freight finance policy + up to 10 Bridge wins + 3 for Rail signals + 8 for Entrepreneurship mentor + 2 for Rail priority. Double the sum with a complete Transcontinental Terminal.

### 4.3 Barter and the Trade Desk

[Barter](../src/economy/auction.ts) · [Standing orders](../src/economy/tradeDesk.ts) · [Ticket and presets](../src/components/game/TradeDesk.tsx) · [Priority tests](../tests/trade-desk.test.ts)

**Goods on a phone.** Keep one row of unlocked views at the top of the Goods panel as the player scrolls. Bulk opens Wholesale, People opens Residents, Trade opens the Trade desk, Routes opens Logistics and Hall opens Market Hall. A tab change returns to the start of the selected view. Tapping a commodity’s quote opens its sale history in the Trade desk with the commodity selected. This action never submits an order.

Barter enables spot exchanges in **Goods → Trade desk**. Learn Standing instructions to automate tickets. Choose two different assets from cash and eight goods, giving 72 directed pairs. A spot ticket settles immediately. Compare lots of 1, 3, 5 and 10 to load size and total limit. Ticket size is 1–10 whole units of the received good, or of the good sold for cash.

- Cash trades use the wholesale curve. For barter both assets are goods. Calculate `V = round(100 × yard factor × base price × (1 + pressure) × neighbor factor)` for each. Give `ceil(units requested × V(receive) / V(give) × commission factor)` units. Commission factor is 1.10 or 1 for Stockbroker. Check both inventories and storage. Exchange stock with the yard without changing cash or pressure. The Market Hall barter counter shares the same cooldown across every pair, 4 cycles or 2 with Trading specialist.
- Keep 48 closes containing each good's one-unit bid, ask and V in cents plus the commission factor. Each trace uses earlier cycles and the current live quote. Show change relative to the oldest point. The barter trace uses the rate before whole-unit rounding. Once three earlier closes exist, **fresh high** and **fresh low** require strictly clearing the previous 12 closes or all available if fewer.
- Queue at most 6 standing orders. Set a positive total limit, a reserve in the asset given, trigger, watched good, threshold, 1–50 fills, 1–60 cycles between fills and 1–600 cycles of lifetime. Amounts top out at 1,000,000. Cash limits and reserves use cents, goods whole units. A new ticket defaults to buying 1 Food at the current quote, always eligible, no reserve, one fill, interval 1 and lifetime 20.
- Evaluate in list order starting next cycle, after auction bids. Fill **at most one** qualifying order per cycle. Test signal, gross minimum proceeds for sales or maximum total payment otherwise, yard funding or supply, cooldown, stock, capacity and remaining reserve. A missed condition leaves the ticket eligible to retry. Decrement fills on success, rescheduling from that cycle. An order may fill on its expiry cycle. Expire any remainder, even when paused. Move to first, pause/resume, cancel, or edit and replace in place to restart timing and fill count. Retain the latest 12 spot, fill, cancel and expiry receipts, reporting cash received after deductions.

The ten triggers are Always, stock ≤ threshold, stock ≥ threshold, watched good in demand, unit bid ≥ threshold, unit ask ≤ threshold, freight index ≥ threshold, index ≤ threshold, pair fresh high and pair fresh low. Round the index to four decimal places before comparison.

| Ticket template | Pair and size | Trigger | Keep | Fills / interval / lifetime |
|---|---|---|---:|---|
| Dip buyer | Buy 1 Timber | Ask ≤ 95% of current ask floored to cents, minimum $0.01. Use that as limit | $25 | 6 / 4 / 60 |
| Demand scalper | Sell 1 of the currently featured good | That same good is in demand | 6 | 5 / 2 / 48 |
| Surplus liquidator | Sell 5 Food | Food ≥36 | 24 | 8 / 3 / 72 |
| Food-for-Timber barter | Give Food to receive 2 Timber | Food ≥28 | 18 | 5 / 4 / 60 |
| Empty-queue example | Buy 2 Food | Food ≤3 | $2 | 5 / 2 / 40 |

These controls prepare an editable ticket. Except for Dip buyer, start with the live lot total as the limit. The player still places the order.

### 4.4 Workshop recipe catalog

[All recipes and workshop rules](../src/economy/fabrication.ts) · [Batch planner](../src/components/game/Fabrication.tsx) · [Names](../src/i18n/game/fabrication.ts) · [Balance checks](../tests/economy-balance.test.ts)

**Crafting → Workshop → Bakery** opens with the Workshop trades skill. Start with Milled flour and Bakery loaves. Learn the other trades separately. Pick a product to make a whole batch instantly with no clock or Calm cost.

**Recipe discovery.** Show a product only when the founder knows the trade skills and technologies for the product and every ingredient, even if a part is already stocked. Apply this rule to recipe cards, wholesale listings, guild orders, signature editions, retail catalogs and field trials. When a trade has a recipe missing only research, the question mark beside the rank points to Research in Career. With Research learned, suggest the first outstanding Institute subject on the path to the first such recipe. Keep the product name hidden.

The table lists direct technology IDs from chapter 2. Capitalized inputs are warehouse goods. Lowercase IDs refer to other product rows. Amounts are for one batch. Base prices are dollars **per output unit** at grade 100 before premiums. Row order sets the demand rotation and the search order for ingredients. Every product can be sold as a lot. **Also used for** lists the direct recipes that consume it and its special uses. Supply means a personal consumable in After hours. Retail means a resident can buy it. A bench upgrade affects the whole Workshop. Site gear affects one producer.

#### Bakery (bakery)

| Product | Inputs | Yield | Base | Technology | Also used for |
|---|---|---:|---:|---|---|
| Milled flour (`flour`) | 3 Food | 2 | $6 | — | `bread`, `preserves`, `cake` |
| Bakery loaves (`bread`) | 1 Food + 1 flour | 2 | $6 | — | `packedLunch`, Supply, Retail, Guild order, Edition |
| Fruit preserves (`preserves`) | 4 Food + 1 Timber + 1 flour | 3 | $13 | `coldStorage` | `cake`, `packedLunch`, Supply, Retail, Guild order |
| Fresh cream (`cream`) | 4 Food | 3 | $6 | `coldStorage` | `cake` |
| Berry shortcake (`cake`) | 2 flour + 1 cream + 1 preserves | 2 | $27 | `agronomy` | Supply, Retail, Edition |
| Boxed lunches (`packedLunch`) | 2 bread + 1 preserves + 1 paper | 2 | $24 | `dietary` | Supply, Retail |

#### Laboratory (laboratory)

| Product | Inputs | Yield | Base | Technology | Also used for |
|---|---|---:|---:|---|---|
| Dried herbs (`herbs`) | 3 Food | 3 | $4 | — | `solvent`, `soap`, `remedy`, `dressing`, `ink`, Guild order |
| Solvent (`solvent`) | 1 Medicine + 1 Timber + 1 herbs | 2 | $14 | `chemistry` | `soap`, `remedy`, `lens`, `bearing`, Field trial |
| Hand soap (`soap`) | 2 Food + 1 herbs + 1 solvent | 3 | $13 | `chemistry` | Supply, Retail, Guild order |
| First aid kits (`remedy`) | 3 Medicine + 2 herbs + 2 solvent | 2 | $59 | `sanitation` | `fieldKit`, Supply, Edition |
| Cotton dressings (`dressing`) | 1 Medicine + 1 yarn + 2 herbs | 3 | $16 | `sanitation` | `fieldKit`, Supply, Guild order |
| Field hospital kit (`fieldKit`) | 2 Medicine + 1 remedy + 2 dressing + 1 canvas + 1 glass | 1 | $224 | `antibiotics` | Supply, Retail, Guild order |

#### Textile mill (mill)

| Product | Inputs | Yield | Base | Technology | Also used for |
|---|---|---:|---:|---|---|
| Raw cotton (`cotton`) | 3 Food + 1 Timber | 4 | $5 | — | `yarn` |
| Spun yarn (`yarn`) | 2 cotton | 3 | $4 | `textiles` | `dressing`, `canvas`, `blanket`, `overalls` |
| Duck canvas (`canvas`) | 3 yarn | 2 | $8 | `textiles` | `fieldKit`, `blanket`, `overalls`, `belt`, `atlas`, `photobook`, `radio` |
| Quilted blanket (`blanket`) | 3 yarn + 1 canvas | 1 | $29 | `textiles` | Supply, Retail, Guild order, Edition |
| Work overalls (`overalls`) | 2 canvas + 1 yarn + 1 plate | 1 | $52 | `textiles` | Guild order, Bench upgrade |
| Drive belts (`belt`) | 2 canvas + 1 ingot | 2 | $26 | `machining` | `lathe`, Site gear, Express line |

#### Foundry (foundry)

| Product | Inputs | Yield | Base | Technology | Also used for |
|---|---|---:|---:|---|---|
| Iron concentrate (`ore`) | 3 Iron ore | 4 | $8 | — | `ingot` |
| Silica sand (`sand`) | 4 Stone + 1 Food | 3 | $5 | — | `glass` |
| Charcoal (`charcoal`) | 3 Timber | 3 | $7 | — | `ingot`, `glass`, `ink` |
| Iron ingots (`ingot`) | 3 ore + 1 charcoal | 2 | $23 | `metallurgy` | `belt`, `gear`, `bearing` |
| Sheet glass (`glass`) | 2 sand + 1 charcoal | 2 | $13 | `glassworks` | `fieldKit`, `lens`, `radio`, Field trial |
| Precision gears (`gear`) | 1 ingot + 1 plate | 2 | $29 | `precision` | `bearing`, `camera`, `dynamo`, Field trial |
| Optical lenses (`lens`) | 2 glass + 1 solvent | 2 | $35 | `precision` | `camera`, `robot`, Edition |
| Ball bearings (`bearing`) | 2 gear + 1 solvent + 1 ingot | 2 | $69 | `precision` | `dynamo`, `lathe`, `robot` |

#### Print shop (printingHouse)

| Product | Inputs | Yield | Base | Technology | Also used for |
|---|---|---:|---:|---|---|
| Wood pulp (`pulp`) | 2 Timber + 1 Food | 3 | $6 | — | `paper` |
| Paper rolls (`paper`) | 2 pulp | 3 | $6 | `printing` | `packedLunch`, `weekly`, `atlas`, `photobook`, Field trial |
| Printing ink (`ink`) | 1 herbs + 1 charcoal | 3 | $6 | `printing` | `weekly`, `atlas`, `photobook`, Field trial |
| The City Weekly (`weekly`) | 2 paper + 1 ink | 2 | $10 | `printing` | Supply, Retail, Guild order, Edition |
| Street atlas (`atlas`) | 3 paper + 2 ink + 1 canvas | 1 | $48 | `printing` | Retail, Guild order, Edition, Bench upgrade |
| Press camera (`camera`) | 2 lens + 1 gear + 2 plate | 1 | $194 | `precision` | `photobook`, Retail, Edition |
| Photo albums (`photobook`) | 3 paper + 2 ink + 1 camera + 1 canvas | 4 | $62 | `syndication` | Supply, Retail, Guild order |

#### Rail works (railshop)

| Product | Inputs | Yield | Base | Technology | Also used for |
|---|---|---:|---:|---|---|
| Steel plate (`plate`) | 4 Iron ore + 1 Timber | 3 | $16 | — | `overalls`, `gear`, `camera`, `coil`, `meter`, `tram`, `lathe` |
| Copper coils (`coil`) | 4 Native copper + 2 plate | 2 | $46 | `electrics` | `meter`, `tram`, `dynamo`, `radio`, Field trial |
| Ticket machine (`meter`) | 2 Tools + 1 coil + 2 plate | 1 | $170 | `electrics` | `tram`, `radio`, `robot`, Guild order, Site gear |
| Electric tram (`tram`) | 4 Engines + 5 Tools + 2 meter + 2 coil + 3 plate | 1 | $1,580 | `assembly` | Guild order, Edition, Bench upgrade |
| Workshop dynamo (`dynamo`) | 1 Engine + 2 coil + 2 gear + 1 bearing | 1 | $425 | `powerGrid` | `robot`, Bench upgrade, Site gear |
| Precision lathe (`lathe`) | 1 Engine + 2 bearing + 3 plate + 1 belt | 1 | $470 | `precision` | Bench upgrade, Site gear |
| Table radio (`radio`) | 1 coil + 1 glass + 1 meter + 1 canvas | 1 | $335 | `powerGrid` | Retail, Guild order, Edition |
| Assembly robot (`robot`) | 2 Engines + 1 dynamo + 3 bearing + 2 lens + 2 meter | 1 | $1,830 | `robotics` | Guild order, Bench upgrade, Site gear |

### 4.5 Planning, quality, sales and automation

**Baking plans.** After four successful manual trade batches, learn Baking plans to reveal **Plan** on every known recipe. Until Multi-batch plans, choosing a recipe replaces the current project with one batch. Fix the stock target at the initial units on hand plus one batch yield. A bread plan starting with two loaves therefore finishes at four.

**Multi-batch plans.** At 12 cumulative manual trade batches, learn Multi-batch plans to add recipes across trades and adjust quantities with + and −. For each product, record its stock when first added and target `initial + batches × yield` units. Remove a line at zero batches and close the plan when the last line disappears. Allow up to ten requested batches in total. Extra steps to make ingredients do not count toward the cap. Block additions that exceed the product’s storage limit.

**Resolve the steps.** Recalculate from live stock after every change. Visit targets in descending recipe depth, breaking ties in catalog order. Depth is one plus the maximum depth of a fabricated part, or one for a recipe with only raw inputs. This lets bread consume flour before refilling a nearly full flour shelf. Reserve stock once across the whole plan. For each shortfall, plan `ceil(shortfall / yield)` batches, recursively reserving parts in catalog order, then adding raw costs and appending the batch step. Carry surplus into later steps. Planning itself consumes nothing.

**Make next** crafts one batch per press. Show the remaining raw costs and step count, the next batch and up to three following steps. Disable the action if the next batch cannot be made and show the shortage or storage limit. Each successful step counts toward Batches, including intermediate recipes. On completion, **Repeat plan** keeps the quantities and sets new baselines from current stock if all new targets fit. Switching tabs preserves the draft. Closing it, changing city or multiplayer seat, or reloading clears it.

**Fixed targets.** Guild orders and edition preparation replace the draft with the exact units requested, counting existing stock. These targets have no quantity controls or repeat action. A guild order shows required stock and payment with Artisan contracts. Guided steps require Baking plans. Preparing an edition through the planner requires Multi-batch plans.

Each product stores whole units, a pooled grade and a lifetime batch counter. Its own limit equals warehouse capacity plus 60 if a tram is installed. Require space for the entire yield. Compute the grade before consuming inputs or counting this batch. The ingredient mean weights each distinct fabricated part once, ignoring quantities and raw goods. Use 100 when there are no parts.

| Calculation | Rule |
|---|---|
| Trade rank | Start Apprentice. At 12 batches in the trade become Journeyman (`skilled`). Master needs 24 batches and at least three distinct designs ever made in that trade |
| Permanent specialty | At 8 batches choose one qualifying trade for +15 handmade grade. Only one choice |
| Tune the bench | Fit tools three times for 2, 4, then 6 Tools. Each level gives +5 handmade grade |
| Shared grade bonuses | +20 for Engineering specialist, +8 with Training stipend |
| Handmade grade | `min(150, round(85 + shared bonuses + 5 if overalls + (ingredient mean − 100)/2 + 5 × tool level + min(25, prior trade batches) + specialty bonus))` |
| Automatic grade | `min(150, 100 + shared bonuses + 15 if Master + 10 if lathe installed)` |
| Lot grade | `round((old units × old grade + yield × batch grade) / new total units)`. Increment product batches by one. Handwork mentor grants 3 base study per manual batch |
| Regular price | `round(base × grade / 100 × (1 + rank premium + 0.02 × loyalty + 0.10 if atlas + 0.35 if in demand))`. Rank premiums are 0, 0.10 and 0.20. With no stock preview handmade grade |
| Demand and margin | Hot product is row `floor(cycle / 12) mod 41`, counting from 0. Raw batch cost is direct base-priced goods plus each part's recursive raw cost × quantity / part yield. Display `gain = regular price × yield − raw cost` and `gain / raw cost` |

**Cost checks.** Three units of Iron ore at $7 each produce four units of Iron concentrate for $21 per batch. A Steel plate batch costs `4 × $7 + $5 = $33`, or $11 per plate. A Copper coils batch costs `4 × $9 + 2 × $11 = $58`. The [balance tests](../tests/economy-balance.test.ts) also expect $17.375 for a batch of Drive belts and $675 for an Electric tram. Retain the fractional costs until display.

For example, start with 4 Food, no upgrades and no experience. Make flour to obtain 2 units at grade 85. Make bread using 1 flour and the remaining Food. Its grade is `round(85 + 1 + (85 − 100)/2) = 79`. One flour and two loaves remain. A loaf can restore up to 33 Food and 5 Calm. [Fabrication tests](../tests/fabrication.test.ts) exercise this path.

**Fit one** consumes one product permanently for each of six global workbench upgrades. Work overalls give +5 handmade grade, Street atlas gives +10 percentage points on regular prices, Electric tram adds 60 storage per product, Precision lathe adds 10 automatic grade, and Workshop dynamo and Assembly robot each add one automatic batch per cycle. These are separate purchases from socketing gear on map sites.

**Automatic packing line.** Select one known product or select it again to stop. Require Automatic controls, Industrial robotics or a hired engineer. With eligibility, execute 1–3 operations each cycle after edition visits. At each operation descend through the first short ingredient until reaching a craft with enough parts. Make one batch there. Stop for that cycle on shortage, missing eligibility or lack of space. The target stays selected if automation is suspended.

**Selling products.** With Workshop trades, sell the entire lot from its recipe. Learn Wholesale to split lots in **Goods → Wholesale**. Require a positive whole quantity within stock and enough cash in the wholesale fund for the entire order. Pay `quantity × regular price` using the grade before removal. Preserve the grade of any remainder. Record gross revenue, units sold and a sale in the ledger. After Wholesale, a sale from either screen also advances Sales by one and Turnover by the gross amount before profit sharing. Earlier workshop sales grant no business milestones and never count as Food sales.

**Other uses.** Personal supplies in chapter 2, field trials, gear, upgrades, express lines and household retail in chapter 5 draw on the same stock. Commissions, edition sales and clearance also add to Workshop revenue and units sold.

**Guild orders.** Learn Artisan contracts. Show the current order only when every requested recipe is known. Deliver all required units together when the wholesale fund can pay the fixed sum, irrespective of grade. Advance to the next order, wrapping after the last. Hide the order panel if the next order needs an undiscovered product.

| Guild customer | Products required | Payment |
|---|---|---:|
| Community kitchen | 6 bread + 2 herbs | $84 |
| Riverside shelter | 2 blanket + 3 preserves | $260 |
| Jefferson Public School | 4 weekly + 2 atlas | $385 |
| Mercy Hospital | 3 dressing + 2 soap + 2 fieldKit | $925 |
| Grand Avenue Transit | 1 tram + 2 overalls + 1 meter | $2,875 |
| Metropolitan World's Fair | 1 robot + 2 radio + 4 photobook | $5,250 |

### 4.6 Signature editions

[Edition rules](../src/economy/editions.ts) · [Release and results screen](../src/components/game/Editions.tsx) · [Edition checks](../tests/editions.test.ts)

Learn Signature collections and reach either $2,000 in Workshop revenue or Master in any trade. Choose a numbered release from the ten signature products below. The picker and showcase list only known products. With Multi-batch plans, prepare any missing stock first. Require the recipe, whole run and advertising cost. Deduct stock and ad spend immediately. Increment the serial from zero and freeze the lot grade, ordinary price P and launch cycle. Only one release can exist, including a closed release awaiting **Archive**.

| Product | Signature | Product | Signature |
|---|---|---|---|
| bread | Market Street Rye | weekly | Jubilee Extra |
| cake | Magnolia Jubilee | atlas | Continental Folio |
| remedy | Mercy Travel Set | camera | Broadway Reflex |
| blanket | Union Patchwork | radio | Skyline Deluxe |
| lens | Astor Optics | tram | Grand Avenue Flyer |

| Channel | Run | Visits | Upfront ad | Price before bonuses | Base interest |
|---|---:|---:|---:|---:|---:|
| Storefront (`window`) | 4 | 6 | $0 | 1.5P | 78% |
| Newspaper (`press`) | 6 | 9 | P | 2P | 60% |
| Radio (`air`) | 8 | 12 | 3P | 2.7P | 42% |

1. One visitor is due every two cycles from launch. Let v be visits already resolved. Use the first draw from seed `1531 × serial + 31 × launch cycle + 101v`. Buy one if `100 × draw` is below `clamp(base interest + floor((grade − 100)/2) + 4 × loyalty + 10 if currently hot + 20 if marked down, 5, 95)`.
2. Price is the channel price ×1.10 with Collector's House ×0.75 if marked down, rounded once to dollars. **Cut price** can be used once during the run, applying to future visitors. At the final visit clear every unsold unit for `round(0.25P)`. If wholesale cannot pay the visit including clearance, leave the visit pending and retry.
3. Selling out to visitors closes immediately, adds one loyalty and registers the signature once in the showcase. Clearing more than half the run loses one loyalty. Otherwise loyalty holds. Clamp to 0–5. Four distinct sellouts grant Collector's House for subsequent pricing. Show sold units, visits, clearance and income less ads. Archive the completed issue to start another.

### 4.7 Market Hall consignments

[Auction rules](../src/economy/auction.ts) · [Auction controls](../src/components/game/MarketHall.tsx) · [Reserves and patronage tests](../tests/market-hall-editions.test.ts)

With Auctioneer, open **Goods → Market Hall**. Craft and list one lot directly from warehouse goods. This catalog is independent of the Workshop recipe and grade system.

| Lot, in rotation order | Cargo consumed | Opening | Favored bidder | Sale cap |
|---|---|---:|---|---|
| Monarch Wireless `radio` | 12 Timber + 5 Tools | $185 | Grand Hotel | Unlimited |
| Orchard Elixir `tonic` | 16 Food + 6 Medicine | $145 | Emery Drug Co. | Unlimited |
| Regent Chronometer `chronometer` | 10 Tools + 1 Engine | $310 | Grand Hotel | Unlimited |
| Mercury Express `express` | 10 Timber + 6 Tools + 2 Engines | $520 | Western Rail | 3, or 4 for Manufacturer |
| Pullman Salon Car `pullman` | 18 Timber + 6 Medicine + 8 Tools + 3 Engines | $780 | Western Rail | 3, or 4 for Manufacturer |

- Feature row `(seed + floor(cycle/12)) mod 5` from index 0. Opening is `round(base × 1.25 if featured × 1.15 if Collector Patronage)`. Patronage requires one successful sale of every type. The auction fund must cover opening before listing. Optionally require `round(1.25 × opening)` as reserve, and independently advertise for $60 ($40 for Merchant) to admit York Syndicate.
- The opening bid is binding for an unreserved auction while funds last. Select the initial house by `(seed + cycle) mod 3` from Grand, Emery, Western. Close at cycle +8. On each intermediate cycle c reset the stream to `seed + 31 × close cycle + 79c`. York makes the first follow-up attempt if advertised. Otherwise draw uniformly from Grand, Emery, Western and, if advertised, York excluding the leader.
- A non-favored house other than York skips on a new draw below 0.20 with reserve or 0.30 without. Otherwise increase the leading bid by `round(opening × (premium + 0.05 × next draw))`. Premium is 0.18 for York, 0.12 for a favored bidder, 0.07 otherwise. Reject bids above the auction fund's cash.
- At four cycles remaining or less the player may accept a bid meeting reserve. Otherwise close automatically at the deadline. Failure to clear reserve or fund the final payment returns all ingredients, leaves the ad spent and preserves the limited allowance. A paid sale increments the lot count and records the winning house, price and promotion in the four most recent sales.

## 5. People, firms and finance

[Contents](#reading-guide) · [The six household budgets](#51-the-six-household-budgets) · [Influence and walkouts](#52-influence-and-walkouts) · [Neighbors and local competitors](#53-neighbors-and-local-competitors) · [Running a company](#54-running-a-company) · [Union Savings & Trust](#55-union-savings--trust)

### 5.1 The six household budgets

Open **Goods → Residents**. Households shows the shop, families and union. Balances reconciles cash and yard stock. Transfers lets the player follow one family, sector or selected outside account. The six families keep their own cash, separate from the general household fund and from apartment tenants. They start unskilled at 50 prosperity with no Medicine and all activity counters zero. Their arithmetic mean is city prosperity.

| Index | Household | Voting bloc | Cash | Food | Income each market |
|---|---|---|---:|---:|---|
| 0 | Reed | Workers | $15 | 1 | Worker base $3 |
| 1 | Flores | Workers | $18 | 2 | Worker base $3 |
| 2 | Chen | Workers | $21 | 1 | Worker base $4 |
| 3 | Patel | Main Street | $32 | 2 | Make Tools, otherwise $5 or $8 skilled |
| 4 | Ellis | Main Street | $40 | 1 | Same as Patel |
| 5 | Brooks | Industry | $65 | 2 | Industry pays $7, rising to $12 once the district has recorded production |

**Market day** is every fourth cycle. Set `m = cycle / 4`. Start at family `m mod 6` and wrap once. Process each family's entire turn in order. Only transfer earnings the source can pay. Maintain cumulative income, spending, meals and visits.

1. **Train and earn.** Active bloc education makes the family permanently skilled before payday. Employers pay Workers `ceil(base × wage factor) + 2 if bargaining + 2 if skilled`. Each also receives `min(8, floor(accumulated payroll / 3))` from the household fund. Reset the payroll counter after shopping, even when capped. Each Main Street household with $10 buys 2 Timber for $10 and immediately sells 1 Tool for $18 if the yard has the inputs, fewer than 95 Tools and at least $18. Otherwise employers pay the fallback income in the table.
2. **Buy and eat.** Below 2 Food, try to buy one. Eat one if possible. Care is due when `(m + index) mod 5 = 0`. Use a free public appointment first, then an active private Pharmacy at $6, then a stored Medicine or buy one and consume it. A treatment increments visits. A failed attempt to buy a staple adds one to that good's shortage count even if the family can still eat.
3. **Update welfare.** Missing food or due care increments consecutive misses, costs 9 prosperity and, from cycle 24, costs the bloc 1 trust per affected family. Success resets misses and adds 3 prosperity on a care turn or 1 otherwise. Add 1 for at least three public jobs and 3 for the Welfare Compact even on a miss. Clamp prosperity to 0–100. An unskilled family will then pay an active Institute $10 once if it can keep $6. An active provider means at least one unpaused building of that type. These services need no staff or inventory and have no limit on visits per turn.
4. **Shop for comfort.** Only after a successful turn, try the cumulative catalog below starting at `(m + index) mod unlocked count`, or at Quilted blanket in winter. Wrap once and buy the first available unit that leaves $6. Gain 1 bloc trust and the listed prosperity, capped at 100. No second comfort purchase.

| Prosperity after essentials | Add these items in order | Prosperity per purchase |
|---|---|---:|
| 0–54 · Essentials | Bakery loaves, Hand soap, Quilted blanket | +5 |
| 55–79 · Comfortable | Fruit preserves, Berry shortcake, The City Weekly, Boxed lunches, Field hospital kit | +5 |
| 80–100 · Affluent | Table radio, Press camera, Photo albums, Street atlas | +8 |

**Corner store.** Set whole-dollar Food prices $1–20 and Medicine prices $1–50. Both start closed at 0. Keep a separate reserve of the same size for each staple, default 6, with choices 0, 1, 3, 6, 12, 24, 36, 48, 60, 80 or 100. Offer a unit only if stock is at least reserve + 1. The lowest-priced store wins if its price is at most `ceil(base × yard factor × (1 + pressure) × 1.15)`. With no yard stock the price ceiling disappears. Otherwise buy at that yard price if affordable. The seller’s optional craft retail switch requires Retail stand and Workshop and starts off. Its catalog lists only known products and omits empty tiers. It keeps the last unit of each craft and charges `max(1, round(recipe price × lot grade / 100))`. Every private sale routes the family's payment through the household fund to the seller as operating revenue. Track gross receipts, total sales and separate craft, clinic and tuition counts.

In rooms, shop just once per market across all founders. Rotate seat order left by `m mod founder count`. On tied offers the last seat in that rotation wins first, followed by the other seats in rotated order. Reserve stock immediately, then settle the other founders' receipts after the round.

**Yard supply.** Use the [eight target quantities and five shared reserves](#41-resources-and-basic-production) as the opening stocks. For stock/target ratio `d`, use `scarcity = clamp(0.55 × (clamp(d, 0.7, 1.3) − d), −0.15, 0.55)`. The yard factor is `(1 + scarcity + min(0.25, 0.04 × unfilled units)) × (1 + min(0.30, printed / 4000))`. Use live stock and the previous market's shortages while shopping. Replace the shortage counts after all six turns. Then restock in this order.

1. Restore 38 Food, 26 Timber, 22 Stone, 16 Iron ore and 10 Native copper up to their respective capacities. For each of the eight goods in inventory order, the yard buys up to 8 units of pending freight at base price up to its target. Outside customers consume up to 2 more units of that freight. Leave the rest pending.
2. For Food, Timber, Stone, Iron ore and Native copper in that order, the yard buys up to 32 units per good from land through industry at base price, limited to whole available units and remaining shortfall. Industry pays employers $1 per unit.
3. Use industrial recipes for Medicine, Tools and Engines, in that order. Run at most 4 batches per good to refill missing units. Each yields 1. Consume 2 Food, 2 Timber, or 2 Tools plus 1 Medicine respectively. Limit runs by current yard inputs. Industry must cover the entire input bill at base prices plus $1 to employers per run, and wholesale must cover the entire output at base prices. Skip the order if either falls short.

### 5.2 Influence and walkouts

The union checks every 12 cycles. Count unpaused local hired crews, including commutes, excluding the founder, vacant shops, machines and partner hires. Gain 1 influence for four such crews **or** 30 total personal job shifts, plus 1 if any Union Hall is active. Cap influence at 12.

From cycle 24, if any Worker household has consecutive misses or prosperity below 35 and there are at least four local hires, one crew can walk out. Eligible crews must be working at or below the legal wage band with more than one cycle left. Pick index `(cycle / 12) mod eligible count` in lot order. Record a walkout and add 1 influence. Skip if already striking, bargaining, under the Welfare Compact, sharing at least 5% or at wage level 2. A strike blocks production at that shop, persists across commutes, costs 1 Workers trust each subsequent market and contributes −0.10 to Exchange bias.

| Player action | Cost and outcome |
|---|---|
| Inspect and raise the shop's wage above the floor | Clears the strike, +1 Workers trust. The highest wage law, dismissing the worker, switching to partner labor, pausing, automating or removing the shop also clears it without this bonus. |
| Settle strike | Pay $8, split $3/$3/$2 among Reed, Flores, Chen. With an active Hall pay $5 split $2/$2/$1. Clear the strike and gain 1 Workers trust. |
| Negotiate | Spend 4 influence outside an existing agreement. Clear the strike and prevent new ones until cycle +24. Worker families earn $2 extra each market, personal shift pay gets ×1.15, Workers trust +2, Industry trust −1. |
| Share food | Once per 12 cycles distribute 6 Food, one per family. Each gains 4 prosperity. Workers trust +2 and Main Street +1. |
| Lobby | Spend 2 influence for +6 current support and +2 lasting trust with one bloc. Also available in City Hall. |

**Reproduction check.** Enter the first market with 10 Food, reserve 6 and an asking price of $1. Starting with Flores, only Chen, Ellis and Reed need to buy. With no competing stores, expect three sales, $3 gross, 7 Food remaining in the store and six meals eaten.

Rules and checks are in [residents](../src/economy/residents.ts), [circulation](../src/economy/circulation.ts), [shop and union controls](../src/components/game/Residents.tsx) and [household tests](../tests/circulation.test.ts).

### 5.3 Neighbors and local competitors

Open **Neighbors** and read a letter, check a tender or invoice, or select a business in the directory to see its cash, last action, stock, price impact, licenses and map sites. In solo play firms start after three freight deliveries, or immediately with Trade relations or Open City. Savings and Management also activate them outside People’s Charter. On the first qualifying cycle in an open borough, activate its firm. Production starts on later cycles. Each firm begins at level 1 with $300, zero trust, no inventory, sales or deals. The index below also sets shift timing.

| Index and borough | Contact | Firm | Input → output per batch | Gift good | Regulars per level |
|---|---|---|---|---|---:|
| 0 · Riverside | Marisol Vega, Union Diner cook | Keel & Co. Remedies | 2 Food → 1 Medicine | Food | 11 |
| 1 · Ironworks | Clarence Reed, streetcar mechanic | Red Hook Tool & Die | 2 Timber → 1 Tool | Tools | 16 |
| 2 · Uptown | Ruth Kwan, visiting nurse | Linden Greenhouses | 1 Timber → 3 Food | Medicine | 24 |
| 3 · Crown Heights | Leo Walsh, cab captain | Sterling Motors | 2 Tools → 1 Engine | Engines | 18 |

Trust picks the letter and reply chapter from 0 to 4. Marisol progresses from a night-shift meal to the Pier 19 supper club, Clarence from saving car 82 to a streetcar parade, Ruth from house calls to a clinic open house and Leo from a stranded cab to the downtown motor show. Active firms display `36 + level × regulars per level + 24 × trust + 40 during a festival` regulars. These are separate from tenants.

**Prices and trust.** Trust is `min(4, gifts + completed tenders + credit backstops + first license flag)`. Gifts and completed tenders reaching or repeating 4 trust start a 24-cycle festival. The license and backstop sources raise trust without starting a festival. For a good, the neighbor multiplier is 1 plus its aggregate trade flow plus, for every firm requesting that gift good, `0.03 × trust` and another 0.25 while celebrating. Apply it to the player's wholesale quotes and rival yard quotes. Direct site contracts use the separate supply-line prices in chapter 3.

**One rival turn.** Expire a tender at its closing cycle. Once firms are enabled, decay each flow by ×0.78, expire the letter, test for a new tender, then process open boroughs in opening order. Each active firm reduces festival time by 1. A Growth board directive adds one made and stocked unit before checking workforce. Spendable cash excludes the firm's open letter bid and full tender reward plus bonus.

Use `phase = (cycle + borough index + seed) mod 4`. Each firm site supplies two runs except when its crew is still traveling in phase 1. Crews head out in phase 0 and return in phase 3 if no crew trip is pending. Batch capacity is the lesser of available runs and firm level plus 1 for Maker. A zero-capacity firm waits. For other firms use the first applicable branch below. Both yard quotes are `max(1, round(base × (1 + pressure) × neighbor multiplier))` with pre-turn flow and festival values. The discount threshold is 0.06 for Merchant, 0.16 otherwise.

1. **Grow** in phase 0 if below level 5, cumulative units sold ≥ `10 × level²` and spendable cash ≥ `120 × level + 150`. Pay industry `120 × level` and advance one level.
2. **Work** in phase 1 when funded and supplied for at least one run. Runs are the minimum of capacity, whole input batches and `floor(spendable / wage factor)`. Send `ceil(runs × wage factor)` to household payroll. Convert inputs using the table.
3. **Sell** when stocked in phase 2 or holding at least three capacity batches of output. Below that stock threshold, hold if output pressure is below negative discount. Otherwise sell as many as wholesale can afford. Subtract 0.016 flow per unit, floored at −0.15.
4. **Buy** when raw inventory is below capacity × input per batch and either the phase is 0 or inventory is empty. If input pressure exceeds the discount and some inputs remain, hold. Otherwise refill to capacity, adding one batch for Broker when input pressure is negative. Limit by yard stock and spendable cash. Add 0.012 flow per unit, capped at +0.15. If no branch applies, wait.

Process invoices after rival operations, then offer a letter if none is outstanding and cooldown is zero. Otherwise decrement a positive cooldown when no letter remains. Patent royalties and handbook exchanges can independently increase output or level as described in chapter 2.

#### Letters, credit and tenders

- **Letter.** Rotate through open boroughs followed by a second copy of each Supply-directed borough. Index by `(seed + prior visits) mod rotation length`. Take successive random draws `u,v` from seed `seed + 381 × prior visits`, then increment visits. Offer `max(recipe input, ceil((20 + 10 × level + 12u) / input base price))` units. Bid the lesser of spendable cash and `ceil(units × input base price × (1.4 + 0.08 × min(5, prior deals)))`. Request a gift of `ceil((budget + 10v) / gift base price)` units where budget is `32 + 28 × trust` or 35 at trust 4. Close at cycle +18. An expiry sets cooldown 4 and starts counting it down that turn. A response sets cooldown 5.
- **Respond.** Pass, consume the whole gift to gain trust, or supply all required input for a positive bid. Both cash and credit supplies add raw inventory to the firm and increment deals. A cash sale pays the bid and repairs one point of negative credit standing. Supply sales do not themselves earn trust.
- **Sell on credit.** Requires an earlier deal with any firm, bid ≥ $2 and no unresolved invoice. The firm escrows `floor(bid / 2)` immediately. Face value is `ceil(1.5 × bid)`. In five cycles default if available cash falls short of the rest or the first draw from `seed + 997 × due cycle + borough index` times 100 is below the locked risk `max(5, 35 − 8 × standing − 4 × trust − 2 × (level − 1))`. Each firm's standing starts at 0, changes −1 on default or +1 for paying in full, bounded to −2…2. On success move the balance to escrow. The player must collect it.
- **Default.** While in default, Exchange bias gets −0.08. Take escrow and waive the remainder or petition for a six-cycle hearing. The court transfers up to the unpaid balance from uncommitted cash, retrying each subsequent cycle until fully funded. The creditor can settle even during the hearing. Closing releases the held sum as operating revenue and allows another invoice.
- **Supply tender.** With at least five deliveries, every positive multiple of 18 cycles select open borough `(seed + cycle / 18) mod open count` if no tender exists. Require an already active firm with enough free cash for both payments. Target `clamp(6 + 3 × level, 6, 24)` input units. Reward `ceil(target × base × 1.35)`, bonus `max(4, round(reward × 0.25))`. Close at cycle +16. Deliver sends as many whole units as possible straight to rival raw stock. Partial deliveries are final and unpaid. The founder sending the last units collects the entire reward, plus the bonus when at least six cycles remain or that founder holds the board seat. The firm gains one trust, subject to the cap.

See [neighbor rules](../src/economy/neighbors.ts), [directory and letters](../src/components/game/Neighbors.tsx), [firm tests](../tests/neighbors.test.ts) and [tender tests](../tests/home-tenders-build.test.ts).

### 5.4 Running a company

**Company** opens with Management. Learn Recruiting to hire permanent specialists and Employee benefits to change benefits or profit sharing. Register once for free with a trimmed nonempty name, limited to 32 characters. The suggestion button cycles through Junction Supply Co., Pioneer Industries, Orchard Street Works, Crown City Trading, Liberty Freight and Union Produce Co. Staff & projects controls permanent hires, benefits and public works. Management also opens Contract crew. Hiring permanent staff and booking contractors are independent decisions.

| Permanent specialist | Base wage per cycle | While hired |
|---|---:|---|
| Evelyn · Engineer | $9 | +1 output on recipes requiring inputs, enables automation and workshop servicing. Remove 5 wear each cycle from eligible shops. Each tenth cycle requires one shared Tool if servicing is needed, unless Robotics handles it. |
| Luis · Buyer | $5 | Wholesale purchase multiplier falls from 1.45 to 1.26. |
| Maya · Dispatcher | $8 | Every third cycle ship the earliest-due feasible freight order, at most one. Every second cycle with the Union dispatch perk. |

Hire or end each role independently. Each cycle, after crew receipts but before workshops, charge the full sum of base wages plus $3 per role with Union dispatch, multiplied by the council wage factor and by 0.70 with Management specialist. Add benefit charges afterward. If the wallet cannot pay, clear all permanent staff and benefit toggles, increment missed payrolls and leave profit sharing in place. The budget display also counts rates for unpaused contracted shops, which only charge on successful batches. Runway is whole cycles at that maximum cost.

| Policy | Charge | Result |
|---|---|---|
| Health plan | $2 per covered worker per cycle | Count staff and unpaused shops with a positive rate. Reduce wear gain by 1. At each multiple of 12 cycles gain 1 Workers trust if anyone is covered. |
| Training stipend | $2 per cycle flat | +8 to craft grade calculations and 2 base study every 4 cycles. |
| Profit sharing | 0%, 5% or 10% of each positive operating receipt, rounded to cents | Send to household payroll. Both paid tiers prevent new walkouts. At 10%, a shop in the working shift adds one unit after the production floor. |

**Contract crew.** Send one job per role at a time. Start with one concurrent slot, gain a second at four total completions and the third at ten. Pay costs as wages on booking. The rush role rotates every four cycles, starting with Irene, then Cal, then Delia. Lock the payment and duration at booking. Payment is `cost + round(base fee × partner factor × (1 + 0.10 × min(5, prior completions for role) + rush bonus))`. Partner factor is 1.25 for a Management partnership, otherwise 1. Rush bonus is 0.50 or 0. Management mentor shortens each job by one cycle. Freight pays the full amount as an award at maturity. An unfunded payment retries on later cycles. The crew tally records payment less cost before taxes.

| Contractor | Task | Up front | Base fee | Cycles |
|---|---|---:|---:|---:|
| Irene Cole · Mechanic | Streetcar overhaul | $20 | $42 | 5 |
| Cal Wu · Buyer | Stock the diner | $6 | $21 | 4 |
| Delia Frost · Courier | Courthouse mail run | $0 | $7 | 2 |

**Public works.** Post one deposit to the freight fund. Send available supplies repeatedly before the deadline. The fund must cover payment plus deposit even for a partial shipment. Each win in that project raises the next scale to `1 + 0.5 × wins`. Multiply quantities by scale and round up, multiply deposit and award by scale and round to the nearest dollar. Time stays fixed. Bridge requires Engines unlocked.

| Project | Initial cargo | Deposit | Award | Cycles | Permanent benefit per win, first 10 wins |
|---|---|---:|---:|---:|---|
| Union Station expansion | 18 Tools, 30 Timber | $180 | $850 | 18 | +1 cycle to newly generated timed freight deadlines |
| County hospital | 50 Food, 25 Medicine | $150 | $750 | 15 | +10 storage per good before Reserve modifiers |
| South River bridge | 12 Engines, 24 Tools, 42 Timber | $500 | $2,600 | 24 | +1 export capacity per good per depot before Terminal modifiers |

Completion refunds the deposit separately, posts the taxable award, adds 0.30 sentiment and increments wins. Reaching the deadline with cargo outstanding forfeits deposit and supplied goods, records a failure and costs 0.25 sentiment. In a room each project booking is personal and the win counts are shared.

See [company terms](../src/economy/company.ts), [district settlement](../src/economy/district.ts), [Company controls](../src/components/game/Company.tsx) and [business tests](../tests/career-business.test.ts).

### 5.5 Union Savings & Trust

Learn Savings to use **Invest**. Each instrument requires the [corresponding skill](#complete-skill-catalog). These instruments settle against the bank and wallet. They have their own positions, prices and limits separate from the Exchange order book. Stakes for certificates, sales notes and predictions are $0.50, $5, $25 or $50. All positions require the up-front cash. No automatic borrowing covers a shortfall.

| Instrument and eligibility | Action, limits and settlement |
|---|---|
| Company credit · firm | Borrow $1,500 with no existing loan. Lock debt at `1700 + 75 × credit law`. Each cycle pay the least of remaining debt, $85 and whole wallet dollars. Unpaid debt carries forward without added interest. |
| Municipal bond · either | One $500 bond at a time. Lock repayment at `560 + 20 × credit law` in 40 cycles. The separate City Hall bond has its own budget and terms. |
| Savings certificate · Investment | Deposit up to $50 total. Each addition restarts 12 cycles for the whole amount. Pay 20% interest, or 30% with the Investment partnership, plus 10 percentage points for Investment specialist. Use terms at maturity even on an existing certificate. Renew keeps principal invested for 12 more cycles and distributes just the interest. |
| Sales note · Investment | Back one active firm for 6 cycles. Freeze its cumulative sales and target `2 × current level × recipe yield`. If new units sold reach target, return 160% of stake, otherwise 70%, to cents. Subsequent expansion leaves the target unchanged. |
| Local shares · Investment or firm with six deliveries in the UI | Buy or sell one share at a time in each active firm, up to 10 per firm. Track cost basis, mark to bid and pay dividends below. |
| Local options · Investment | Up to four open. Each covers one active firm's share. Pay `level / 2` dollars, lock the current mark as strike. After two cycles a call pays `max(0, final mark − strike)`, a put pays the inverse positive difference. |
| Single-share futures · Investment | Up to four in addition to options. Post $10 and fix entry mark. Long pays `max(0, 10 + current mark − entry)`, short reverses the price difference. Close manually, on the first cycle with zero payout, or after 12 cycles. Loss is limited to the deposit. |
| City Prediction Desk · either | Up to two yes/no contracts. Lock a target on purchase and check once after 12 cycles. Win pays the rounded multiple below including stake, rounded again to cents. A miss returns zero. |

| Prediction | Condition for yes at expiry | Fixed yes probability for pricing | Yes / no multiplier |
|---|---|---:|---|
| Index above | Exchange midpoint strictly greater than 1.03 × opening midpoint | 45% | 2.22 / 1.82 |
| Shortage | Latest combined Food and Medicine shortage ≥ 1 | 42% | 2.38 / 1.72 |
| Prosperity | Mean family prosperity ≥ `min(95, round(opening mean + 4))` | 55% | 1.82 / 2.22 |

**Local shares.** Raw mark = `75 + 25 × level + floor(min(6000, firm cash) / 20) + 10 × trust`. Apply Securities Board news before setting ask to mark + $3 and bid to mark − $3. Buying adds the ask to basis. On sale subtract the old average cost from total basis and round the remainder to cents. Realized gain is bid less basis removed. The first buy from zero snapshots cumulative sales. Every 12th cycle pay `min(12, floor(new units sold / 2)) × shares currently held` per firm, then reset sales baselines. Apply the Dividend directive per firm, then the Dividends technology to the sum, then Investment mentor. Each applicable step multiplies by 1.5 and rounds down separately.

At **six shares** choose a board directive at any time. Growth, the default, adds a unit per active cycle. Dividend applies the bonus above. Supply grants a second invitation rotation slot and multiplies the rounded supply-line purchase quote by 0.85, rounded to dollars. Any seat qualifies for the tender bonus. Selling from six to five removes the seat and resets the stored directive to Growth. It has no effect below six.

**Listing and policy.** Preview the public offering at Riverside stage 2. At stage 3 a debt-free company may confirm a one-time listing for `min(25000, floor(lifetime operating receipts × 0.25))`. The bank then takes 12% of future operating receipts for shareholders permanently. With a company and more than one open borough, choose an additional company policy. Each change locks the choice for 48 cycles.

| Policy | Additional tax | Effect |
|---|---:|---|
| Open market, initial | 0% | Standard leasing and exports |
| Housing program | 6% | Base move-in allowance rises from 4 to 8 per borough per rent day |
| Rail subsidy | 4% | +3 units per good per depot before Terminal multipliers |

Sales tax is the policy rate plus 3% per City Hall tax level. Compute employee sharing, tax and shareholder payout independently from **gross** operating receipts and round each to cents. Send tax and shareholder amounts to the bank together, tracking them separately. Salvage, returned deposits, financing proceeds and investment payouts bypass operating revenue. For example, a $100 award with 10% sharing, Housing, level 1 tax and a listing nets $69 after $10 payroll, $9 tax and $12 shareholder payout.

#### Securities Board

The player must open a sealed report to start this sequence. The Boardroom skill is required, plus Open City, an existing file, or orientation 20 with at least $1 settled income, a Riverside stage or a resolved Investment invitation. New reports need an active open-borough firm without the player's shares, futures, options or unsettled note. Wait until 36 cycles after the prior release. Reputation begins at 0 and stays in −2…2.

1. Choose an eligible firm in open order using `floor(u × candidates)` with RNG seed `seed + 4093 × cycle`. Below a $130 raw mark choose a contract award. Above $510 choose a recall. In between, the next draw below 0.5 selects an award. Lock release at cycle +6 and block opening normal positions in that firm.
2. **Report** immediately for $3 income, +1 reputation and immediate release. **Wait** for scheduled release with no reward. **Trade** before release by posting $20 at the current mark and taking the news direction. The announcement adds $24 for an award or subtracts $24 for a recall from the changing raw mark, clamped to $100–540, from release through release +11.
3. An insider position enters a five-cycle investigation at release. Freeze the close then. All new local shares, notes, options and futures are blocked during review. Settle voluntarily for $16 back, a $4 net loss and unchanged reputation, or await a ruling.
4. At release +5 compare the first draw from `seed + 191 × release + borough index` times 100 with `60 − 10 × reputation`. Below that threshold, seize the stake, lower reputation by 2 and block new local positions for another 24 cycles. Otherwise refund $20 plus `clamp(direction × (close − entry), −20, 36)` and lower reputation by 1. Sales and closing futures remain possible throughout.

**Settlement and valuation.** On each finance tick resolve reports, futures, options, predictions, the sales note, savings, loan collection, bond and finally any dividends, in that order. Options, futures and predictions share a position ID sequence starting at 1. Show all open contracts and the last closed contract of each type. Recent transactions shows up to five bond, maturity, equity and dividend entries.

- Settled returns accumulate realized gains and losses to cents, excluding refunded principal. The Investment honor needs $100 settled. The displayed investment gain adds shares at bid less remaining basis and current option and future payouts less their respective premiums or margins.
- On deposit sums savings, active $20 insider deposits, the $500 bond principal, pending note stake, futures margins and prediction stakes. District net worth equals wallet + on deposit + shares at bid + open option premiums + current net on options and futures − company debt + brokerage net worth. Buildings, unsold goods and trade invoices are excluded.

**Reproduction checks.** Investing the entire $0.50 wallet in a first certificate at 20% leaves it empty for 11 cycles and returns $0.60 on cycle 12. It adds $0.10 to settled returns and zero operating revenue. A first local share immediately shows a $6 loss at unchanged mark. Seven shares held through six new units sold pay $21, or $31 with Dividend before any technology or mentor bonus.

See [finance](../src/economy/finance.ts), [disclosures](../src/economy/disclosures.ts), [investment controls](../src/components/game/Finance.tsx), [options](../tests/local-options.test.ts), [predictions](../tests/derivatives-predictions.test.ts) and [Board cases](../tests/disclosures.test.ts).

## 6. Government and public life

[Contents](#reading-guide) · [City Hall and elections](#61-city-hall-and-elections) · [Coalition bills, grants and appointments](#62-coalition-bills-grants-and-appointments) · [Labor pacts and the hearing budget](#63-labor-pacts-and-the-hearing-budget) · [Counting the votes](#64-counting-the-votes) · [City wire decisions](#65-city-wire-decisions)

### 6.1 City Hall and elections

Learn Government, then open **City Hall**, choose a constituency, chair three hearings and select **Count the votes**. The player can leave between decisions. One term is one completed ballot. Term number starts at 1 and equals wins + defeats + 1. The default treasury holds $24, no bond or arrears. All laws and project counts start at zero. Each bloc starts at 48 support and 50 lasting trust. People's Charter starts at $10, a $33 bond and 38 trust instead.

Throughout this chapter, triples are **Workers / Main Street / Industry**. Support and lasting trust are separate scores clamped to 0–100. Standing for office resets support to 47 per bloc, plus 6 for the chosen group and minus 5 for the opposition. The opposition is index `(abs(seed) + term) mod 3`. Start with 2 favors, or 3 for a Government partnership.

| Constituency | Speaker | Pledge | Permanent project after a kept pact |
|---|---|---|---|
| Workers | June Hughes, union steward | Minimum wage | Trade school |
| Main Street | Ida Lee, tailor | Public clinics | Corner store |
| Industry | Leon Grant, mill owner | Immigration | Mill expansion |

Promise level 1 if the pledged law is at zero, level 2 otherwise. The final law must meet or exceed the promise. During each hearing choose one of the two laws in its row pair and move it exactly one level within 0–2. The support changes shown are for a raise. Reverse their signs for a cut.

| Hearing | Law | Change to support | Effect at levels 0 / 1 / 2 |
|---|---|---|---|
| 1 | Minimum wage | +15 / +3 / −11 | Base wage factor 1 / 1.20 / 1.40, plus 0.05 per Trade school. Sets shop wage floor to the law level. Level 2 ends walkouts immediately. |
| 1 | Immigration | −6 / +7 / +12 | +0 / 3 / 6 job seekers per borough, +0 / 2 / 5 move-ins per rent day. Ward employment uses +0 / 2 / 4 workers. |
| 2 | Public clinics | +10 / +12 / −6 | While funded, restore 0 / 1 / 2 Calm and 0 / 0.5 / 1 Health per waking cycle. |
| 2 | Sales tax | +9 / −5 / −12 | 0 / 3 / 6% operating tax plus the sector brackets below. |
| 3 | Bank rate | +3 / −9 / −7 | New business loan debt $1,700 / $1,775 / $1,850. New $500 bonds repay $560 / $580 / $600. Adds $0 / $3 / $6 to new council bond face value. |
| 3 | Foreign exchange | −7 / −3 / +14 | Add 0 / 8 / 16 percentage points to the goods sales factor and 0 / 10 / 20 to the purchase factor. |

Positive support changes earn that bloc's backing unless it is protesting. A signed pact partner always backs the bill. Spend `max(0, 2 − number of backers)` favors plus 1 if the opposition would lose at least 9 support and is not the pact partner. Insufficient favors disable the bill. A **town meeting** skips legislation, subtracts 2 support from every group and recovers 1 favor up to 3. Preview each bill's allies, cost, budget and projected vote using the proposed code and that hearing's projected trust and net treasury.

Laws and support change immediately. Each choice starts three cycles of committee work. Employers pay $2 on each waking office tick while the hearing is pending, normally $4 total because the third cycle closes the hearing first. Recompute and settle the budget at closure. The next decision waits for input. Between hearings, including before the first, the player can use the fiscal and program controls below without consuming the hearing. The third closure unlocks the ballot. No time-based auto-vote occurs.

### 6.2 Coalition bills, grants and appointments

Choose at most one coalition bill per term, including the first. Its immediate cost comes from the treasury. It changes support once and its mechanical effect expires at the ballot.

| Bill | Cost and recipient | Support | Effect |
|---|---|---|---|
| Public Transit Act | $14 employers | +5 / +4 / −3 | Freight rewards ×1.10. Paved cart legs take one fewer cycle, minimum 1. |
| Green Belt Charter | $10 households | +4 / +5 / −4 | +1 livability for every apartment block, adding 6 capacity before the zero floor. |
| Industrial Tariff Shield | Free | −5 / +2 / +7 | Add 0.08 to the wholesale sales and export factor. |
| Civic Welfare Compact | $16 households | +8 / 0 / −6 | Prevent new workshop strikes and add 3 prosperity to each family per market. |

After a first win, unlock the following controls.

- **Public works jobs.** Set 0–6, retained across elections. Each costs $2 per hearing and removes one available private hire in each borough. At least two jobs add 1 Workers trust per hearing. At least three add 1 prosperity per family each market.
- **Grants.** Pay $12 once per term when no grant is active. The sponsor gains 10 support and 3 trust. Pay households for Workers' School meals (+1 Food need on each waking cycle through the twelfth), employers for Main Street's Night classes (+2 base study per library shift), or industry for the Trade mission (+0.05 to the goods sale factor). Benefits last 12 cycles, including across elections. Night classes and the Trade mission expire when the counter reaches the end cycle.
- **Appointments.** Once per term per program pay $10 to industry for clinic visits or $8 to employers for trade classes. Each opens two seats. Assign a seat to an uncovered bloc for 12 cycles, +6 trust and +3 support for that bloc. The six household accounts use these services on market day. Alternatively take a seat personally for +25 Health and +12 Calm if either is below full, or +12 base study. Personal use costs 2 trust with every group and has a 12-cycle cooldown per service. Unused seats expire at election. Existing coverage retains its end cycle.

### 6.3 Labor pacts and the hearing budget

From the first victory onward the ward has a labor board. Before the first bill, sign at most one pact. Spend `12 + 4 × prior projects for this bloc` from the treasury, transferred to the same sector as that bloc's grant. Each bloc can earn three projects. A protesting bloc cannot sign. Both demands must each be within one legal step. Main Street also requires at least one available skill in the workforce calculation below.

| Partner | Both requirements at ballot, first / later projects | Permanent benefit per kept pact | Following-term protest for breaking it |
|---|---|---|---|
| Workers | Wages and services both ≥1 / ≥2 | +2 skills and +0.05 wage factor | 3 pickets on relief |
| Main Street | Tax and credit both ≤1 / ≤0 | +1 store, uses one skill and one worker, +1 move-in per borough | 1 fewer store |
| Industry | Immigration and exchange both ≥1 / ≥2 | +2 mill jobs and +0.03 goods sales factor | 3 fewer mill jobs |

**Ward employment.** Use this calculation only after the labor board opens. Before then fees and relief are zero. Let `L, M, I` denote completed projects in bloc order. Let `W` count workshops with a contracted shift, including commuting and paused hires, excluding owner, machine and vacant. Let `S` count permanent staff, `J = S + W`, `P` public jobs, `F` active rival firms and `N` total apartment population. The ward calculation is separate from local workshop hiring.

1. Skills = `max(0, 2 + 2L + min(3, published books) − M)`. Stores = `1 + M`, mills = `9 + F + 2I`. Apply any protest in the table.
2. Workers = `max(J + P, 12 + 2 × immigration + min(8, floor(N / 8)) − M − pickets)`. Fill J + P first, then stores, then mills up to available workers. Each store owner can work an extra shift in a still-empty mill job. Extra shifts = lesser of store count and unfilled mills.
3. Employed = J + P + store hires + primary mill hires. Specialists = lesser of skills and employed. Relief = workers − employed + pickets. Fees = stores + specialists + extra shifts.

**Accounting.** Net treasury is cash less all arrears. Each hearing, calculate receipts and expenses below, with `T` the tax level and `A` all unpaused workshops including peers. Bracketed values are indexed by T. Cap each receipt at the source's whole available dollars.

| Sector, in payment order | Receipts to the treasury | Expenses from the treasury |
|---|---|---|
| Bank | `max(0, floor(cumulative operating tax) − already forwarded)` | $2 with a council bond outstanding |
| Households | [7, 10, 14] plus 8 for Government specialist | `5 + 2 × wages + 3 × immigration + 2P + relief` |
| Industry | `F + [0, 4, 7] + (F + A) × [0, 1, 3]` | `2 × foreign exchange` |
| Employers | J + fees | `7 × services` |

Collect all receipts, then for each sector in table order pay as much as possible of old arrears plus current expenses. Carry the remainder by creditor. New deposits also pay arrears first. If net treasury plus hearing balance is negative, every group loses 2 trust. Apply the Workers public jobs bonus in the same calculation. Public clinic recovery requires no employer arrears and, during deliberation, a nonnegative projected net treasury after the hearing.

#### Debt and currency

- **Council bond.** Issue one at a time for $30 from the bank, provided it has the cash. Lock the face value using the rating before receiving proceeds plus $3 per credit level. Redeem in full when cash allows. Until then each hearing incurs $2 interest.
- **Rating.** With arrears, use BB if arrears ≥ $20 or cumulative printing ≥ $160, otherwise BBB. With no arrears, at least one win, net ≥ $40 and no printing, use AAA. Otherwise use AA at nonnegative net and printing below $120, A in remaining cases. Any Reserve stage improves the result one grade up to AAA. Base repayments for AAA, AA, A, BBB and BB are $30, $33, $36, $39 and $42.
- **Currency issuance.** The most recent ballot must be a win. Once this term print $40 or $120. All groups lose 5 or 13 support and 2 or 6 trust respectively. Newly issued cash enters the treasury, pays overdue bills and increases the yard factor permanently. Printing also weighs on Exchange sentiment.
- **Regional relief.** After a defeat, before choosing a ticket and with negative net, request `12 + outstanding bond face − net` if industry can pay it all. Settle arrears, redeem the bond, leave $12, cancel the grant and reset all laws to 0 except tax at 1. Industry loses 3 trust.

### 6.4 Counting the votes

Calculate turnout using the workforce variables above, treating project counts as zero before the board opens.

| Bloc | Voter weight |
|---|---|
| Workers | `46 + min(18, W + floor(N / 8) + 2L)` |
| Main Street | `34 + min(10, 2S) + 3M` |
| Industry | `20 + min(14, floor(cumulative exports / 12)) + 3I` |

Compute the turnout-weighted mean of current support. Add `round((weighted mean trust − 50) / 5)`. Add 7 for keeping the pledge, or 13 with Government mentor, otherwise subtract 9. A kept pact adds 5, a broken one costs 12 and no pact adds zero. If net treasury is negative subtract `min(24, ceil(−net / 3) + 4)`. Round the total and clamp to 0–100. **51 or higher wins.** There is no random election roll.

The ticket's bloc gains 2 trust on victory or loses 2 on defeat. A win at the pre-ballot AAA rating gives all blocs another 1. A pact partner gains 3 trust and a permanent project if both demands hold, even on an electoral loss. Failure costs 5 trust and triggers the protest until the next ballot. Clear ticket, hearings, pact and coalition bill. Keep laws, finances and projects. Record votes, wins or defeats and a Chronicle headline. The first win opens the Government invitation, and three victories qualify for the honor.

**Reproduction check.** In First Avenue with Public services and Treasury learned, stand with Workers and hold three town meetings. Count the votes after the third three-cycle wait. The broken pledge and lower support give a defeat. Stand with Workers again, pass level 1 wages, pass level 1 clinics and hold a town meeting. Count again to win and open the partnership offer. See [election checks](../tests/progression-council.test.ts).

See [council rules](../src/economy/council.ts), [City Hall controls](../src/components/game/Government.tsx), [committee pay and care](../src/economy/jobs.ts), [labor tests](../tests/council-labor.test.ts) and [governance tests](../tests/governance-hegemony.test.ts).

### 6.5 City wire decisions

From cycle 24 with at least two freight deliveries, post a decision on **City wire** and announce it in city news. Use the first draw from `seed + cycle`, multiply by 6 and floor to select a row below, indexed from zero. The choice remains open indefinitely. Disabled choices lack the specified funds, goods or space. Pay from the answering founder's wallet. Trust changes apply to blocs, prosperity changes to all six families, and study values are before general study multipliers.

| Event | First response | Second response |
|---|---|---|
| Seasonal Flu Outbreak | **Relief clinics** automatically use 4 Medicine if held, otherwise pay employers $30. Workers and Main Street trust +4 each, prosperity +6. Medicine wholesale purchases and sales ×1.20 for 12 cycles. | **Market rate** costs 2 Workers trust and 4 prosperity. Medicine sales ×1.30 for 12 cycles. |
| Regional Rail Delay | **Emergency transit bonus** pays $25 to household payroll. Workers trust +3, freight rewards ×1.15 for 12 cycles. | **Reroute freight** adds 2 Industry trust. Freight rewards ×0.90 for 8 cycles. |
| Regional Trade Exposition | **Sponsor pavilion** pays employers $40. Sentiment +0.35, study +15, Main Street and Industry trust +4 each. Wholesale sales ×1.12 for 12 cycles. | **Pass** has no further effect. |
| Bumper Valley Harvest | **Bulk reserve** pays wholesale $20 for 10 Food. Requires 10 units in the yard and space for all 10. | **Civic feast** pays households $15. Prosperity +8, Workers and Main Street trust +3 each. |
| Regional Credit Tightening | **Liquidity backstop** pays bank $35. Sentiment +0.25, Industry and Main Street trust +4 each. Each active rival below 4 trust gains 1 trust. | **Stay liquid** changes sentiment by −0.18 and Industry trust by −1. |
| Industrial Power Surge | **Expand grid** automatically uses 2 Tools if held, otherwise pays industry $28. Powered production gains 1 unit for 12 cycles. | **Hold steady** adds 0.15 sentiment. |

While unresolved, the exposition adds 0.06 and credit tightening subtracts 0.06 from Exchange bias. Once answered, remove that pressure and apply the response. Sentiment changes clamp to −0.60…0.60 and the running value decays by ×0.75 each cycle. Temporary effects expire at the beginning of the answer cycle plus the listed duration. Retain the newest 12 decisions and log a Chronicle milestone. Schedule the next eligible decision 24 cycles after the **answer**. A room shares the event and accepts one resolution.

See [event rules](../src/economy/events.ts), [City wire](../src/components/game/EconomySidebar.tsx) and [event tests](../tests/events-chronicle-ventures.test.ts).

## 7. Exchange and brokerage

[Contents](#reading-guide) · [Access and first trade](#71-access-and-first-trade) · [Cash, equity and the order ticket](#72-cash-equity-and-the-order-ticket) · [Orders and reservations](#73-orders-and-reservations) · [Position accounting and a worked trade](#74-position-accounting-and-a-worked-trade) · [Leverage, interest and liquidation](#75-leverage-interest-and-liquidation) · [Automated execution](#76-automated-execution) · [Account profile and journal](#77-account-profile-and-journal) · [Chart and price alerts](#78-chart-and-price-alerts)

The Capital City Exchange trades one fractional security, the **Capital Freight Index (CFX)**. A player moves cash from the wallet to a separate account, chooses how much of the displayed depth to take or joins the queue at a chosen price, manages the resulting position and withdraws available cash. The Trading honor requires eight profitable round trips. Fills unlock courses much sooner. CFX has its own book and fees. Borough shares, bonds and futures belong to the city bank.

### 7.1 Access and first trade

**Phone trading.** At widths up to 800 px, the quote board links directly to the cash transfer panel if the account has no position and no positive equity. Otherwise it links to the order ticket. **Chart** on the ticket brings the price plot back into view. These controls move focus to the section, preserve the draft and leave order placement to the player. See the [touch walkthrough](../scripts/play-localized-exchange.mjs).

**Spot trading** unlocks the Exchange tab, Account profile and market settings. It requires Wholesale and 12 completed wholesale orders. Exchange permissions depend on fills and the listed prerequisites. See the [full tree](#complete-skill-catalog).

| Permission | Actions |
|---|---|
| Spot trading | Fund the account, trade at market, view charts and totals |
| Trade journal | Record ordinary order events and track profit |
| Limit orders | Post orders at chosen prices |
| Price alerts | Set thresholds |
| Advanced orders | Stage ladders, buy capacity and use conditional exits |
| Recurring orders | Schedule buys and sales |
| Margin trading | Borrow money or shares for market orders |
| Liquidation journal | Record forced liquidations separately |

Each nonzero execution increments `Trades` once, including partial fills, scheduled trades and voluntary stop or target exits. One market sweep across several counterparties gives one execution. Each subsequent fill of a posted order counts again. Forced liquidations, submissions and cancellations give zero.

**Read the board.** Green Bid is the best price a seller can take. Red Ask is the best price a buyer can take. The depth strip shows the size of the first order on each side, the spread `ask − bid` and a bar with bid fraction `bidSize / (bidSize + askSize)`. A missing side shows a dash and zero depth, hides the spread and leaves no executable price there. Hide the bar when both sides are empty. Internal marks and chart history use `buy = ask` and `sell = bid`. Substitute `1.01 × bid` for a missing ask, `ask / 1.01` for a missing bid or 1.01 and 0.99 for an empty book. Mid is their arithmetic mean. A substitute never creates a fill.

The board hint explains watching quotes or managing open stock. Show profitable positions against the goal of eight after the first win, and break-even and the exit estimate for open stock. Inspect upcoming Exchange skills and their requirements in Career. Advanced orders requires Trade journal and Limit orders. Merchant Freeport also shows campaign progress. The macro strip shows the city pressures described in chapter 8.

### 7.2 Cash, equity and the order ticket

Start with broker money `M`, signed shares `S`, net deposits `D`, fees, bases, wins and realized profit all zero. There are no orders, journal entries or active plans. Negative money is cash debt and negative stock is short exposure.

| Display or constraint | Calculation |
|---|---|
| Marked stock `V` | `S × bid` for a long, `S × ask` for a short, zero when flat. Use the internal marks above |
| Equity and trading profit | `E = M + V` and `profit = E − D`. District net worth equals bank net worth plus `E` |
| Positive capital and exposure | `max(0,M) + max(0,V)` and `abs(V)/E` if `E > 0`, otherwise exposure is zero |
| Buy commitments | `R` is the sum of remaining bid quantities times their own prices. `B` is their total quantity |
| Sell commitments | `A` is the sum of remaining ask quantities times their own prices. `T` is their total quantity |
| Available amounts | `Mc = M − R × (1 + f)` and `Sc = S − T`. Withdrawable cash is zero when short and `max(0,Mc)` otherwise |

The execution fee rate `f` is 0.0001 (0.01%). At four fills the Exchange Club offers $32 or partnership. Partnership makes `f = 0.00005`. Market maker mastery halves the current rate, giving 0.000025 with both reductions. Apply the current rate to reservations and each actual fill. Keep full precision internally. Show quantities to four decimal places at most. Broker cash uses two decimals for magnitudes ≥1, up to four below 1 and six below 0.01. Display and copy the ask rounded **up** and the bid rounded **down** to six decimals so a copied limit can reach that quote.

**Transfer.** Wallet and available balance buttons copy the exact maximum. Deposit a finite positive amount no larger than wallet cash or withdraw up to withdrawable cash. A signed transfer `a` is positive for a deposit. Subtract `a` from the wallet and add it to both `M` and `D`. A deposit first repays the exchange up to existing cash debt. Suggested amount uses wallet cash if nonzero, otherwise withdrawable cash. Round down to four decimals, fall back to the original amount if this rounds to zero, use $10 if both are zero and cap at $10. A suggested amount can still be unaffordable.

**Size the trade.** The default ticket is Buy, Market unless a schedule is active. For the starter and buy buttons use capacity `(withdrawable cash or, if zero, wallet cash) / (ask × 1.01)`. Sell buttons use the long position if positive and the buy calculation otherwise. A quote change can update buttons and estimates but leaves typed size alone.

| Capacity in shares | Initial shares | Quick sizes |
|---|---:|---|
| Below 0.1 | 0.01 | 0.001, 0.01, 0.05 |
| 0.1 to below 1 | 0.1 | 0.01, 0.1, 0.25 |
| 1 or more | 1 | 1, 10, 100 |

**Close position** fills the form with a market order for `abs(S)` in the opposite direction. The player still submits it. The preview shows the fee, total debit or net proceeds, partial quantity or a reason for rejection. If the order requires credit, the player must explicitly accept borrowing. Changing side, kind, size or price clears consent, as does submission. The receipt reports actual shares and volume-weighted price, posted remainder or IOC cancellation. A ladder receipt gives total size and step count.

### 7.3 Orders and reservations

Every size and entered order price must be greater than zero and at most `10^9`. In the preview traverse the opposite queue best first. Buy at asks ≤ the limit or sell at bids ≥ the limit. Market has no price bound. Reject an order if a proposed match would trade with the same account. Do not skip one's own order to reach an external quote behind it.

| Ticket | Execution and remainder |
|---|---|
| Market | Sweep immediately up to the requested shares. Reject zero liquidity. Discard any unfilled quantity |
| Limit · good till canceled (GTC) | Default limit mode. Fill marketable shares now, then post the rest at the entered limit until filled or canceled |
| Limit · post only | Reject any crossing, otherwise post the whole order |
| Limit · immediate or cancel (IOC) | Fill only marketable shares now and cancel the rest. A zero-fill submission is valid and warns that all will cancel |
| Ladder | Split total size equally across 2–5 GTC orders, default 2. Require an integer count `n` and `low < high`. Place both sides in ascending price order at `low + i × (high − low)/(n − 1)` for `i = 0…n−1`, setting the last price to exactly `high` |
| Schedule | One recurring plan with a price threshold, lot size and budget. See 7.6 |

Selecting Limit copies the executable side's quote. The quote button refreshes it. Selecting Ladder proposes 94% and 98% of mid for buys or 102% and 106% for sales, rounded as for a copied quote. Preview all rungs together, consuming each opposing order's depth only once. Require space for **all** rungs before placing any. A single order needs a slot only if it would post a remainder.

Let `Q` be executable quantity for market and IOC, full requested quantity otherwise. Let `C` be the sum of matched size times actual price, plus each quantity that would rest times its own limit. Preview a fee of `fC` and totals of `C(1 + f)` on buys and `C(1 − f)` on sales. Only executed amounts settle. An open order stores side, ID, price, creation time, original and remaining quantity. The active list shows the remaining shares and price with a cancel action. Subsequent fills settle the exact reduction in size at the standing price. Cancellation first unregisters the fill listener and releases the unfilled reservation, then removes the quote from the book.

#### Capacity permits

Start with two open-order slots. In Limit or Ladder buy one upgrade or finish the current group of ten with withdrawable broker money. For upgrade count `u < 72`, let `k = 2^floor(u/10)`. Capacity is `2 + 10(k − 1) + (u mod 10) × min(100,k)`. At 72 upgrades capacity becomes unlimited. The bundle advances `n = 10 − (u mod 10)` before upgrade 70. Thereafter only singles remain. For `n` purchases charge `new slots gained × (10 + u + (n − 1)/2)`, except for the final $25,000 lifetime permit. The first single costs $10 and the first bundle $145. Purchases lower equity without changing net deposits, cost basis or cumulative execution fees.

| Upgrades owned | 0 | 10 | 20 | 30 | 40 | 50 | 60 | 70 | 71 | 72 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Slots | 2 | 12 | 32 | 72 | 152 | 312 | 632 | 1,272 | 1,372 | Unlimited |

A shared room caps effective capacity at 72 slots per founder and hides further purchases at the cap. Room actions require a living, awake founder with Trading. Room order inputs and absolute transfers range from `10^−8` to `10^9`. The ticket also reports the count of other founders' bids and asks by subtracting dealer and own orders from each book side.

#### Exchange backing

There are 100,000 issued shares and $100,000 initial exchange cash. For fills, permit purchases and interest, move `max(0,M_before) − max(0,M_after)` from the broker to the exchange, reversing a negative movement. Debt remains a receivable. The Advanced reserves panel reports exchange cash and remaining float in solo play. In a room the stock readout sums all shares currently offered for sale.

For other founders sum their `A` as `peerCash`, their `max(0,S) + B` as `peerStock`, their cash debts as `peerLoans` and their short quantities as `peerShorts`. All four are zero in solo play. Available exchange cash is `X = max(0, exchange cash − peerCash)`. Available float is `F = max(0, 100000 − max(0,S) − peerStock)`. Let `Qp` and `Cp` count only shares and gross value matched directly against other founders in this preview. These trades use the counterparty's existing assets once.

- A buy requires `Q − Qp + B ≤ F + 10^−9`.
- A sale requires `Q − Sc ≤ 100000 − peerShorts` and `C − Cp + A ≤ X + 10^−9`.
- After these checks, a buy above `Mc` or sale above `Sc` requires credit. All limit modes, including IOC and ladder orders, must be funded without new borrowing.

### 7.4 Position accounting and a worked trade

Track three separate signed dollar values. `K` is the allocated cost of shares still open, `G` is lifetime realized trading profit and `P` is net spending on the whole current round trip, including partial closes and borrowing costs. Use gross value `C` of the actual fill here. Set signed shares `q` to positive size on buys or negative size on sales. Set signed debit `d` to `C + fC` on buys or `−C + fC` on sales.

1. For an opening or same-direction fill add `d` to `K`. For an opposing fill let `z = min(abs(S),abs(q))`, `b = K × z/abs(S)` and `c = d × z/abs(q)`. Set `G = G − b − c` and `K = K − b + d − c`. This allocates both entry and exit fees proportionally.
2. If old `S` is nonzero and `S + q` changes sign or becomes zero, compute `r = d × (S + q)/q`. Count one win only if the fill is voluntary or a protective exit and `r − d − P > 10^−10`. Set `P = r` and clear the protective exit. This leaves only the new side's debit after a reversal. Otherwise add `d` to `P`.
3. Add `fC` to fees, change money to `M − d` and shares to `S + q`. Update progression and any enabled journal. Unrealized profit is `V − K`. Trading analytics use `G + V − K`, which can differ from equity minus deposits by the value of purchased permits.
4. For an open position show break-even `max(0, P / (S × (1 − sign(S) × f)))`. Preview closing the full position at market against actual depth. Show estimated round-trip profit `sign(S) × exitTotal − P` only if the entire position could close without a quote error. Otherwise flag the estimate as unavailable.

**Example.** Deposit $10, buy four shares at $1 and sell two at $1.10 with the standard fee. The purchase costs $4.0004. The sale returns $2.19978, leaving $8.19938 cash, two shares, `K = 2.0002`, `G = 0.19958` and `P = 1.80062`. No win has been credited yet. Selling the last two at $1 returns $1.9998. If no other charge intervenes, final cash is $10.19918, realized profit is $0.19918 and the three fills have earned one win.

### 7.5 Leverage, interest and liquidation

Borrowing requires Trading Leverage, a market ticket, no resting orders and the manual risk checkbox when placing by hand. Compute the proposed money and signed stock after fees as `M2` and `S2`, then mark the new position at the execution average, `V2 = S2 × C/Q`. A reducing trade leaves zero stock or retains the same sign with smaller absolute size. A reversal opens new exposure.

- For increased exposure requiring credit, reject a negative `M2` if `−M2 + peerLoans > X`. Require initial equity `M2 + V2 ≥ abs(V2)/2`, equivalent to at most 2× exposure at that mark. Reducing orders bypass these two tests. The earlier backing tests still apply.
- On a time update check protective exits first, scheduled orders second, then accrue interest. If elapsed time `dt` is positive and either money or stock is negative, add `dt` to leveraged milliseconds. Debt is `max(0,−M) + max(0,−V)`. Interest is `I = debt × expm1(log1p(0.00001) × dt/60000)`, compounding at 0.001% per simulated minute. If `I > Mc` and buy cash is reserved, cancel all resting bids. Subtract `I` from cash and realized profit, add it to fees and, while stock is open, to `P`. Short interest never increases share count.
- A separate check monitors maintenance margin. A flat account or a fully funded long has no liquidation price. Otherwise `L = −M / (S × (1 − 0.05 × sign(S)))`. Liquidate a long at bid ≤ `L` or a short at ask ≥ `L`. An exposed account without leverage permission also triggers if it has a liquidation price. Cancel all open orders, defer if the exit quote fails the exchange cash liquidity test, otherwise try to close the full size at market. Actual depth can leave a residual position subject to another margin check. A forced fill pays the normal fee, cancels any schedule and earns neither a win nor a fill credit.

### 7.6 Automated execution

#### Protective exits

Advanced orders exposes a plan when stock is nonzero and no orders are resting. Choose **Fixed** or **Trailing** and 2%, 5% or 10%. The account accepts any percentage strictly between zero and 100. Arming cancels a schedule. While armed, all limits, ladders and new schedules are blocked. Market orders remain available. Disarm manually or close or reverse the position to clear it.

Use the current exit mark `m` at arming, bid for a long or ask for a short. Set the initial boundaries to `low = m(1 − p)` and `high = m(1 + p)`, with `p` expressed as a fraction. The entry price does not enter the calculation.

| Position | Fixed stop | Fixed target | Trailing stop, no target |
|---|---|---|---|
| Long | Bid ≤ low | Bid ≥ high | Raise low to `max(low, bid × (1 − p))` on favorable quotes. Trigger at bid ≤ low |
| Short | Ask ≥ high | Ask ≤ low | Lower high to `min(high, ask × (1 + p))` on favorable quotes. Trigger at ask ≥ high |

Check between simulation events using a real opposing order. Skip an empty side. On contact remember **stop** or **target** and attempt a market close. A rejected or partial close leaves that cause active. Keep trying at subsequent checks even after a price rebound. A trigger price is a decision point, so execution can span multiple prices. The board shows the latest stop, target or liquidation receipt with shares and average price until another fill or reload.

#### Recurring buys and sales

The Schedule ticket starts one plan. Choose **DCA buy** or **TWAP sell**, a limit, shares per check and a total budget. Each numeric input is in `(0,10^9]`. It reuses previous plan terms when available. Otherwise it starts with the buy quote, size preset calculated from withdrawable cash and suggested cash budget. Switching sides copies that side's quote and uses suggested cash for a buy or the entire long position for a sale. Require Advanced Trading, no active schedule, no protective exit and no short position. Buy budget in dollars must fit withdrawable cash. Sale budget in shares must fit `Sc`. Existing limit orders may coexist. A schedule reserves no assets.

Set cash transacted, shares and checks to zero, status to `scheduled` and first due time to now plus 15,000 simulated ms. At or after the due time increment checks once and set the next time to the current time plus 15,000 ms, even on a skip. There is no catch-up burst. Inspect only the first order on the opposite side. Missing or self-owned gives `empty`. An ask above the buy limit or bid below the sale limit gives `price`.

| Side | Execution for a qualifying quote |
|---|---|
| Buy | Request `min(lot, askSize)`. Let `remaining = budget − spent`. If cost including fees reaches the remainder this is the last check on success. If it exceeds the remainder, reduce size to `remaining × (1 − 4 × Number.EPSILON) / (ask × (1 + f))`. Report `cash` if debit exceeds withdrawable cash or `empty` if a nonpeer purchase plus `B` exceeds `F`. Otherwise take that lot with the price cap, add actual shares and debit including fees |
| Sell | Let `remaining = budget − shares`. Request `min(lot, bidSize, remaining)`. Preview as IOC at the floor price. Report `shares` for insufficient stock and `empty` for other failures. Otherwise take that lot, add net proceeds to the cash counter and increment shares, setting them to the exact budget on the final lot |

Successful checks return to `scheduled` until the final one sets `complete`. The statuses `price`, `cash`, `shares` and `empty` retry on the next due check. The Exchange displays terms, status, next check in rounded-up seconds, budget progress, check count, shares and average dollars paid or received per share. Stop from the Exchange or Account. Arming a protective exit, any liquidation fill or any sale fill outside the schedule, including a resting sale, sets an active plan to `canceled`. Ordinary buys leave it running.

### 7.7 Account profile and journal

The city statement shows district net worth, wallet cash, wages, broker equity and, once relevant, delivery income and count. The trading statement shows equity profit, money, signed shares, marked value, net deposits and fill count. Advanced Trading adds occupied and maximum slots. Leverage adds exposure with a warning above 1× and the liquidation price. Analytics show realized and unrealized profit, fees and profitable positions. Company registration or Investor access adds the local share value, income, invested principal, debt, each open borough holding at bid and futures with payout and cycles remaining.

Each journal license records only future qualifying events. Keep **120 entries total**, newest first across both licenses. Each row stores a monotonic entry ID, order ID, simulated timestamp, event kind, side, quantity, price, gross cost and `G + V − K` at recording. The Account sidebar splits ordinary history and forced liquidations into separate lists.

| Event | Recording rule |
|---|---|
| `submitted` | Each limit order, including each ladder rung and IOC, at original size and limit with zero cost. Market tickets omit this event |
| `partial-fill`, `filled` | Actual nonzero executions at volume-weighted price. Include immediate and later fills. A partial market sweep is partial even though no shares rest. Scheduled fills use `filled` |
| `canceled` | Unfilled remainder of a canceled order or IOC at its limit and zero cost |
| `stop`, `target` | Each actual execution following that protective trigger, recorded with ordinary Journaling |
| `liquidation` | Each forced execution with Liquidation Journaling, independent of ordinary Journaling |

For the profit curve discard submissions and cancellations, reverse the surviving list into chronological order and append the current `G + V − K`. Draw when at least one execution is recorded. Space samples evenly across 400 units, include zero in the vertical range, map the high to 4 and the low to 60 or use 32 for a flat range. Color by the current sign. With Journaling, count distinct filled order IDs over the retained executions. That count can fall as entries expire. Lifetime trade credits are separate.

A save retains balances, deposits, both bases, realized profit, fees, wins, upgrade count, active orders, journal and next ID, exit plan and schedule including due time. On restore clear old listeners, transient receipts and cached peer claims, then resubscribe to the restored order IDs. Peer accounts used to settle passive fills do not independently run the active player's time handlers.

### 7.8 Chart and price alerts

#### Candles and camera

On the active Exchange page rebuild candles and any enabled heatmap at a throttled 200 ms cadence. Start on **Buy** (ask) with a 1,000 ms interval, linear price scale and Live following enabled. Other quote choices are Mid and Sell (bid). These are quote candles. Executions affect the chart through changes to the book.

1. For interval `h`, align the first bar to `floor(max(firstQuoteTime, now − 240h) / h) × h`. Iterate by `h` through now inclusive, allowing a current incomplete bar. Panning does not expand this data window.
2. Open each bar at the last quote at or before its start, falling back to the earliest quote. Include the open in both extremes and update high, low and close from changes strictly after the start through `min(now, start + h)` inclusive. With no change all four prices coincide.
3. Draw each bar at the center of its time slot. The open-to-close body is green when close ≥ open, red otherwise. Extend the wick over the high and low. The GPU path uses 76% and 12% of slot width for body and wick, rounded to odd pixel widths with minima 3 and 1. Minimum body height is 2 pixels. The canvas fallback uses 72% body width and a one-pixel wick.
4. Initialize the viewport at session start through 60 seconds later and price 0–1.3. When following, use up to the last 60 bars. Start at the oldest of these and span `1.15 × h × max(12, count)`. Pad both price extremes by `max(0.18 × (high − low), 0.002 × high)` with a zero floor. A manual time or price move disables following. **Live** restores it.

Hover or focus to reveal the toolbar. Hovering the plot marks time and price and inspects historical depth. The last close has its own price marker when in range. The price and time axes choose tick spacing `base × 2^floor(log2(160 × span / (pixels × base)))` with base 0.25 scaled price units or 25,000 ms. The optional FPS counter starts off and measures frames per elapsed second over windows of at least 500 ms.

| Input | Effect |
|---|---|
| Candle seconds | Toolbar takes a positive number and rounds seconds × 1,000 to milliseconds. The separate Settings input accepts 0.1–60 seconds in steps of 0.1 |
| Visible candles | A positive value sets the time span to that many intervals about the existing midpoint. Display to one decimal below 10, nearest integer thereafter |
| Primary drag | Shift time by `−dx/width` of its span and scaled price by `dy/height` of its span |
| Wheel | Multiply time span by `exp(0.0015 × deltaY)` about the pointer. Shift changes the price span instead. Ctrl changes both |
| Linear or log price | Use price directly or `log2(price)`, transforming back with `2^x`. During drag or wheel operations the minimum is 0 for linear and `max(previousHigh/1000, Number.MIN_VALUE)` for log. Time can start 1% of the previous span before zero. A reached lower boundary stays anchored during zoom until moved away |

#### Indicators and account levels

Compute each indicator over displayed quote history using candle closes, including the forming candle. Emit the first point only after one full window and draw points at bar centers. The indicators start off and can be combined.

| Toggle | Calculation and appearance |
|---|---|
| EMA (12) | Start at the mean of the first 12 closes. For each later close add `(2/13) × (close − EMA)` to the previous EMA. Amber line |
| SMA (20) | Arithmetic mean of the most recent 20 closes. Violet line |
| Bollinger Bands (20, 2σ) | Let `m` be SMA20 and `σ = sqrt(sum((close − m)^2)/20)` over the same window. Draw both `m ± 2σ` rails with translucent blue fill. A nonpositive lower band falls below the logarithmic plot |
| Price levels, initially on | Solid break-even line. Dashed SL or trailing TSL and fixed TP only before triggering. Dashed own bids and asks carry remaining size. If there are over 12 open orders, show the 12 nearest mid by absolute price difference. Add dashed armed alerts. Keep lines at exact prices and stagger labels at least 18 px apart while space permits |

**Price alerts.** The sidebar accepts at most four, counting triggered entries. Choose Above (default) or Below, then enter a finite price in `(0,1000000]` or copy 102% or 98% of mid to six decimals. Assign the smallest unused positive integer ID. On subsequent midpoint or alert-list changes, outside save activity, test each armed alert against a finite positive mid. Above fires at `mid ≥ price` and Below at `mid ≤ price`. No previous crossing is required. Mark hits as triggered and combine simultaneous hits into a 3.8-second city notice, including while another game tab is active. Alerts place no orders. Remove any alert or clear all triggered ones. Save alerts and chart preferences with settings.

#### Depth tools

Both depth displays start off. For strength `v` against peak `p`, linear normalization is `v/p` and logarithmic normalization is `log1p(v)/log1p(p)`. Return zero if either input is nonpositive. Price-axis scaling and volume normalization are independent.

- **Heatmap** defaults to logarithmic strength. Sample at most 384 time columns by 216 price rows, bounded by plot resolution. Reconstruct the book at the start of the visible retained interval. At each column's right edge apply all changes through that time. Sum remaining share size on both sides in each scaled price row, discarding totals ≤ `10^−10`. Stop at current time. Normalize against the largest sampled cell.
- **Depth histogram** opens beside the plot, up to 220 px or 48% of available width. Refresh at most once per 40 ms. Sample the book at cursor time or the viewport's right edge when earlier than now, otherwise use the live book. Historical inspection replays changes through the chosen timestamp and can undo them as the cursor moves backward. Group bids and asks separately by `floor(scaledFraction × rows)` over the visible price span, including the upper bound in the last row.
- **Cumulative** starts enabled with linear strength. For each row show all visible bid shares at or above it and all visible ask shares at or below it. Use one peak across both sides. **Regular** shows individual rows, smoothing the drawn series only. Set `w = min(rows, round(rows × fraction))` with default fraction 0.01 and Settings range 0.001–1 in steps of 0.001. For `w > 1` average the current row through `w` rows higher for bids and lower for asks, clipping at the edge. Hover values in regular mode report raw quantities. Cumulative hover reports cumulative quantities.

**Implementation references.** [Account and settlement](../src/economy/account.ts), [game rates](../src/routes/game/createGame.ts), [circulation](../src/economy/circulation.ts), [room rules](../src/partners/exchange.ts), [ticket](../src/components/game/MarketSidebar.tsx), [board](../src/components/game/MarketBody.tsx), [statements](../src/components/game/AccountBody.tsx), [journal](../src/components/game/AccountSidebar.tsx) and [quote formatting](../src/components/game/exchange.ts).

**Chart references.** [Game sampling](../src/routes/GamePage.tsx), [quote and depth queries](../src/market/index.ts), [history](../src/market/orderBook.ts), [price transforms](../src/market/priceScale.ts), [plot](../src/components/Chart.tsx), [renderer](../src/components/chartUtils.ts), [gestures](../src/components/chartControls.ts), [toolbar](../src/components/ChartControlsOverlay.tsx), [indicators](../src/components/chartIndicators.ts), [histogram](../src/components/OrderBookHistogram.tsx), [display settings](../src/components/game/SettingsBody.tsx), [preferences](../src/settings/settings.ts) and [alert notifications](../src/components/game/CityNews.tsx).

**Behavior checks.** [Funding and settlement](../tests/brokerage.test.ts), [advanced tickets](../tests/exchange-advanced.test.ts), [automation](../tests/exchange-automation.test.ts), [indicators and alerts](../tests/chart-overlays-alerts.test.ts) and [shared books](../tests/partners-exchange.test.ts).

## 8. Market simulation

[Contents](#reading-guide) · [What moves the index](#81-what-moves-the-index) · [Randomness and event times](#82-randomness-and-event-times) · [Quoting, matching and cancellation](#83-quoting-matching-and-cancellation) · [News and market conditions](#84-news-and-market-conditions) · [Market lab and preset catalog](#85-market-lab-and-preset-catalog) · [Trading regimes and archive presets](#86-trading-regimes-and-archive-presets)

### 8.1 What moves the index

The Exchange simulates a continuous limit order book on a unit-price index. It runs before a founder can see it. No price feed is needed during play. The [archive study](simulation-profiling.md) supplied the calibration targets. The game generates new orders from the seed. Purchases, sales, cancellations and missing liquidity move the quoted midpoint. City conditions change the propensity to buy and sell. The resulting quote feeds back into the wholesale market, brokerage rents, investment contracts, account risk and Chronicle.

The **Macro drivers** row shows the net directional adjustment and individual drivers whose signed fraction multiplied by 100 rounds to a nonzero integer. Keep the unrounded sum for simulation and clamp it to [−0.25, 0.25]. These are adjustments to order flow, never a guaranteed return.

| Driver | Contribution |
|---|---|
| Freight | Current sentiment, starting at 0. Clamp each discrete change to [−0.6, 0.6] and multiply by 0.75 each cycle |
| Fair medals | +0.01 per medal up to +0.06 |
| Strike | −0.10 while a workshop is on strike |
| Inflation | −min(0.08, cumulative money printed / 20,000) |
| Default | −0.08 while a neighbor invoice is in default |
| Credit crunch | −0.06 while the credit crunch awaits resolution |
| Expo bid | +0.06 while the expo bid awaits resolution |

Delivering freight adds 0.20 sentiment. Expiry removes 0.12 per order. Successful public works and each completed expansion landmark stage add 0.30. A failed public works deadline costs 0.25. Civic decisions add their chapter 6 adjustments. Do not count ordinary Exchange Tower stages as expansion stages.

For two market-order attempt rates B and S, transfer `min(B,S) × bias` from S to B. Apply the city adjustment after parameter effects, then use the same operation again with `0.75 × institution`. The latter represents a larger trader filling one side over time. On its first tick choose +1 or −1 with equal probability. On later ticks redraw with probability `1 − exp(−tradingMs / 2500)`, allowing a redraw of the same side. Each transfer preserves total attempt rate. With rates 1.1 and 1.1 and a +20% city adjustment, the pair becomes 1.32 and 0.88. A buying institution makes it 1.98 and 0.22 before excitation.

### 8.2 Randomness and event times

Use JavaScript double precision and unsigned 32-bit seed state. For deterministic replay retain the RNG state, exact clock deltas and ordering of inputs. A seed alone reproduces terrain but does not force the same prices if the sequence of actions or frame durations changes. Sleep length, basic goods yields and trading draw from the game stream. Systems calling a local seeded generator start a separate stream each time.

```text
U() — Mulberry32, >>> is zero-fill right shift, imul uses the low 32 bits
state = (state + 0x6d2b79f5) >>> 0
v = imul(state XOR (state >>> 15), state OR 1)
v = v XOR (v + imul(v XOR (v >>> 7), v OR 61))
return ((v XOR (v >>> 14)) >>> 0) / 4294967296
```

Draw a Bernoulli by comparing U() < p. Uniform integers include the lower bound and exclude the upper. An exponential wait of mean m is `−m ln(1−U())`. For each normal draw use two fresh uniforms in order, `Z = sqrt(−2 ln(1−U₁)) cos(2πU₂)`. A lognormal draw with median a and log deviation b is `a exp(bZ)`. Trading converts an arithmetic mean m and standard deviation s to `r = 1 + (s/m)²`, `a = m / sqrt(r)`, `b = sqrt(ln r)`. Return 0 for zero mean. Uniform alternatives use `m ± s√3`, clipping the lower endpoint to the allowed minimum before sampling. The settings called variance are **standard deviations** here.

The event clock uses six intensities. Entries are attempts per trading second. In this fixed order, M means market sweep, L means limit placement, C means cancel, and +/− means buy/sell side. The last six columns give the increment to each target rate immediately **after** handling an accepted source event.

| Source | Base | Half-life (s) | M+ | M− | L+ | L− | C+ | C− |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| M+ | 1.1 | 1.5 | .29 | 0 | .014 | .026 | 0 | .05 |
| M− | 1.1 | 1.5 | 0 | .29 | .026 | .014 | .05 | 0 |
| L+ | 9 | 1.2 | 0 | 0 | .04 | .02 | .035 | 0 |
| L− | 9 | 1.2 | 0 | 0 | .02 | .04 | 0 | .035 |
| C+ | 17 | .8 | 0 | 0 | .04 | 0 | .055 | 0 |
| C− | 17 | .8 | 0 | 0 | 0 | .04 | 0 | .055 |

1. Set the frame end to old game time + dt. Trading time is dt × activity (1 solo, 1/20 in a shared world). Apply parameter events first. Each target has decay `d = ln(2) / halfLife`. Zero half-life disables that target's excitation and clears its accumulated excess. Use nonnegative increments. If a row's sum of increment / target decay exceeds 0.76, rescale that row proportionally to 0.76, excluding disabled columns.
2. Start excess rates at zero on founding. For each proposal sum the adjusted base and current excess across all six channels as H. If zero, stop. Draw an exponential wait of mean 1/H seconds. Multiply each excess by `exp(−d × elapsedSeconds)` through this wait or the remaining frame, whichever is shorter. If the proposal reaches or exceeds the frame end, stop.
3. Recompute the sum as h. Accept with probability h/H. For acceptance select a channel by subtracting its current rate from a uniform draw in [0,h) until the remainder is ≤0. Before handling the event, advance game time by the full trading gap since the last accepted proposal divided by activity. Rejected proposals consume time too.
4. Attempt the event, then add its excitation row even if it did not transact. Repeat until the interval is spent. Advance the clock by any positive remainder to the original end and retain excess across frames.

### 8.3 Quoting, matching and cancellation

Start with empty sides, next order ID 0, revision 0 and trend price 1. The buy quote is the lowest ask. The sell quote is the highest bid. With both sides missing use ask 1.01 and bid 0.99. With only bids use ask = bid × 1.01. With only asks use bid = ask / 1.01. Mid is their arithmetic mean. Indicative quotes support charts and maker placement but cannot fill a trade. Show a dash where a real side is absent.

**Matching.** Resting bids sort by ascending price, asks descending, both with descending ID at the same price. Consume from the end for price then time priority. Each take consumes an ID. A make consumes its own ID first and calls take with the limit, consuming another ID. Sweep the opposite side up to requested size until empty or a price violates the inclusive limit. Charge resting price × quantity for each fill. Commit removes and the possible final partial fill in a single change set. A limit's nonzero remainder joins as a separate add. Each nonempty change set advances the revision and notifies the owners of the affected IDs. Cancellation removes only the residual size. For example, asks of 2 at $1 and 4 at $1.02 cost $5.06 to buy 5 at market and leave 1 at $1.02. A buy limit of $1.01 for the same 5 would consume 2 and rest 3.

**Market makers.** Cash and stock begin at 100,000 each. In a city use the exchange sector's cash and issued shares less positive founder holdings and applicable peer claims. For each side, free is max(0, total − reserved). Reserve price × size for a bid or size for an ask. Release the corresponding reservation on a partial fill, full fill or cancel. NPC-to-NPC city fills only release reservations. Player settlement updates actual backing once. Standalone simulation tracks its own two asset balances.

- **Sizes.** Baseline size is lognormal with arithmetic mean 200 and SD 3,200. Cap lognormal sizes at 25 × mean. Normal sizes use the absolute draw with an epsilon floor. Uniform sizes have a positive lower bound. Draw sizes after computing limit prices, before checking market-order affordability.
- **Sweeps.** Clip sales to free stock. For buys walk actual asks to find the quantity affordable with free cash, allowing a fractional last fill. Simulated buys cannot pay more than the nearest simulated ask ×1.003, and simulated sells cannot go below the nearest simulated bid /1.003. Substitute the trend price if that maker side is empty. This stops a distant player quote alone from moving the reference price. Unfilled sweep volume expires.
- **Cancels.** Attempt with probability reserved / total for the side, or zero without capital. Select among simulated orders only, sorted by ascending price on both sides, newer IDs first at equal price. For n > 1 draw an index with mean `0.5(n−1)` and SD `0.29n` using the baseline uniform distribution with lower endpoint clipped to 0. Clamp to [0,n−1] and round. Use index 0 for a single order. The stored candidate count of 64 does not control this direct draw.

**Limit placement.** Skip the event at 1,024 simulated orders on that side. Otherwise compute `return = mid / trend − 1` and update `trend += (mid − trend) / 32`. Attempt with probability free / total on that side. Let x and y be the current excess rates for market buys and sells. Use the actual book revision for the cohort. Before adding the new event's excitation compute the following.

```text
s = +1 for buys, −1 for sells
cohort = +1 if revision mod 5 < 3, otherwise −1
tilt = cohort × s × clamp(8 × return, −0.20, +0.20)
skew = s × (x − y) / (2 + x + y)
gap = ask − bid
pImprove = maxFraction × (1 − exp(−ln(2) × gap × exp(2.25 × skew) / (mid × halfRate)))
```

Baseline maximum fraction is 0.85, half-rate distance 0.016 and inside mean distance 0.005. For an improvement, set `m = mid × insideMean × (1 + tilt)`. Move the same-side quote into the gap by `−0.6m × ln(1 − U() × (1 − exp(−gap/m)))`. Add to bid for buys, subtract from ask for sells. When the reciprocal mean is below 1e−9 use 0.6 × U() × gap. Otherwise, for placement outside the spread, draw a distance with mean 0.005 and SD 0.014, lognormal by default. Use `k = 1 + max(machine epsilon, abs(distance)) × (1 − tilt)`. Bid at bid / k or offer at ask × k. Clip size to free cash / price or free stock. Skip nonpositive size. Reserve and register the resting order with ID, side, price, remaining size and creation time.

### 8.4 News and market conditions

Draw independent exponential arrival gaps with mean 75 seconds inside each parameter update. Use trading time for this update, including the 1/20 rate in multiplayer. For zero activity advance only the game clock. Leave the generator, regime, news, institutional side and excitation unchanged. Before adding new triggers, decrement existing start delays and fade active effects by `2^(−activeTime / halfLife)`. Remove a fading instance once every absolute component is at most 0.001. Keep delayed instances. For a new scenario subtract the portion of the current frame since arrival from each start delay, floored at zero. New effects enter at full strength. Add simultaneous log adjustments including the current regime. Clamp each combined log multiplier to [−1, 1], exponentiate and multiply the affected baseline parameter. Clamp maximum improvement fraction to [0,1]. Capital flow is zero in the supplied scenarios.

Draw one of ten slots uniformly using the order below. A **rush** adds 0.55 to both market-order log rates. **Recovery** subtracts 0.30 from log half-rate distance and 0.20 from log inside mean. For slots 1–5 draw the half-life itself from an exponential with the listed mean. Slots 9–10 use fixed half-lives.

| Slot | Trigger | Change and duration in seconds |
|---:|---|---|
| 1 | Buying interest | M+ +0.45, M− −0.15, mean 18 |
| 2 | Selling interest | M− +0.45, M+ −0.15, mean 18 |
| 3 | Rush | Rush and log half-rate +0.40, mean 12 |
| 4 | Wider placements | Log distance mean +0.30, log distance SD +0.35, log inside mean +0.30, mean 25 |
| 5 | Recovery | Recovery, mean 30 |
| 6–8 | Regime change | Three equally likely slots with the same effect. Change the trading regime as specified in §8.6. Keep current shocks, scheduled scenarios and base settings. |
| 9 | Rush then recovery | At 0, rush and log maximum fraction −0.35 for half-life 12. At 15, recovery for half-life 25 |
| 10 | Withdrawal then recovery | At 0, both cancellation log rates +0.30 and log distance SD +0.20 for half-life 20. At 10, rush for half-life 15. At 30, recovery for half-life 30 |

A frame can contain more than one draw. Process each in chronological order, including further regime transitions, before using that frame’s effective rates.

### 8.5 Market lab and preset catalog

Visit `/simulation` on the development server to run a standalone book. It has a separate random seed, clock and $100,000 / 100,000-unit maker balance. It advances 200 ms per 200 ms timer tick. It has no district macro adjustment. The chart opens on one-second mid quotes with linear prices, cumulative histogram and frame-rate display on, heatmap off. Chart controls change history levels, interval and fanout, initially 5, 100 and 5. Market controls edit distributions, placement and cancellation parameters, rates, half-lives and individual matrix cells. **Apply** replaces the model parameters and distribution choices while preserving existing orders, holdings, time, history, news and regime. Select a card when all three distributions and its base parameters match. Returning from another tab retains the match. A manual edit can leave no card selected. The 16 cards start with Baseline, then the three profiles in §8.6, then the twelve diagnostic presets below.

The lab grants Liquidation journal with all prerequisites and deposits the entire $10,000 starting wallet at the broker. The ticket accepts a signed size, positive for buy and negative for sell, at market or a good-till-canceled limit. Display portfolio, capital, net worth, leverage, liquidation, active orders and history. Maintenance margin starts at zero, fee at 0.0001 and debt capitalization at 0.00001. A lab-only input quirk makes editing the fee resolve to zero.

**Reading the cards.** Rates and half-lives follow the six-channel order in §8.2. Distance and size pairs are mean/SD. Cancellation pairs are normalized center/SD. The three letters are the distance, size and cancellation distributions, with L lognormal, N normal and U uniform. The twelve diagnostic presets after the archive profiles use half-rate 0.01, maximum fraction 1 and inside mean 1. Baseline uses §8.3.

| Preset | Rates per second | Half-lives in seconds | Distance | Size | Cancel | Draws |
|---|---|---|---|---|---|---|
| Baseline | 1.1 1.1 9 9 17 17 | 1.5 1.5 1.2 1.2 .8 .8 | .005/.014 | 200/3200 | .5/.29 | LLU |
| No movement | 0 0 20 20 0 0 | 0 0 1 1 0 0 | 0/.1 | 100/40 | .5/.29 | NNU |
| Calm Depth | 4 4 110 110 4 4 | 0 0 1.4 1.4 .08 .08 | .035/.012 | 80/18 | .5/.35 | NNU |
| Thin Book | 14 14 13 13 8 8 | 0 0 1 1 0 0 | .38/.18 | 35/20 | .5/.45 | UUU |
| Bull Momentum | 80 18 65 45 8 22 | 0 0 1 1 0 0 | .1/.045 | 115/35 | .35/.22 | NNN |
| Bear Panic | 12 95 18 70 55 12 | 0 .35 1 1 .18 .08 | .18/.12 | 120/55 | .7/.18 | UNN |
| Mean Reversion | 35 35 75 75 8 8 | 0 0 1 1 0 0 | .08/.03 | 90/24 | .5/.3 | NNU |
| Quote Stuffing | 8 8 120 120 85 85 | 0 0 .08 .08 .04 .04 | .05/.02 | 30/10 | .5/.5 | UUU |
| Whale Prints | 25 25 35 35 6 6 | 0 0 1 1 0 0 | .16/.06 | 180/120 | .5/.35 | NNU |
| Passive Shelves | 14 14 115 115 7 7 | 0 0 1 1 0 0 | .12/.025 | 130/28 | .15/.16 | NNN |
| Toxic Flow | 45 45 32 32 45 45 | 0 0 1 1 0 0 | .22/.14 | 105/45 | .75/.2 | UNN |
| News Burst | 100 65 55 45 25 35 | .08 .08 .18 .18 .06 .06 | .14/.11 | 140/70 | .55/.26 | NNN |
| Passive Mirror | 6 6 135 135 6 6 | 0 0 1 1 0 0 | .06/.02 | 75/20 | .5/.35 | NUU |

**Preset excitation.** In each entry the source precedes the arrow and each target is followed by its added rate. Omitted entries are zero. Apply the zero half-life rule and the 0.76 row bound from §8.2 even when a card specifies a larger raw value.

| Preset | Nonzero source rows before adjustment |
|---|---|
| No movement | None |
| Calm Depth | M+ → M+ .25, L+ .12, C− .02<br>M− → M− .25, L− .12, C+ .02<br>L+ → L+ .08, L− .09<br>L− → L+ .09, L− .08<br>C+ → L+ .08, C+ .02<br>C− → L− .08, C− .02 |
| Thin Book | M+ → M+ 1.4, L+ .06, C− .35<br>M− → M− 1.4, L− .06, C+ .35<br>C+ → M− .12, C+ .55<br>C− → M+ .12, C− .55 |
| Bull Momentum | M+ → M+ 1.6, L+ .45, C− .35<br>M− → M− .55, L− .12<br>L+ → M+ .18, L+ .12<br>C− → M+ .2, C− .2 |
| Bear Panic | M+ → M+ .35<br>M− → M− 1.8, L− .35, C+ .7<br>L− → M− .2, L− .12<br>C+ → M− .55, C+ .8 |
| Mean Reversion | M+ → M+ .12, M− 1.2, L− .35<br>M− → M+ 1.2, M− .12, L+ .35<br>C+ → L+ .22, C+ .05<br>C− → L− .22, C− .05 |
| Quote Stuffing | L+ → L+ .4, L− .18, C+ .65<br>L− → L+ .18, L− .4, C− .65<br>C+ → L+ .35, C+ .95<br>C− → L− .35, C− .95 |
| Whale Prints | M+ → M+ .9, L+ .25, C− .25<br>M− → M− .9, L− .25, C+ .25 |
| Passive Shelves | L+ → L+ .18, L− .12<br>L− → L+ .12, L− .18<br>C+ → L+ .2<br>C− → L− .2 |
| Toxic Flow | M+ → M+ 1, L+ .08, C− 1.1<br>M− → M− 1, L− .08, C+ 1.1<br>L+ → C+ .35<br>L− → C− .35<br>C+ → M− .25, C+ .7<br>C− → M+ .25, C− .7 |
| News Burst | M+ → M+ 1.65, M− .25, C− .55<br>M− → M+ .25, M− 1.35, C+ .55<br>C+ → C+ .6<br>C− → C− .6 |
| Passive Mirror | M+ → M+ .18, L− .2<br>M− → M− .18, L+ .2<br>L+ → L+ .08, L− .32<br>L− → L+ .32, L− .08<br>C+ → L+ .2<br>C− → L− .2 |

### 8.6 Trading regimes and archive presets

Start **Active**. When the trigger in slots 6–8 fires from Active, draw another uniform. Move to **Calm** below 0.5 or **Turbulent** otherwise. From either of those regimes return to Active at the next regime trigger without an extra draw. The mean interval between transitions is 250 trading seconds. Keep the preset, outstanding shocks and existing book. Save the regime with the orchestrator. Select the **Tape** badge beside Macro drivers to inspect how the current market affects execution. Calm means tighter spreads and potentially slower fills for resting orders. Active describes balanced turnover. Turbulent means fast sweeps and cancellations that can spread one execution across several prices.

| Regime | Market rates | Maker rates | Cancel rates | Distance multiplier |
|---|---:|---:|---:|---:|
| Calm | .65 | 1.08 | .90 | .85 |
| Active | 1 | 1 | 1 | 1 |
| Turbulent | 1.38 | 1 | 1.12 | 1.15 |

Multiply both sides equally. Distance applies to mean and SD outside the spread, inside mean and half-rate distance. Combine each multiplier's natural logarithm with news effects, clamp the summed log effect to [−1,1] and exponentiate. The three extra **lab** presets represent different market conditions. They do not create additional tradable instruments in the city.

| Archive preset | 1 s volatility in bp | Spread in bp | Size coefficient of variation | Trade sign lag-one correlation |
|---|---:|---:|---:|---:|
| Gold Tape (XAU) | .279 | .027 | 4.989 | .568 |
| Equity Session (NVDA / GOOGL) | .353 | .534 | 2.692 | .356 |
| Crypto Momentum (BTC / ETH / SOL) | .833 | .065 | 7.785 | .936 |

The [archive panel](../scripts/market-panel.mjs) covers eight one-hour sessions on six UTC dates, with 66 usable instrument-hours out of 72. Gold uses only XAU. Equity pools NVDA, GOOGL, META and BABA. Crypto pools BTC, ETH and SOL. These pooled medians are inputs to the [profile function](../src/simulation/archivePresets.ts). Clone Baseline and set `d = sqrt(volatility / .608)`. Multiply distance mean, distance SD and inside mean by d. Multiply half-rate distance by `.75 + .25 × sqrt(spread / .345)`, size SD by `sqrt(sizeCV / 4.5)` and both market rates by `sqrt(d)`. Set each market-order excitation diagonal to `.24 + .065 × signCorrelation`. Keep lognormal distances and sizes with uniform cancellation. A basis point (bp) is 0.0001 of the price. The profiles compress the range for readable candles. The simulated index still exhibits larger one-second moves, wider spreads and more persistence of absolute one-minute returns than the archive. See the [calibration report](simulation-profiling.md) for the observed differences.

**Implementation references** · [RNG](../src/rng.ts) · [distributions](../src/distributions.ts) · [baseline](../src/simulation/types.ts) · [news](../src/simulation/orchestrator.ts) · [event loop](../src/simulation/index.ts) · [placement](../src/simulation/orderPlacement.ts) · [cancellation](../src/simulation/cancellation.ts) · [capital](../src/simulation/capital.ts) · [matching](../src/market/index.ts) · [book](../src/market/orderBook.ts) · [lab presets](../src/components/MarketPresets.tsx) · [lab ticket](../src/components/Order.tsx) · [calibration tests](../tests/market-calibration.test.ts)

## 9. The Night Line, landmarks and succession

[Contents](#reading-guide) · [The Night Line](#91-the-night-line) · [Building the skyline](#92-building-the-skyline) · [Optional metropolitan megaprojects](#93-optional-metropolitan-megaprojects) · [Inheritance and the city record](#94-inheritance-and-the-city-record)

### 9.1 The Night Line

In solo First Avenue, open **Work → The Night Line** after orientation with the Night Line skill. Ruby wants a train for workers after closing. A sponsor wants to use the same service for commerce. Each of three chapters offers one untimed neighborhood assignment and a timed Express assignment using any license the founder holds. The previous choice changes the next scene. Each signed-off choice changes the rest of the generation.

| Chapter | Local assignment and lasting benefit | Express project and lasting benefit |
|---|---|---|
| A light on Platform Six | Print a petition, 6 paper shifts. Restore 6 hunger every fourth total paid shift | Run a payroll train. Multiply ordinary shift wages by 1.2 |
| One carriage left | Open a night school, 8 library shifts. Add 2 study per library shift | Add a lumber car. Fourth freight shifts grant 2 timber instead of 1 |
| The first midnight train | Open Ruby's clinic, 12 freight shifts. Every eighth cycle while awake gain 6 Calm and 2 Health. Both sides of the Food market ×1.15 | Operate a parcel office. Every eighth cycle while awake collect $8 from employers. Both sides of the Tools market ×1.15 |

| Express license | Measure the increase in | Platform | Carriage | Charter |
|---|---|---:|---:|---:|
| Entrepreneurship | Freight deliveries | 2 | 3 | 5 |
| Trading | Profitable closed positions | 1 | 2 | 3 |
| Handwork | Paid shift metric | 10 | 16 | 24 |
| Engineering | Inventions sold at auction | 1 | 2 | 3 |
| Management | Crew jobs completed | 2 | 4 | 6 |
| Investment | Net finance income, in cents | 200 | 500 | 1,000 |
| Science | Library shifts | 7 | 12 | 18 |
| Personal development | Healthy waking cycles | 8 | 12 | 18 |
| Government official | Bills passed | 1 | 2 | 3 |

**Edition selection.** When no assignment is active, take the first briefing, refresh on the next chapter's opening cycle and otherwise at least 12 cycles after the prior briefing. Compare whole wallet dollars, Handwork, deliveries and cumulative losses against that briefing. Losses sum expired freight, failed company projects, company strikes, missed fairs and electoral defeats.

- **Relief service** wins priority if any need is below 40, or cash is below $2 with less than 1 Food, or losses increased, or previous cash was at least $20 and current cash fell below 60% of it. A missed Express also forces relief until sign-off. Multiply goals by 0.65 and allow Express 60 cycles. Once per chapter, including during an active relief assignment, take $5, 25 hunger and 15 Calm.
- **Extra edition** applies otherwise with any honor or gains of at least 3 deliveries, $40 cash or 20 shifts. Multiply goals by 1.5 and double checks. Express has 40 cycles.
- **Regular service** uses base goals and checks. Express has 40 cycles.

Round a scaled goal up, including the Investment target in cents. Freeze mood and the chosen counter at signing. Progress is the current counter minus this baseline, clamped to the target range. The player can collect immediately on reaching the target. Each subsequent story tick secures a completed assignment permanently before checking expiry. Otherwise reaching the Express due cycle clears the assignment, increments misses, refreshes the briefing and allows a retry. The player keeps their ordinary wages. Sleep and skips use deadline time. Relief aid resets only after success.

**Sign-off** pays chapter number (1–3) × $6 Local or $15 Express, with the edition multiplier. Save the choice, clear late and active status, and wait six cycles. After the third sign-off count Express choices. Zero gives *The people's railway*, one *The midnight market*, two *The Riverside Limited*, three *The city that never sleeps*. The album remembers the ending. The route effects still depend on the exact sequence.

### 9.2 Building the skyline

Open **City → Landmarks**. The first tower stands in Riverside. The other three require development rights in their own boroughs. Each stage is sequential within its landmark. Cumulative achievements survive stage payment. Materials and cash are consumed.

| Landmark and stage | Gate at groundbreaking | Cash | Materials |
|---|---|---:|---|
| Exchange Tower 1 · Foundation | 3 deliveries | $140 | 20 timber, 12 Food |
| Exchange Tower 2 · Trading floor | 7 deliveries | $480 | 16 Tools, 12 Medicine |
| Exchange Tower 3 · Skyline | 12 deliveries | $1,400 | 16 Engines, 24 Medicine, 40 Food |
| Grand Terminal 1 · Ironworks | Local tool shop and 220 local units made | $1,800 | 120 timber, 48 Tools |
| Grand Terminal 2 | Local depot and 350 units exported | $5,200 | 125 Tools, 40 Engines |
| Grand Terminal 3 | Local motor works and 3 public works wins | $11,500 | 280 timber, 220 Tools, 100 Engines |
| Metropolitan Hall 1 · Uptown | Local park and 20 local tenants | $2,400 | 160 Food, 150 timber |
| Metropolitan Hall 2 | Local Institute and 3 technologies | $6,400 | 120 Medicine, 160 Tools |
| Metropolitan Hall 3 | Local apartments and 65 local tenants | $16,500 | 450 Food, 260 Medicine, 70 Engines |
| Empire Spire 1 · Crown Heights | Local brokerage and 45 deliveries | $18,500 | 180 Engines, 260 Tools |
| Empire Spire 2 | Local windmill and 5,200 local units made | $32,000 | 350 Engines, 320 Medicine, 400 timber |
| Empire Spire 3 | Local depot and 3 gold fair medals | $65,000 | 640 Engines, 700 Tools, 900 Food, 500 Medicine |

Pay each Exchange Tower stage in full with all materials. Each adds 24 storage per good before multipliers. The third triggers the first solo victory and enables World's Fairs, subject to the depot and route conditions in §§3.7 and 4.2.

For an expansion, the required building only has to exist unpaused in that borough. Local population is current occupancy, local production is cumulative workshop output. Exports, deliveries, technology count, summed public project wins and fair medals are citywide for that founder. Pay once to open the site and send as many whole units of each required good as are on hand, even if none are available yet. Later deliveries need at least one eligible unit. Do not charge again or recheck the initial threshold. The last delivery advances the level, clears the site, adds 0.30 freight sentiment and records the stage. Completing all four landmarks displays the final population, deliveries and medals.

### 9.3 Optional metropolitan megaprojects

Finish any one landmark or use Open City. Select a project and fund one stage at a time in Landmarks. Each stage needs the entire payment and cargo at once. There is no construction timer. Projects can coexist. Each stage adds a headline. Stage two keeps stage one's benefits. The percentages below give the total at that stage.

| Project | Stage | Cash and goods | Permanent result this generation |
|---|---:|---|---|
| Transcontinental Terminal | 1 | $1,200, 40 timber, 20 Tools, 8 Engines | Rail leg −1 cycle, minimum 1. Freight rewards ×1.15 |
| | 2 | $4,500, 100 timber, 60 Tools, 24 Engines | Freight rewards ×1.30. Depot export rate ×2 |
| Central Reserve Vault | 1 | $1,500, 30 Medicine, 25 Tools, 10 Engines | Storage ×1.25, floor after scaling. Improve municipal rating by one grade up to AAA |
| | 2 | $5,000, 80 Medicine, 70 Tools, 30 Engines | Storage ×1.50. Wholesale sale prices ×1.15 |
| Grand Observatory | 1 | $1,000, 40 Food, 30 Medicine, 12 Tools | Study ×1.5. Skip Food spoilage on heat-wave checks |
| | 2 | $3,800, 80 Food, 60 Medicine, 30 Tools, 15 Engines | Study ×2. Pharmacies and motor works gain 1 output per batch |

### 9.4 Inheritance and the city record

In solo play outside Open City, learn Professional honors and collect at least one honor in the time card to open retirement, or use the victory dialog. Opening succession also attempts to claim the Entrepreneurship honor. Preview the grant, name the child, choose an optional apprenticeship among collected honors and select one published handbook when available. The first honor and first handbook are preselected. Closing the chooser leaves the city running. Confirming creates a **new First Avenue city** at cycle 0 on a fresh seed. Reset property, inventory, positions, policies, progress, needs, story and city accounts to their founding states. Keep preferences, family history, the Chronicle and the separate manual checkpoint.

```text
new legacy = old legacy
           + max(1, completed Tower flag + number of non-Entrepreneur honors)
           + fair gold medals
           + number of completed expansion landmarks
new wallet grant = $50 × new legacy
```

A first-generation founder with the Tower, Science and Entrepreneurship honors, one other completed landmark and two medals leaves 5 legacy points, or $250. A selected apprenticeship grants the chosen skill and its prerequisites. A family handbook grants its technology immediately, even without the research chain, but does not count as a publication. The grant does not depend on cash at retirement.

The album shows the number of earned crests and lists active ones. Open its question mark to see all four requirements, effects and current status. The album prepends a record and keeps the newest 20 ancestors. Record name, generation, world seed, floored operating revenue, delivery count, completed landmarks, medals, collected honors, Night Line ending and shift income rounded to cents. Recompute the following **once per crest**, using totals in that rolling window, excluding the current player. A crest can disappear when the qualifying record ages out.

| Crest | Combined threshold | Effect |
|---|---|---|
| Founding Patron | 2 landmarks | ×0.85 building price before rounding up |
| House of Letters | 2 honors | ×1.25 study, multiplicative with the Observatory |
| Civic Laureate | 1 gold medal | ×1.10 freight reward before rounding |
| Golden Lineage | 40 deliveries | +20 storage per basic good before the Vault multiplier |

Show the rewind panel once a snapshot exists. In a solo game, the Multiplayer button opens the same lobby as the title screen. Shared games put the active room controls directly in Settings.

**Settings → City Chronicle** appears with the first reading or event. Show the timeline only after the first milestone. The city takes one sample on every cycle divisible by 4 and retains the last 48 in chronological order across generations. Store generation, cycle, gross revenue, current Exchange mid, apartment population summed over boroughs, mean prosperity and cumulative money printed. Plot the first four economic readings as separate sparklines with latest values. Printed money is recorded without its own chart. Keep the 24 newest headlines in reverse order, stamped by generation and cycle. Triggers are landmark stages, megaproject stages, gold medals, election results, civic event choices and succession. The family postcard is a local snapshot of the current run.

**Implementation references** · [Night Line](../src/economy/story.ts) · [chapter text and endings](../src/i18n/game/story.ts) · [landmarks](../src/economy/metropolis.ts) · [funding and succession](../src/economy/district.ts) · [crests](../src/economy/campaign.ts) · [family UI](../src/components/game/Family.tsx) · [Chronicle](../src/economy/chronicle.ts) · [dynasty checks](../tests/metropolis-endgame-dynasty.test.ts)

## 10. Playing together

[Contents](#reading-guide) · [Founders and invitations](#101-founders-and-invitations) · [What each founder owns and sees](#102-what-each-founder-owns-and-sees) · [The authoritative turn](#103-the-authoritative-turn) · [One exchange and one money supply](#104-one-exchange-and-one-money-supply) · [The Company board](#105-the-company-board) · [Handbooks, Founder Gazette and joint ventures](#106-handbooks-founder-gazette-and-joint-ventures) · [Synchronization, storage and departure](#107-synchronization-storage-and-departure)

### 10.1 Founders and invitations

Choose **Play together** on the title screen or **Settings → Multiplayer** in a game. The `/partners` entry page becomes `/game` after joining. A room has one to four independent founders on First Avenue. Players compete for land, workers, household purchases, contracts and exchange liquidity. They can also link production chains, work for each other, trade knowledge and fund joint projects. There is no team score or multiplayer victory screen.

| Starting point | Opening position |
|---|---|
| No started First Avenue campaign | Open a fresh classic city with a random seed. The server draws an integer from 1 through 4,294,967,295. Direct hosting uses the browser's random unsigned 32-bit value with a low 32-bit timestamp fallback. |
| Started First Avenue | Host a copy of the active game. Keep its time, seed, business, founder progression and compact market. Replace founder and campaign names, reset The Night Line and use default simulation settings with that seed. Red takes any pending council ticket and open invoice. |
| Guest | Create a fresh classic founder without the host's property, cash, training or deliveries. Copy city time, cycle, seed, market, simulation, market events and common city state. Set birth time to arrival. |
| Returning member | Restore that seat's continuing business. Red lands in Settings to invite guests. Others land on their own home tab or choose a starting path on their first visit. |

The name field trims input and allows 24 characters. The engine allows up to 32, requires nonblank text and rejects ASCII controls and DEL. Seats fill in order, Red `#fd8872` as permanent host, Blue `#75caff`, Gold `#ffc55d`, Green `#6be1ab`. Away founders keep their seats. Company names can change independently.

The host chooses the starting position. A copied save must pass the ordinary `capital-city/6` validation, be started in classic mode, have time ≤ 10¹² ms and seed ≤ 4,294,967,295, and reconcile cash and every exchange order. The per-founder limits at opening and after play are 512 plots, 1,024 roads and 512 blueprint cells, finite inventory quantities and a nonnegative wallet. Prior solo play is not replayed for verification.

Entering keeps a separate in-memory snapshot of the local game. **Return to solo** restores it, leaving the seat intact. Local display preferences survive entry. The shared clock runs at 1×. Solo save controls, pause, time skip, rewind, scenario rules, story decisions, succession and the victory dialog are unavailable. Honors still accumulate.

#### Server

The web lobby defaults to **Server**. Desktop file builds open the web lobby externally for this mode, leaving the desktop save on the device. Open a world, copy the private 16-digit hexadecimal invitation and share it. The guest enters a name and code and chooses **Join world**. The client removes whitespace and hyphens and uppercases the code.

**Your worlds** lists memberships by latest update with the host's name and seed. The same browser can resume an existing seat even when invitations are locked. The invite alone cannot recover someone else's seat. Red can lock or reopen invitations, generate a new code, or confirm removal of a guest, which also changes the code. These controls leave other seats connected. A server city can run while red is away.

#### Direct (P2P)

Desktop defaults to **Direct (P2P)**. Red hosts on the local device and selects **Invite guest** or **Reconnect a guest**. The guest pastes the host invite, enters a name and selects **Create reply code**. Red pastes that reply and selects **Connect guest**. Only one handshake can be pending. Canceling or locking closes it. Direct connections may reveal network addresses, so the interface recommends trusted peers.

On connection the host sends the city ID. A guest returns the matching token from this tab's session storage. A recognized, disconnected seat resumes, an already connected one is refused and an unknown token needs a free seat. Locking blocks both joins and reconnects. After connection loss, return to solo and use a fresh invitation in the same tab. When the host disconnects, everyone loses the live connection. The host can resume the saved world and invite people again.

See [lobby controls](../src/partners/WorldSettings.tsx), [entry and exit](../src/routes/GamePage.tsx) and [world creation](../src/partners/world.ts).

### 10.2 What each founder owns and sees

| Scope | State and consequences |
|---|---|
| Shared city | Sector balances, wholesale stock and transfers, families, shortages and consumption, council, goods price pressure, rival firms and sites, offers, tender and invoice, natural resource deposits, Riverside stage, open boroughs, levels, project sites, ordinances, wonders, public works wins, civic event and Chronicle milestones. Each founder publishes these after their turn. |
| Personal | Needs, home, wallet, inventory, education, brokerage, debts, company staffing, payroll and project in progress, land ownership, plans, retail offers and reserve, influence, bargaining, strikes, walkouts and relief, charter, population, permits, production, exports, freight relationships and orders, sentiment, fair medals and Chronicle samples. Setting statutory wages to level 2 also clears peers' strikes. |
| Visible to peers | Seat, online and chair status, founder and company names, gross earned revenue, deliveries, plot and book counts, published titles, borough board directives, plots, roads, railway access, shops, trips and local labor contributions. The client receives all player contracts and a combined cash figure for the other founders. Individual peer wallets and portfolios stay off the guest view. |

The shared map combines buildings, roads, crews and goods traffic, including paid partner shipments. A founder can inspect another's site, see owner, level, crew, batches, inputs, output and offers, cycle through sites and open **View contracts** for that owner and lot. Only the owner can operate or remove it. Everyone routes over all streets. Occupied cells block construction. Personal plans can compete for the same unbuilt site.

The inspection badge evaluates in order. A paused plot shows paused. A nonproducer shows running. A producer waits at wear ≥ 100, without an owner, working crew or machine on duty, or with any input below base recipe × level. It shows full if current output plus base units × level exceeds 24. Otherwise it shows running. This estimate omits personal recipe bonuses and payment checks.

Available local workers per borough equal `max(0, 12 + 3 × immigration − public jobs + Σ(floor(founder's population / 3) − local hires))`. Count signed local hires even in paused shops. Exclude machines, owners, vacant shifts and partner jobs. Unpaused peer workshops enter the council's industry tax calculation. A Growth or Supply directive from any founder applies once to the relevant rival. Individual investment benefits still depend on that founder's holdings.

**Political control.** The first founder to stand takes the chair. While a ticket exists only the chair can send council commands or advance the hearing. Others can lobby through Residents with their own influence. At 12 consecutive disconnected cycles the ticket, hearing progress, due time and coalition pact clear. Existing laws and spending remain. Reconnection before the threshold resets the count. The first valid response consumes a shared opportunity. Only the originating creditor can collect or petition on an invoice. Invitations and invoices require three permits, Investment or Management. Delivering a tender through the shared command handler requires Entrepreneur even when the offer panel is already visible.

See [public view](../src/partners/common.ts), [map inspection](../src/components/game/sharedMap.ts), [labor](../src/economy/logistics.ts) and [shared actions](../src/partners/commands.ts).

### 10.3 The authoritative turn

The server or direct host owns time and resolves conflicts in processing order. Player actions operate on the latest state after any elapsed time. All occupied seats participate, including disconnected ones.

1. Add elapsed milliseconds to red's time. Compute `cycle = floor((time + 0.000001) / 6000)`. Update the chair's absence. Rotate the occupied seat list left by `floor(cycle / 4) mod founder count`. With four players the first seat is red on cycles 0–3, blue on 4–7, gold on 8–11 and green on 12–15.
2. Restore each founder in this order with the latest public balances, other founders' resting orders and map. The first advances the shared simulation with `tick(ms, 1/20)`, using that founder's random stream and economic bias including personal sentiment, fair medals and strike status. Others advance only their own clocks. Everyone ages once and keeps personal interest, automation and financial settlements. Set all clocks to the same end time.
3. For an awake, living founder away from the city, restore the needs snapshot taken before this advance. Sleep and breaks continue for away founders. On crossing a cycle boundary, run the ordinary district sequence for each business. Only the first decays price pressure, rolls the civic event and advances rival firms. Events and rivals use the highest delivery count in the room. The first founder's Investment or Management license raises the rivals' effective minimum to three deliveries. Their charter and workforce supply the rival calculation.
4. Only the chair ticks council business, or red when there is no chair. Each founder gets union checks. Every fourth cycle the last founder executes one household shopping round after all founders have produced. Compare prices per unit, respecting each shop's reserve. Equal prices favor the last founder, then the others in the rotated order. Reserve earlier sellers' units immediately and fulfill their sales by seller after the seat loop. Family calculations that use personal production or bargaining read the shopper's district.
5. On a crossed cycle, run the office and then a Habits papers shift only for founders who started the step awake, alive, present and outside a break, have a career or assigned duty and have no signed player job. This includes the ordinary $2 office payment from Employers while a hearing is pending. Publish each founder's city state before the next founder acts.
6. After settling retail receipts, expire completed venture bonuses, unload paid partner cargo, then process vacancies, wages and new loads in posting order. Reconcile all money. An input arriving here can first enter production next cycle.

**Personal skill plans.** Each seat owns its starting path, completed skills, ordered queue and [milestone counters](#milestone-counters). A resting order fill, partner wage or handbook can credit a founder outside their turn. Preserve that founder’s queue until the next activation of their own game state. Evaluate its head there, including any newly satisfied milestone.

Sleep requests 60 seconds. Sample its actual duration from a normal distribution with mean 60,000 ms and standard deviation 5,000 ms, floor at 1 ms and round to the nearest millisecond. A break lasts 12 seconds. Comfort costs 1 Timber. Apply the ordinary quadratic rest curve over actual elapsed time, for 30 Stress restored on a full ordinary break or 55 Stress and 5 Health with comfort. Personal Development adds 15 Stress recovery to either. Interrupting keeps accrued recovery. Sleep, breaks and death block ordinary inputs and deals for that founder. Recovery interrupts rest, removes 10% of wallet cash and sets Health to 100 and Food, Stress and Sleep to 90.

See [world settlement](../src/partners/world.ts), [district steps](../src/economy/district.ts), [shopping](../src/economy/residents.ts), [office](../src/economy/jobs.ts), [sleep](../src/economy/sleep.ts) and [sampling and rest](../src/routes/game/createGame.ts).

### 10.4 One exchange and one money supply

Reconcile against one copy of public accounts plus all wallets and positive brokerage cash. Negative brokerage balances represent debt. Require `abs(issued − held) < 0.00001` on opening, after elapsed time and before accepting player changes. Each client gets the sum of everyone else's wallet and positive brokerage cash for this accounting.

All founders trade the same instrument against one order book. The shared broker requires Trading. Deposits, withdrawals, market, limit, ladder, recurring and exit orders, slot purchases and cancellation of one's own orders keep their ordinary additional prerequisites. Numeric order quantities, price inputs and absolute transfer amounts are bounded to 10⁻⁸ through 10⁹. Limit policies are good till canceled, post-only and immediate or cancel. Orders retain their original IDs and queue positions even while owners are away.

- Each founder can rest up to `min(purchased capacity, 72)` orders. At opening, every reconstructed order must have exactly one matching founder or market-maker owner by ID, side, quantity and price. If both sides exist, best bid must be below best ask.
- Backing cash is the exchange balance less the value of peers' resting asks. Backing stock is 100,000 less all positive founder holdings and peers' open bid quantities. Floor both at zero. When testing a buy, deduct shares matched directly with peers before adding one's own reserved bids. For a sale, deduct proceeds matched with peers before adding one's own reserved asks. Other founders' short quantities and loans also consume room for new short sales and borrowing.
- Attach peer orders to the matcher during every turn. A resting peer pays 0.01%, or 0.005% with the Trading partnership. Mentor halves that rate. The temporary peer account uses 5% maintenance, zero additional interest and an empty skill queue. Copy back the portfolio, orders and metrics, keeping the owner's original queue. Each eligible partial or full execution gives the resting founder one Trades credit. Personal interest and scheduled actions run on the owner's own turn.
- Retain all founder quotes. Walk each side from best price outward and retain at most 36 funded automated quotes per side, skipping ones that exceed available maker cash or stock. Recompute reserves. Rebuild a replay checkpoint by reversing the newest suffix of at most 96 tape entries containing at most 96 retained changes in total. Keep the latest six market parameter effects.

See [multiplayer exchange](../src/partners/exchange.ts) and [account backing](../src/economy/account.ts).

### 10.5 The Company board

Every seat gets **Neighbors → Company board** immediately. **Offers** shows openings, **Under contract** shows progress, paid totals, idle deadlines and setbacks, **Receipts** shows outcomes, and **In transit** tracks cargo by leg and final ETA. A map filter matches either party's lot and selects the first nonempty tab. **Show all** or leaving Neighbors clears it. Arrival, offer, bid, signing and settlement notices direct players back here.

Choose **Post an offer**. Default to Sell, My stock, 6 Food at $3 each. Changing side or product resets location, units and quoted price. Use each product’s [base price](#41-resources-and-basic-production) as its reset price. All eight goods can move between founder warehouses. Stone, Iron ore and Native copper use stock endpoints only because no map building produces or consumes these inventory items. Hire starts at 8 batches and the greater of $1.50 and the statutory minimum. Enter 1–240 whole units or batches and $0.01–$10,000 per unit or batch. Round price to integer cents. Spendable cents equal `floor(wallet × 100 + 0.0000001)`.

| Side | Author's requirements | Other founder's choice |
|---|---|---|
| Hire | Unpaused, vacant workshop producing the named good. Reserve the vacancy when posting. Offer at least `100 + 20 × wages level + 5 × labor projects` cents and afford one batch. | Take the job personally. Only one signed job per worker. |
| Sell | Hold the entire quantity in stock or select an unpaused workshop producing the good with no local outbound line or signed outbound contract. | Buy for stock or an eligible workshop input. |
| Buy | Afford one unit. Choose stock or an unpaused workshop consuming that good with no local or signed import of that input. | Supply from stock or an eligible workshop output. |

Each founder can participate in eight open or signed listings total. Bids use no slot. Disallow duplicate open listings for the same author, side, product and location. Cash and goods remain spendable while listed. Open offers expire at posting cycle + 48. A different founder may accept as priced, or select an endpoint and counter with a unit price. Each new counter replaces that founder's previous bid. Bids can be withdrawn. The author chooses which bid to accept. Validate immediately on bidding and repeat all signing checks at award, including endpoints, cash, route and the respondent's slot. Signing clears all bids.

The author may remove an offer. Either party may end a contract. Signed listings start with a deadline of signing cycle + 24. A missing party or lost reservation ends the deal as removed at the next settlement. For unsigned goods offers, a missing workshop also causes removal. Expiry applies to open listings, default to idle signed deals. Closing releases bindings, settles outstanding wages and records completed, canceled, expired, defaulted or removed status, endpoints, participants, units sent and total cents paid. Receipts retain the latest 16 citywide, including books and fully funded ventures. Listing, bid, book and venture receipt IDs come from a single counter starting at 1.

#### Working for another founder

Taking a job clears ordinary duty, replaces the Work shift card and blocks normal shifts and clocking. The employer's shop starts at home, commutes, works for up to eight cycles, returns and repeats under ordinary logistics rules. Pausing sends a working crew home. Player jobs bypass the employer's local union strike and consume no local hire. The vacancy reservation blocks recruiting even before a bid is accepted.

Only completed batches pay. Debit the employer during production at the higher of agreed pay and current legal minimum. In contract settlement, credit that amount directly to the worker's wallet, work income and earned revenue. Record one freight shift for the worker and increment both Handwork and FreightShifts. If the worker knows Apprenticeships, grant 2 base study points, scaled by `(1 + 0.5 × Observatory level) × (1.25 with Scholar crest, otherwise 1)`. The job works even when the worker is away. Ordinary shift effects such as the fourth-shift goods award do not run.

A paid batch on the deadline counts before checking default. Each payment resets the deadline to current cycle + 24. Complete at the agreed batch count. Otherwise report paused, crew in transit, waiting for payment, waiting for production or running, in that priority. Ending the job removes crew trips for that shop, clears partner pay and returns the shift to vacant unless automated. The worker can choose a normal duty again.

#### Trading stock and running supply lines

**Stock to stock** settles immediately in full. Require the whole quantity in the seller's stock, full payment and buyer storage after subtracting inbound partner loads of that good. Transfer inventory and cash, record the sale and purchase, then close. Direct sales, contract wages and royalties use the ordinary 30-entry district ledger and raise earned revenue on positive entries. They bypass normal business income adjustments such as profit sharing. The contract stores cumulative paid amounts in cents.

**Any workshop endpoint** makes a continuing supply line. Require one unit's money and a possible route at signing. Reserve the seller's output and the buyer's particular input where applicable. These reservations take priority over automatic local deliveries, stock caps and ordinary line creation. The seller may start without goods ready.

1. Unload older shipments before new dispatches. For goods contracts, check default **before** loading on the deadline. Lost bindings or an impossible route end the contract. Paused endpoints stall it. At 24 active loads for one buyer, further dispatches to that buyer wait for storage.
2. Each eligible listing sends at most one load per cycle. Units equal the minimum of 6, remaining units, available workshop output or whole stock, `floor(buyer cents / unit cents)` and destination room. Workshop room is 24 less current input and inbound local and partner cargo of that good. Stock room is `floor(warehouse capacity − current stock)` less inbound partner cargo of that good. Count only active depots and vaults for capacity. A zero load reports cash, storage or goods, in that priority.
3. At loading, remove the goods, pay the seller directly, increment buyer network purchases and record units sent. Set the idle deadline to scheduled final arrival + 24. The contract completes when the final units **ship**. The cargo already belongs to the buyer. Ending the deal, changing roads or losing the supplier leaves paid loads on their booked routes.
4. Advance all due legs in sequence from the previous due cycle. Put arriving units into the compatible workshop input or stock. Missing or incompatible destinations redirect permanently to stock. Increment hauled by units actually unloaded. Retain any excess and retry every cycle.

For a stock endpoint start with cell 280 and choose an active depot owned by that founder only if strictly closer to the opposite endpoint. At Manhattan distance ≤ 192, use one truck. Beyond 192, at least one party needs Rail signals. Use the ordinary rail grid, borough terminals and both parties' active yards. Skip zero-length truck legs at either end. Train duration is `max(1, 2 + ceil(log2(1 + station distance / 96)) − terminal bonus)`. The bonus is 1 from Transcontinental Terminal level 1 onward and 0 otherwise.

Truck paths use everyone's roads, the seller's Motor freight technology and weather, and both parties' plot data. Use the normal street search and fallback path. Speed is 14 blocks per cycle on a connected road route or 5 otherwise, plus 5 for Motor freight. Round duration up, add 1 for snow off road, subtract 1 for a producing endpoint adjoining an active yard and 1 for a road route under the Transit Act, minimum 1 cycle. The private express upgrade gives no extra partner capacity or speed.

See [board controls](../src/partners/Contracts.tsx), [contract settlement](../src/partners/contracts.ts) and [routes and crew](../src/economy/logistics.ts).

### 10.6 Handbooks, Founder Gazette and joint ventures

**Shared qualifications.** Contract actions require Trade relations. Posting a job also requires Factory staffing. Accepting a job requires Paid work. Forming or funding a joint venture requires Venture capital.

**Published handbooks** appear under unfiltered Offers while the posting form is closed. With Research and Trade relations, select another founder's published technology. It must be unknown and its prerequisite must already be learned. Pay the author $1 per listed research point as tuition and royalties. Learn immediately without spending study points. The author keeps the publication. Rebuild the research queue toward its former last goal and buy successive affordable steps with saved study points. Add one Studies credit for every technology gained. A handbook plus two additional technologies advances Studies by three.

**Founder Gazette** shows the cycle, presence, chair, revenue, deliveries, plots and books. Sort by earned revenue descending, deliveries descending, then normal seat order. **Founder Dispatch Notes** accepts trimmed, nonempty text up to 120 UTF-16 code units with no control characters. Keep the 12 newest notes, with seat and cycle.

The whole city can have one venture at a time, including the funding period. Choose a project and pledge $20, $40 or $60 to start. Any founder may pledge repeatedly, even alone. The interface limits choices to remaining need. The engine clips any valid pledge to the balance. Each contribution moves immediately from wallet to Industry. Until fully funded, only the proposer can cancel, and Industry must cover a full refund. At target, issue one receipt, then grant benefits only to contributors. Benefits apply while `cycle < funding cycle + 24`. Clear the project on reaching that cycle.

| Project | Target | Contributor benefit |
|---|---:|---|
| Canal | $120 | Freight contract rate × 1.10. |
| Exchange Hall | $200 | Immediately add 15 base study points with the same modifiers as player jobs. Wholesale sale and export prices × 1.08. |
| Power Line | $160 | +1 unit per powered workshop batch. |

See [Gazette and publications](../src/partners/Contracts.tsx), [funding and royalties](../src/partners/contracts.ts) and [benefit calculations](../src/economy/district.ts).

### 10.7 Synchronization, storage and departure

**Input validation.** Clients apply ordinary actions locally for responsiveness and send only top-level choices. Consecutive camera moves coalesce. Flush after 140 ms, or 50 ms for a direct host, with up to eight queued messages of 1–40 ordinary commands each. Deals and personal actions travel separately. Each command names a registered group and method of at most 32 characters each, with up to five arguments. Recheck permissions, argument shapes and the live offer. Identify freight by town, due time and relationship, invitations by borough, closure and bid, invoices by borough, phase and deal count, and disclosures by borough, release and phase. The authority computes all outcomes.

Apply an action to a copy after elapsed time. Skip ineligible commands in a batch. Commit when at least one succeeds and bounds and cash reconcile. An exception or a wholly refused action discards the candidate and preserves elapsed time. A client with queued edits defers replacing its local view until they drain. Rejected or stale requests display a warning and refresh from authoritative state.

| Rule | Server | Direct |
|---|---|---|
| Clock | Poll every 1,200 ms when visible and idle. On time-bearing requests add `clamp(now − last update, 0, 3000)` ms to saved remainder, advance whole seconds and carry the rest. A join is installed before that advance. Lobby and leave skip advancement. An empty city therefore gets at most the capped gap on return. | Advance 1,000 ms per host timer callback scheduled every 1,000 ms. No elapsed-time catch-up. Only the open host runs the simulation. |
| Presence | Requester or heartbeat within 12 seconds. Flush on hide and poll on becoming visible. | Red plus connected guest channels. |
| Ordering | Serialize writes in SQLite transactions. Membership and host controls change the revision. Host controls require a current revision. Time, membership and accepted inputs change the city version. Sync can omit an unchanged city. | Check each guest action's revision. Accepted inputs, new seats, lock changes and removals advance it. Each publication increments version. Both counters reset on resume. |
| Receipts | Keep latest 16 action tokens per room and member, including refusals. The client times out after 10 seconds and retries failed lobby, sync or tokenized action requests once after 350 ms. | Keep 16 action results per guest in host memory. While waiting, the guest applies only a matching receipt. A 10-second timeout disconnects the guest. |
| Storage | SQLite in WAL mode with normal synchronization and 65,536-page cap. Up to 512 worlds, eight memberships per browser, 2,500,000 serialized characters per city. On requests sweep at most hourly for worlds inactive longer than 30 days. | One host slot, `p2p-host`, in IndexedDB database `capital-city-4`, store `games`, with origin-private file fallback `capital-city-4-p2p-host.json`. Save on creation, joining, host controls, every 10 seconds, page hide, normal host exit and desktop close. Confirm replacement or discard. |

**Server protocol.** Same-origin `/api/partners` uses GET for the lobby and JSON POST for room operations. A 32-byte random browser key in the secure, HTTP-only, strict same-site `__Host-cc_partners` cookie lasts 31,536,000 seconds. Store its digest against a 24-hex-character room ID. Request bodies are 2–512,000 bytes for opening, up to 16,384 for play and 1,024 for other operations. Require declared length, uncompressed UTF-8 and nesting depth ≤ 48. Limit connections to 96. A fixed 60-second window admits 9,000 requests overall, 480 per address including at most six opens and 24 joins.

**Direct protocol.** WebRTC uses an ordered `city` channel with `stun:stun.l.google.com:19302` and `stun:stun.cloudflare.com:3478`, without a relay. Gather candidates until complete, 1.5 seconds after the first candidate or 3.5 seconds total, whichever comes first. Encode UTF-8 JSON with offer or answer type `t` and SDP `s` starting with `v=0`. Use unpadded base64url prefixed by `CC1:` for raw DEFLATE or `CC0:` for uncompressed data. Limit codes and inflated text to 64,000 characters. City IDs and seat tokens use 18 random bytes each.

Frame JSON with `C` for continuation and `E` for end. Send at most 16,000 UTF-16 code units per frame including the marker, keeping surrogate pairs intact. Reassemble at most 64,000 characters from a guest or 2,500,000 from the host. Both transports reject keys `__proto__`, `prototype` and `constructor`. Above 512 KiB queued in the channel, pause and resume at 256 KiB. Skip periodic guest updates while backed up.

**Giving up a seat.** Confirming departure or removal cancels the guest's resting exchange orders, removes notes and bids and closes their deals, settling accrued wages. Paid inbound freight goes to their stock first. Paid outbound shipments remain with buyers. Return the departing wallet and positive brokerage cash to the Bank and whole units of all eight goods to yard stock. Release any chair and return invoice escrow to its firm. A replacement founder starts fresh.

If an unfunded proposer leaves, attempt to refund everyone and clear the venture even if Industry is short. For another departing contributor, reduce the funded total only if their refund succeeds. After funding, departure removes eligibility without refund. Confirmed host deletion ends the entire city for everyone.

See [command registry](../src/partners/commands.ts), [client synchronization](../src/partners/online.ts), [server rooms](../server/partners/rooms.mjs), [HTTP transport](../server/partners/http.mjs), [direct transport](../src/partners/p2p.ts) and [browser slots](../src/storage/browserSlots.ts).

## 11. Interface, saves and reproduction checks

[Contents](#reading-guide) · [Screens and visual language](#111-screens-and-visual-language) · [Controls, responses and sound](#112-controls-responses-and-sound) · [Saves, catch-up and rewind](#113-saves-catch-up-and-rewind) · [Reconstructing a city](#114-reconstructing-a-city) · [Reference playthrough and acceptance tests](#115-reference-playthrough-and-acceptance-tests)

### 11.1 Screens and visual language

Open `/` or `/game` for the title and solo game. The illustrated arrival by train, First Avenue work scene and skyline postcard establish an American city in the Art Deco era. **Play together** opens the shared lobby at `/partners`. On joining, the address changes to `/game`. The development server also provides the Exchange lab at `/simulation` and the component gallery at `/ui-kit`. The [public preview](../scripts/preview/Caddyfile) routes the root address to `/game` and also serves `/partners`. The two development routes stay local. The offline HTML and desktop packages have their own storage profiles. F11 toggles desktop fullscreen. Moving cities between profiles requires Export and Import.

**Language.** Offer English (`en`), Українська (`uk`) and Русский (`ru`) on the title screen and in Settings. On startup prefer a supported choice saved under `capital-city:language`. Otherwise take the first supported base language in the browser preference list, defaulting to English. Persist explicit choices on this device, independently of saves and shared cities. Without storage the choice lasts for the session. A switch updates the interface and document language in place, preserving the existing founder name, balances and simulation state. A new founder starts with the translated suggested name. Web builds load Ukrainian and Russian on demand. A failed download leaves the previous language in use and shows an alert. Offline editions include all three. The two development routes use English.

Keep amounts denominated in US dollars. Format wallet values to two decimals, fractional brokerage amounts below one dollar to two through four decimals and those below one cent to two through six. Use the selected locale’s grouping and decimal separators. Exchange tickets, transfers, price alerts and the chart interval and zoom fields accept either a comma or a period as the decimal mark. Do not treat either as a grouping mark in these inputs. Keep the price precision used by the order book.

[Language selection](../src/i18n/game/index.tsx) · [English messages](../src/i18n/game/en.ts) · [Ukrainian](../src/i18n/game/uk/index.ts) · [Russian](../src/i18n/game/ru/index.ts) · [Number formatting](../src/components/game/format.ts) · [Catalog checks](../tests/game-languages.test.ts) · [Language walkthrough](../scripts/play-localization.mjs)

Use the same UI kit for the title, management screens, dialogs and controls. The game fills the dynamic viewport height. Use dark color scheme, 15 px system type with 1.5 line height and tabular digits, ink #101e2b, panel #1a3041, edge #344957, paper #fff6e2, secondary text #b4c6cf and gold #ffc55d for key actions. Keyboard focus gets a 2 px gold outline with a 2 px offset. Controls transition over 150 ms. Honor reduced motion.

- **Top.** Show the skyline menu, desktop destinations from §1.3, action search, solo time controls, Account when available and Settings. Include the stock bar and a news slot. Format wallet dollars with two decimals. Floor visible units of physical stock. Show all positive holdings, including partner deliveries received before the local market opens. Also show empty slots for unlocked goods when freight orders, Engineering or Management make inventory management relevant. Give the player the demand countdown. With phone controls and at least one visible good, use a single 44 px strip for the wallet and at most five item icons with counts. Add a +N indicator for the number of remaining goods. Tapping the inventory opens the labeled list, capacity per item and any current demand premium with its remaining time.
- **Workspace.** On wide screens the main view and right sidebar scroll independently. Size the sidebar to `clamp(340px, 26vw, 412px)`, falling to 315 px at widths up to 1,000 px. At 800 px and below stack the panels, scroll the page vertically, place navigation at the bottom and let the Exchange grow vertically. Give the plot 32% of the dynamic viewport height clamped to 210–300 px. At heights up to 520 px, use the viewport height minus 180 px clamped to 146–300 px. A position adds guidance below the plot. In a two-pane layout the plot retains a minimum height of 42% of the dynamic viewport height clamped to 150–210 px. Keep the illustrated arrival for the first choice. At widths of at least 560 px and heights of at most 480 px, place it beside the two offers. Once the founder chooses work, show the jobs first. Fill spare space below them with street art only above 800 px wide and 540 px tall.
- **Map.** Draw isometric lots and buildings with SVG. Animate travel, including deliveries and commutes. For lighting use cycle modulo 96, with day 0–40, sunset 41–55, night 56–80 and dawn 81–95. The seasonal clock in §3.4 runs independently. See §3.1 for navigation, selection and map tools.
- **City sidebar.** Once there are two permits or a civic event to show, expose Freight and City wire. Add Landmarks when a trained project or fair is available. Guide the founder through the first building and two deliveries. Show the charter choice and tower progress with City charters and borough expansion and landmark goals with City planning. Suppress the next-milestone guide in Open City and after victory.
- **Career.** The expandable **Active build & bonuses** summary groups standing (charter, rating, bills, ordinances, wonders and honors), personal benefits (crests, home, pay, routines and mastery), industry (research, gear, policies, benefits and express lines) and markets (collection perks, directives, licenses, slots and courses). This is a way to audit the bonuses included in a displayed result.
- **Footer.** Show game time as minutes and seconds, needs rounded up, charter, Feedback and save or multiplayer status. The needs shortcut leads to After hours, with introductory guidance while settling with Calm ≥ 90. Show net worth with Trading or Investment. Use the status shortcut to open Settings.

See the [title](../src/components/game/Title.tsx), [header](../src/components/game/Header.tsx), [footer](../src/components/game/Footer.tsx), [theme](../src/ui-kit/theme.ts), [game layout](../src/routes/game/city.css), [city map](../src/ui-kit/CityMap.tsx) and [page controller](../src/routes/GamePage.tsx).

### 11.2 Controls, responses and sound

**Contextual help.** Put a question mark beside the relevant control or heading. Keep prices, quantities, requirements, deadlines and consequences next to the actions they affect. Use the hint for the explanation, a worked example or story context. A job shows its pay up front, for example, and the papers hint explains the food bonus every fourth shift. Omit repeated introductions and section banners.

- Open a hint with a tap, click, Enter or Space. Hover and focus alone leave it closed. Use a localized accessible name with the topic and a 44 px target on touchscreens.
- Present one scrollable dialog with a heading, the full explanation as its accessible description and a close button. Keep keyboard focus inside it. Close with the button, Escape or a press on the backdrop. Return focus to the opener without moving the underlying page. If a sheet was already open, leave it in place.
- Hold the solo simulation clock while the hint is open. Preserve the existing pause setting and speed. Shared cities keep running.

[Hint control and host](../src/ui-kit/Hint.tsx) · [Dialog](../src/ui-kit/Dialog.tsx) · [Interaction checks](../scripts/play-hints.mjs)

| Input | Response |
|---|---|
| Press 1–9, then 0 for the tenth destination | Open that position in the unlocked table order from §1.3. Phone pins leave numeric shortcuts unchanged. |
| Space | Toggle solo pause outside a focused button. Direct actions remain possible while paused. |
| / or ? or the magnifier | Open action search. Hold the normal solo clock. Include available destinations, Account when accessible, Settings and visible enabled workspace buttons. Exclude question marks. |
| Type in search | Match every whitespace-separated term, ignoring case, against label and hint. The order of terms is immaterial. |
| Up / Down, Enter in search | Wrap through matches. Enter opens a destination or highlights and focuses a matched button. A second deliberate action activates that button. |
| Escape | Close search or the current dismissible dialog, back out of a title subpage, or return to the home workspace. |

Suppress ordinary shortcuts for text inputs, selects, text areas, editable content, dialogs and blocking game states. Ignore key repeats and combinations with Alt, Meta or Control. The simulation lab and the Exchange chart have additional local controls described in chapters 7 and 8.

**Immediate feedback.** On a workspace button or lot click outside Settings, compare the state before and after the action. Show signed changes to cash, goods, workshop quantities, study and needs at the origin, rounded to hundredths. Clear the receipt after 1.65 seconds, on scrolling or resizing, or when the origin disappears. The Goods trade result lasts 2.6 seconds. A failed action with no state change yields no numerical receipt.

**News.** Display one current message for 3.8 seconds. A newer notice replaces the current notice. When multiple district changes arrive together, check the challenge result or last-cycle pause first, then civic events, Night Line, completed plans, fairs, strikes and projects, expansion or landmark stages, opportunities and freight. Other producers include career milestones, pay, price alerts, other founders and letters. The underlying ledger, order, invitation or decision remains the source of its actual deadline.

**Sound.** Master, music and effects each default to 70 on a 0–100 scale. A pointer or key gesture unlocks browser audio. Suspend after the short fade when muted, hidden or paused. Poll every 90 ms and schedule 220 ms ahead in real audio time so that accelerating the city does not accelerate playback. Boroughs, contracts, deliveries and the night cycle affect the score. For simultaneous actions select the first applicable cue for awards, projects, travel, research, hiring or transactions. Exchange fills and targets have their own feedback, with caution cues for liquidation and stops. Preserve tap and lot-selection sounds.

**Feedback inbox.** The online game supports bug, feature and other reports at the same-origin `/api/feedback` endpoint over HTTPS or loopback HTTP. Trim the message, require at least five Unicode code points and limit it to 2,000 UTF-16 code units. Use a 15-second timeout. A browser cookie links the player to their latest 50 reports, replies and statuses (new, reviewing, planned, resolved, declined or answered). Clearing the cookie loses access. The report excludes the save. Offline play links to the web form. Opening `/game#feedback` directly bypasses solo resume and autosave.

See [search](../src/components/game/FindActions.tsx), [action receipts](../src/components/game/ActionReceipt.tsx), [news](../src/components/game/CityNews.tsx), [sound behavior](../src/routes/game/sound.ts), [feedback form](../src/components/game/Feedback.tsx) and [inbox](../server/feedback/README.md).

### 11.3 Saves, catch-up and rewind

The solo city has two persistent local slots, **resume** and **checkpoint**, and up to three in-memory rewind points. Online seats use chapter 10's storage rules. The two local slots live in IndexedDB database `capital-city-4`, version 1, object store `games`. If opening fails, try the origin-private file system with `capital-city-4-resume.json` and `capital-city-4-checkpoint.json`. Show the storage state in Settings and expose manual file transfer when local storage is unavailable.

| Player action or event | State transition |
|---|---|
| Open game | Validate and restore resume if present. A damaged resume shows a warning and blocks automatic overwrites until explicit replacement, reset or successful load. |
| Autosave | Enabled by default every 30 wall seconds. Choices are 15, 30, 60, 180 and 300 seconds. Also attempt on hide, page exit and desktop close. Save the solo state before entering multiplayer. A shared seat cannot write back to solo. |
| Save | Write checkpoint, then resume. Ordinary autosaves leave the checkpoint alone. |
| Load, Import or read from folder | Validate, ask to replace the current game, restore, clear the session timeline, then write resume. If applying the snapshot fails, roll back to the previous game. |
| Export or write to folder | Write the current state to the selected destination. Confirm a folder write. Default file is `capital-city.json`, UTF-8 JSON with two-space indentation. Binary mode writes compact JSON encoded as UTF-8 bytes. |
| New city or reset | Clear the timeline, restore initial progress with the selected seed, retain settings including chart alerts, initialize the scenario, clear damage and replace resume. Keep the checkpoint. A new campaign starts unpaused at 1×. |
| Save fails | Restore the previous ISO last-save timestamp and signal the failure. |

**Time away.** On startup with a valid resume, offer catch-up if at least 60 real seconds elapsed since its timestamp. Require a started campaign, a freight order or a chosen starting skill, an awake living founder, no pause and no settling protection. The player may stay at the saved instant or advance by `min(300, floor(elapsedMs / 1000))` simulated seconds. Use the ordinary skip loop, so wages, needs, prices, deliveries and expiries still interact. Do not multiply this duration by the current speed.

**Rewind.** At an eligible multiple of 10 cycles, take a deep copy if the founder is awake and alive with a chosen starting skill or a freight order. Keep the newest three. On confirmation, restore the chosen frame with **current** settings and pause forced on. Charge 5% of the restored wallet. Discard the chosen point and newer points, keep older points and write resume. For example, rewinding from $150 to a snapshot holding $80 leaves $76. These points disappear on reload.

### 11.4 Reconstructing a city

A solo file has a `format` field equal to `capital-city/6` and the following eight records. Reject prior formats. The current structure includes all eight goods, five common reserves and 31 activity counters. Preserve full-precision values even when the interface rounds them. Restore in the order shown inside one UI update.

| Record | Content required for continuation |
|---|---|
| `settings` | Seed, speed, pause, chart and order-book preferences, alerts and trigger states, frame display, sound, file name, encoding, autosave configuration and last-save time |
| `rng` | Current generator state. Regenerating from the initial seed alone loses every draw already consumed. |
| `orchestrator` | Market parameters, distributions, current regime and active and pending market effects. |
| `time` | Simulation clock |
| `market` | Next order ID, order-book checkpoint and change history. With Trading keep history. Otherwise compact to the current book. |
| `simulation` | Market-maker capital, owned orders, trend, institutional flow and excited interest |
| `actor` | Brokerage, crafting experience, inventory including circulation, name and birth date, needs, progression and sleep |
| `district` | Scenario, clock and settlement progress, sites and routes, work and family, orders and towns, residents and firms, research, fabrication, city government, finance, history and goals |

**Skill snapshot.** Store `actor.progression` as `{ completed, scheduler: { nodes }, metrics }`. Preserve acquisition order in `completed` and planned order in `nodes`. Restore those values and the nonnegative cumulative metrics directly. The first completed entry must be `Handwork` or `Crafting` and determines the starting path. Before that choice, the queue must be empty and every counter zero. Store spendable study points separately in `district.academy.points`.

Read the completed list followed by the queue as a single sequence. Every ID must exist, appear once and have all its prerequisites earlier in the sequence. A pending skill can still lack milestones. Scenario grants can also leave a completed skill below its normal thresholds. On restoration immediately learn consecutive eligible entries from the front of the queue.

Keep market history bounded. When the history reaches 8,192 change sets, fold the oldest 4,096 into the checkpoint. Replaying all remaining changes from the checkpoint must reproduce the live book. Search text, focused controls, open dialogs, transient notices, rewind frames and the selected workspace are outside the file.

Validate format and structure, settings ranges, progression, map bounds and occupation, resource and financial constraints, valid order fields and history. For each of the six event channels, sum the positive public-interest effects across all news including scheduled effects. Require nonnegative base and excitation and `base × exp(max(1, sum)) + excitation < 100,000`. The district cycle may differ from `floor(time / 6,000)` by at most one. Reconcile the money supply as in §1.5. After replay, gather the automated and player pending orders by ID. Reject duplicate IDs. Walk the two book sides, require the same ID, side, price and remaining size, and remove each matched record. Reject leftover or unowned orders before play resumes. This last check catches a truncated history that still parses.

For exact field names and accepted ranges see [game state](../src/routes/game/createGame.ts), [founder state](../src/economy/actor.ts), [settings](../src/settings/settings.ts), [file validation](../src/routes/game/saveFormat.ts), [save operations](../src/routes/game/saves.ts), [browser slots](../src/storage/browserSlots.ts) and [serializers](../src/storage/serializers.ts). Version 5 requires the complete milestone record and ordered skill plan in the actor record. Reject repeated nodes, missing prerequisites and previous format versions.

### 11.5 Reference playthrough and acceptance tests

**First Avenue.** Run each route as a fresh founder. Resolve manual inputs with the solo clock paused. For the [worker replay](../tests/learning-pace.test.ts), use seed 42, mode `classic` and name Jo. Advance specified durations with `economy.tick(2000, () => {})` in two-second steps. The [grower walkthrough](../scripts/play-first-shift.mjs) uses the visible controls and ordinary breaks.

| Check | Worker | Grower |
|---|---|---|
| Start | Choose Paid work and queue Standing shift. Six paper shifts give $6.60, 1 Food, 6/180 shifts and zero study. | Choose Gathering and grow food six times. Expect 82 Calm and 6/40 batches. Eat once, take a break and sell 1 Food. Expect Meals 1, FoodSales 1 and Crafts 6. Queue Forestry, Standing shift and Library desk. |
| Just short | Reach 179 total paper shifts. Advance 300 seconds without duty. Standing shift stays queued at 179/180. | Grow food 11 times and take a break. Repeat that sequence twice. Expect Crafts 39 and no Work tab. |
| Immediate unlock | Deliver one paper shift. Standing shift opens with the full 180 shifts still counting toward Library desk. | Grow once more. Forestry opens. With at least 30 Food, deliver the lunch order explicitly. Paid work opens with zero paid shifts. |
| Automation | Clock in for papers. Advance 120 seconds. Twenty automatic shifts bring Handwork to 200. | Deliver 180 paper shifts to unlock Standing shift. Clock in for 12 seconds to reach 182, then advance another 12 seconds off duty. Expect the same 182. At 300, take one library shift. Expect 301 Handwork, 1 LibraryShifts and 4 study points. |

**Gathering and bakery walkthrough.** Run `pnpm test:bakery` on the built game. Start Gathering and queue Quarrying followed by Multi-batch plans. Grow Food. Stone appears after 24 batches and Timber at 40. Cut 35 batches of Timber. Quarry 11 batches and check that Smithing shows 11/12 Stone and Workshop is still hidden. The twelfth unlocks it. Make eight batches of Tools and verify that Timber and Stone each fall by eight. Low Calm can reduce yield, so take breaks between bursts.

Open the Bakery and check that only flour and bread appear, with Batches at 0/4. Make three flour batches and one bread batch. Plan a batch of bread and use Make next. At 12 total batches, mix flour and bread, test the ten-batch limit and return from Gathering to finish the plan.

**Sales and engine assembly.** Queue Wholesale and Engine assembly. Sell 30 single portions of Food, then sell three of the 16 loaves and one Stone in Goods. Check that 13 loaves remain. Quarry eight more batches for 20 Stone batches in total, mine 16 Iron ore batches, then gather 10 batches of Native copper. Replenish Stone as needed and make eight more batches of Tools to reach 16. Verify that Engine assembly opens without Herbal remedies. Assemble an engine and check that the warehouse loses 2 Tools, 2 Iron ore and 1 Native copper.

**A blocked plan.** In the [first business walkthrough](../scripts/play-opening.mjs), choose Paid work and queue Enterprise. After 180 paper shifts, Wholesale still shows 0/30 Food sales. Sell 30 individual portions. Goods opens with zero orders and turnover. On the Goods screen, sell eight single portions of Food. The order requirement is complete while turnover remains below $100. Buy and sell 24-unit lots until turnover reaches $100. Enterprise opens City. After building the first free Market garden, expect Builds 1 and Construction $0. Dispatch the first freight order to reach Shipments 1. The second qualifies for City charters.

**Timing and dependencies.** The [pacing test](../tests/learning-pace.test.ts) simulates two routes. The worker learns Standing shift, Wholesale and Enterprise. The grower learns Quarrying, Forestry, Smithing, Prospecting, Copper mining and Paid work. Normal play budgets 20 seconds to read, 12 to decide, 3 per navigation and 6 per progress check, with 4.5 taps per second. It targets 95–145 seconds per skill averaged across each route and compares the opening at 4 and 5 taps per second. Focused play budgets 3, 2, 1 and 1 seconds respectively at 5 taps per second, and should finish each goal sooner. These timings only model player activity in tests. The [scheduler tests](../tests/progression-scheduling.test.ts) cover saved progress, blocked goals and the full prerequisite walk. The [planner walkthrough](../scripts/play-skill-planner.mjs) checks the interface across English, Ukrainian and Russian.

**Clock cross-check.** Create two fresh games, set both seeds to 10 and use the simulation tick directly. Run 500 pairs of steps, 200 ms at normal activity for the first game and 4,000 ms at 1/20 activity for the other. The clocks now read 100 and 2,000 seconds. Both must be Turbulent with news still active, identical random states and identical orchestrator snapshots. No player inputs or district updates are involved in this check.

Use the following additional tests as boundary cases for a reconstruction. Each link points to executable examples with initial state and assertions.

| Area | Behavior to preserve | Reference |
|---|---|---|
| Journey and story | Gate the opening, start the right scenario and settle time-limited choices on the correct tick | [Campaign](../tests/campaign.test.ts), [Night Line](../tests/story.test.ts) |
| Timed challenges | Start from normal funds, earn each award once, stop on the last cycle, retry and restore the old checkpoint | [Freight and Freeport runs](../tests/scenario-journeys.test.ts), [Charter runs](../tests/peoples-charter.test.ts), [deadline guidance](../tests/challenge-guide.test.ts), [retry walkthrough](../scripts/play-challenge-retry.mjs) |
| Careers | Check all nine destinations, multiple pending invitations, training, honors, victory and room changes | [Focus rules](../tests/career-journey.test.ts), [browser journey](../scripts/play-career-journey.mjs) |
| City and products | Check construction, supply and cash through a developed city, then verify price, grade and collection effects | [Full city](../tests/full-city.test.ts), [economy balance](../tests/economy-balance.test.ts), [Market Hall](../tests/market-hall-editions.test.ts) |
| Completion | Check landmark costs, late projects, succession and retained family benefits | [Metropolis and dynasty](../tests/metropolis-endgame-dynasty.test.ts) |
| Exchange | Match at price and time priority, reconstruct the book, compare seeded simulation measurements | [Book reconstruction](../tests/order-book-reconstruction.test.ts), [market calibration](../tests/market-calibration.test.ts) |
| Continuation | Restore the same playable position with a compact book, reject damaged data and preserve ownership | [Game saves](../tests/game-saves.test.ts), [compaction](../tests/save-compaction.test.ts) |
| Multiplayer | Advance one shared world with independent founders. Preserve shared funds and queue order across changes of owner | [Shared city](../tests/world-city.test.ts), [shared Exchange](../tests/partners-exchange.test.ts) |

For a local check, use the project's Node version through nvm and install the locked dependencies with `pnpm install --frozen-lockfile`. Run `pnpm test --maxWorkers=2` for the standard suite and `pnpm test:rooms` for the multiplayer service. With the browser test dependencies installed, run `pnpm build`, then `pnpm test:journey` to exercise the opening through the interface. The [package scripts](../package.json) include targeted playthroughs for the other systems.

[Return to the reading guide](#reading-guide)
