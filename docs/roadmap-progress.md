# Capital City • Roadmap progress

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
