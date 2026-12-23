# Capital City • Roadmap progress

## 2026-12-23 · Release candidate 3 verification

**The [live game](https://vmi3395973.contaboserver.net/game) serves build `7d723ca`.** The HTML and JavaScript returned over HTTPS matched the local production files. The [standalone feedback form](https://vmi3395973.contaboserver.net/game#feedback) opened without mounting the save system. The deployed inbox accepted a report, stored a local staff reply and showed it only in the sending browser. A separate live playthrough staffed a pharmacy, connected a cart route, bought from a neighbor under contract and reloaded the agreement. An earlier local reload timed out while that preview directory was being rebuilt. The published server switches releases atomically.

- The game suite reported 233 passing tests in 37 files. Type checking and formatting passed. Seven separate server checks passed with temporary databases. Checks included missing cookies, isolation across browsers, cross-origin and malformed requests, plain-text handling, request limits, 52 reports across three review pages and a 50-entry history. The four-hour review schedule is enabled. Its first timed execution was still pending at verification.
- In the packaged offline HTML, a remote sawmill shipped timber by rail. A map pin survived a save and reload, both map corners were reachable and the controls stayed accessible at phone width. The shipped Riverside example imported into a fresh profile and reopened paused with 63 buildings and 56 road segments.
- A virtual Linux display covered immediate quit, relocation, a manual checkpoint and two restarts. The desktop browser handoff was intercepted during testing. The app handed off the exact feedback address and blocked a different destination. The test process used isolated launch flags for this host. Shipped settings keep the renderer sandbox enabled.
- Both portable packages and the Debian installer matched the offline HTML. The [release checker](../scripts/check-release.py) verified file contents and executable permissions. All five artifacts passed their SHA-256 checks. The packages are unsigned. Windows launch, a clean Debian installation, physical speakers and storefront validation remain external checks. No storefront upload was made.

## 2026-12-23 · Release candidate 3, one city and nine paths

This entry supersedes the older four-map and eight-career descriptions. The [live game](https://vmi3395973.contaboserver.net/game) serves a production build. [The player guide](../README.md) lists the controls and career goals.

| [Roadmap](../Roadmap.md) | Playable in this build | Boundaries |
| --- | --- | --- |
| 1–2 · Opening and progression | Start penniless. Deliver papers, unlock other jobs at three and six shifts, then choose a license at ten. The clock waits until work starts or a license is chosen. The first 20 career cycles protect needs. Crafting and After hours have visible tabs. | First Avenue reveals licenses individually. Open City is a separate creative start. One English interface, local single-player saves. |
| 3, 5, 6 · Economy and investing | Firms use their own capital, workforce, inputs and stock. Buy from them or route output to them. Earn dividends, issue equity, trade options and cash-settled futures, exit early or hold to expiry. Use trade rules, orders and auctions. | The exchange has predefined instruments and rules. There is no arbitrary script execution, general pair editor, insider trading or deliberate contract fraud. |
| 4, 7, 8, 12–14 · Stories and replay | Career letters, news, crises, weather, local demand, policy and the family album connect founder choices to the next generation. A checkpoint, three rewinds, a daily challenge, four landmarks and three fairs provide alternative goals. | Authored events and simulated reactions drive the story. There is no separate adaptive story director or multiplayer. |
| 9–11 · Crafting and needs | Eleven linked recipes in the bakery, laboratory and rail workshop use the five core goods. Choose a trade, study 12 technologies, teach, hire or automate production. Bread, preserves, soap and first aid kits can be consumed at their actual quality. | Factory stock is tracked in units. Quality is tracked by crafted product. Personal needs are more detailed than the needs of the workforce. |
| 15 · City Hall | Campaign for office, negotiate with labor, Main Street and industry, change six policy areas, balance the treasury, issue debt, fund grants and face elections. Labor agreements can fund lasting projects or end in a walkout. Wages, services, borrowing costs and trade affect the wider game. | Government is a playable career. The constituencies are simulated blocs. Civic project jobs are totals, while workshop crews have individual trips and shifts. |
| 16 · Building and logistics | A seeded 1,000,000 × 1,000,000 map contains all four districts. Roads cross borders. Plan and move buildings, pin destinations, inspect rivals, hire crews, connect input bins, add depots, watch carts and ferries, or research Rail signals for distant shipments. The first two freight orders wait for the player. | Coordinates run from −499,976 through 500,023 on each axis. The map is finite. Buildings and trips are saved sparsely. The rail network uses scheduled legs between procedural stations. Depots share the city's general stock. |

[Career playtests](career-playtests.md) cover all nine routes through inheritance across development builds. The [18-run city study](full-campaign.md) covers the continuous world, with all four landmarks, all public works and three gold medals in every run. The world browser check built across a district line, visited both map extremes, saved a remote sawmill, pinned it and shipped timber by rail. During review, staffed moves could evade district limits and incoming carts could skip a journey. Both cases have regression tests, including reload during a rail diversion.

The [feedback service](../server/feedback/README.md) is optional for gameplay. Reports and replies live in a private SQLite database. Only the submitting browser can fetch its history with its cookie. The scheduled review receives numeric identifiers, known categories and fixed labels. It does not read player prose. Ambiguous submissions need human review.

## 2026-12-23 · Final package checks

After the Open City succession fix, **all 171 tests in 29 files passed again**. The final standalone campaign reached Exchange Tower from an empty profile. All eight first-career playthroughs passed on the same standalone build. The repackaged Linux executable passed all three automated desktop sessions. The restricted-user launch routed to the packaged offline file, and the family test passed against that file.

The [release checker](../scripts/check-release.py) compared both portable packages and the Debian installer with the offline game, checked the installer’s file modes and verified the exported 119-site neighborhood. All five deliverables have a SHA-256 entry in `release/SHA256SUMS`. The external validation limits listed below still apply.

## 2026-12-23 · Release candidate 2 verification

- The automated suite passed 171 tests in 29 files. Type checking and formatting checks passed. The full suite preceded the final change to hide family succession in Open City. The final game passed separate browser regressions for both creative and ordinary succession.
- Each of the eight careers completed a first activity from a fresh profile in the standalone HTML. A full browser campaign reached Exchange Tower through game controls. A separate playthrough exercised save transfer, public works and trade controls, milestone construction and a fair. The neighborhood example built 63 buildings of 11 kinds plus 56 road segments. Twelve simulated cycles produced 1,537 goods and attracted 12 tenants. The exported example loaded successfully.
- Linux desktop testing covered immediate quit, two restarts, relocation and a manual checkpoint under a virtual display with test-only launch flags. The host blocks unprivileged user namespaces. A separate restricted user test checked the portable launcher’s browser target. The family playthrough then passed against that exact file in Chromium. Both desktop archives passed integrity and content checks.
- The Debian package metadata, paths, helper permissions and icon were inspected. Native Windows execution, a clean Debian installation, physical speakers and storefront validation remain unverified. The packages are unsigned. No game files have been uploaded to a storefront.

## 2026-12-23 · First Avenue and the eight careers

This entry supersedes the earlier city-only checklist. It follows [Roadmap.md](../Roadmap.md). First Avenue starts with zero cash, no real estate, and one job. After ten shifts the player can choose any of the seven careers in section 2 or Entrepreneurship. The map only appears after Entrepreneurship. Open City is the explicit exception for creative play.

| Roadmap | What the player can do | Scope or limit |
|---|---|---|
| 1 · Game and interface | Choose a founder, seed and scenario. Play through the desktop or browser interface with contextual tabs, illustrated maps, music, effects, a live market chart, keyboard controls, settings, autosave, checkpoint, file transfer and opt-in catch-up. | Single-player. English text and one dark theme. The UI kit has examples at `/ui-kit`. No network play, telemetry, external advertising or store integration. |
| 2 · Progression | Mix eight paths, queue training, unlock order slots and credit, choose a business specialty, answer a letter in each career and earn honors. Research eight technologies, choose milestone perks and publish books. | Additional specialties become more expensive. A career can reach succession independently. |
| 3 · Economy | Build supply chains, meet payroll, fund civic projects, buy housing, earn rent, vote on ordinances, issue equity, borrow, buy fixed-income products and trade shares and prepaid options on operating rivals. Advertise limited editions and sell them at auction. | Rivals buy, produce, sell, hold stock, expand and negotiate. No futures market, insider trading or deliberate contract fraud. |
| 4 · Family | Name an heir, choose a family apprenticeship, pass on a handbook, retain a grant and keep the last 20 founders in an album. | Each generation gets a fresh seed and a fresh balance sheet. |
| 5 · Economic controls | Work shifts, automate a job, craft goods, trade, hire a crew, dispatch freight, set export reserves and price floors, hire a tutor, study or teach through books. | Each system opens through a license, deliveries or both. |
| 6 · Trading | Place market and limit orders, borrow against a portfolio, schedule recurring trades, set exits, buy goods in bulk, barter and auction inventions. | Preset rules and goods swaps. No player scripting language or general currency-pair exchange. |
| 7 · Narrator | Read the city wire, track incoming offers and production forecasts, and respond to market shocks. Freight and missed contracts affect market activity. Neighbors react to supply, prices and trust. | Economic events and written vignettes shape each run. There is no separate campaign director with adaptive difficulty. |
| 8 · Time travel | Revisit one of the last three one-minute snapshots for 5% of the cash held at that point. | Rewinds last for the current session. A manual checkpoint remains separate. |
| 9–11 · Survival | Eat, rest, sleep, interrupt recovery, make medicine, use timber for comfort, trade health for faster work and protect perishable stock. Skills and condition change pay and crafting output. | A collapse offers infirmary recovery or a fresh start. Item quality is reflected in effective yield. |
| 12–14 · Endgame and story | Complete four three-stage landmarks and escalating World’s Fairs. Race the daily Rail Rush or build freely. Choose between immediate checks and permanent partnerships, then train a child. | Career stories and neighborhood goals provide the narrative. No separate scripted story campaign. |
| 15 · Political economy | Work for wages, run a small business, employ a workforce, take a company public and vote on taxes, housing and freight subsidies. | One founder can occupy several roles. Government and the four social classes are not separately playable factions. |
| 16 · City building | Explore four seeded 24×24 districts with rivers, railways, distinct soils, trees, deposits, seasons, weather, local populations and 11 kinds of buildings. Sketch roads and buildings as a saved plan, inspect cost, undo, construct and relocate. | The 2,304 cells include water, rail and other protected terrain. The city has district boundaries. |

### How to verify

[Career playthroughs](../scripts/play-careers.mjs) exercise each first license from zero. [Family playthrough](../scripts/play-family.mjs) takes a worker through an offer, reload, mastery, inheritance and the album. [Planning playthrough](../scripts/play-planning.mjs) covers a saved seven-site plan, camera controls, a postcard, paid rewind, manual checkpoint and catch-up. [Campaign playthrough](../scripts/play-campaign.mjs) reaches the tower from a blank profile. The [full campaign report](full-campaign.md) includes all four landmarks and three gold medals across 18 model runs, including comparisons of compact and expanded neighborhoods.

## 2026-12-23 • The four districts

The numbers follow [Roadmap.md](../Roadmap.md). This is a working checklist. A feature counts as playable when a player can reach it from the game, its effects survive a save and the relevant path has been exercised. A small version of a feature is described by what it actually does.

| Roadmap | Playable scope being verified | Outstanding work |
|---|---|---|
| 1 · Game and UI | City, Goods, Career, Company, Neighbors, Exchange, portfolio, settings, live price chart, speed controls, local saves, music, HTML and desktop packages | Recheck the expanded interface, offline catch-up and sharing. No network multiplayer, advertising or remote analytics. |
| 2 · Progression | Handwork and trading skill lines, three specialties, eight technologies, milestone choices, tutors and books | Limit order licenses and investment career |
| 3 · Economy | Production, rival businesses, payroll, timed public works, spoilage, property and rents | Finance, ordinances and specialized products |
| 4 · New Game+ | Fresh seeds and a founding grant that grows with landmarks and fair medals | Family succession |
| 5 · Economy controls | Inventory, manual crafting, prices, reserves, export floors, employees and study | Verify all new player paths |
| 6 · Trading | Order book, margin, limit orders and automatic exits | More automation and pairs |
| 7 · Narrator | Market shocks, city demand, freight sentiment and competing businesses | Surface longer-term events |
| 8 · Time travel | A manual checkpoint can be restored independently of autosave | Rewind history |
| 9–11 · Survival | Needs, food, medicine, handcraft quality, timber-assisted breaks, rest interruption, wage modifiers, protected stock and refrigeration | Long-session balance and interruption tests |
| 12–14 · Endgame and story | Named neighborhood storylines, twelve construction stages, escalating fairs, permanent build choices and replay | Validate a full four-district campaign |
| 15 · Political economy | Paid labor, independent firms and city projects | Policy choices and public finance. The four social classes are not separately playable. |
| 16 · City building | Four 12-lot districts, eleven building types, production bonuses, apartments, parks, power, transport and local industry | Verify at different screen sizes and during extended play |
