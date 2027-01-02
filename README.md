# Capital City

Step off the train on First Avenue with empty pockets. Deliver papers for wages or grow your own food. Learn new skills as you work, plan a career and decide what to leave your family. Play offline or share your city with up to three friends. Solo saves stay on your device.

The [game design document](docs/game-design.md) covers the core loop, unlocks, catalogs, economy, multiplayer rules and a reproducible opening playthrough.

## Start playing

Play [in your browser](https://vmi3395973.contaboserver.net/game) or open **Capital City.html** offline in a recent Chromium browser. For desktop play, extract the entire archive and launch **Capital City.exe** on Windows or **capital-city** on Linux. F11 toggles fullscreen. The unsigned x64 builds are release candidates.

Choose **English**, **Українська** or **Русский** below the title menu or in **Settings** during play. The game follows your browser’s language until you choose one. Your choice stays on this device, separate from the city save.

Tap a **?** beside an action to read how it works. Close it with **×**, Escape or a tap outside. The solo clock waits while you read. Shared cities keep running.

On Debian or Ubuntu, the **capital-city-amd64.deb** installer adds a Capital City shortcut to the applications menu. The portable Linux archive also works without installation. On desktops that restrict unprivileged user namespaces, the portable launcher opens the included game in the system browser. If a browser does not open automatically, open **resources/app/index.html** directly. Use Export and Import to move between browser and desktop profiles.

- **First Avenue** starts with $0. Choose **Work for wages** or **Start crafting**. Papers pay cash and give food every fourth shift. Growers can eat their harvest or sell one food at a time. The clock waits for your choice. Basic needs stay covered for the first 20 cycles.
- **Rail Rush** starts with $36 and a different shared seed each UTC day. Try to make 20 deliveries within 96 production cycles for a $2,500 prize. The city stays open after the race.
- **Hard Winter** opens with $45 and Entrepreneurship. Deliver freight, then set aside the materials for two Exchange Tower stages by cycle 72. The first 36 cycles are snowy.
- **Merchant Freeport** opens with $120 and access to both City and Exchange. Reach $1,500 in net worth by cycle 60. Moving money between your wallet and broker leaves that total unchanged.
- **People’s Charter** starts you in City Hall with $33 of public debt. Win two elections and reach 70 average prosperity by cycle 120. Try funding three public works jobs in the second term.
- **Open City** starts with all 102 skills, all four districts, rail freight, free construction and upgrades, and $100,000. The rest of the economy still runs.

Timed scenarios start with the skills needed for their deadlines. First Avenue lets you choose every step yourself.

Each timed scenario shows remaining cycles and the gross prize. Tap **?** beside its name for a suggested next move. The clock pauses when you reach the final playable cycle. Take your last actions, then resume to continue the city. After a win or miss, **Retry same seed** starts fresh and preserves your checkpoint. Best finishes stay on this device, with a separate record for each Rail Rush day.

### Plan your skills

Your first livelihood is free. Choose paid work or grow food. A worker can buy a seed kit for **$160** to start crafting. A grower can deliver **30 Food** to start paid work. You confirm that purchase or delivery yourself, even if you queued the skill.

Open **Career** and tap a skill for its checklist. **Next step** takes you to the first missing prerequisite or activity. Progress is cumulative. Learning a skill leaves your achievements intact.

- Queue **Standing shift** and complete 180 paid shifts. Clock in for automatic shifts once you qualify. Only actual shifts count.
- Queue **Quarrying** followed by **Forestry**. After 24 gathering batches you can learn to quarry stone. After 40 total you can learn to cut timber. Take a break when Calm runs low.
- To learn **Smithing**, gather 35 batches of timber and 12 of stone. In **Crafting → Workshop**, spend 1 Timber and 1 Stone per batch of tools. Make eight batches to qualify for **Workshop trades** and open the Bakery.
- Quarry 20 batches of stone in total to learn **Prospecting**. Mine 16 batches of iron ore to learn **Copper mining**. **Engine assembly** takes both Copper mining and Workshop trades, 16 batches of tools and 10 batches of native copper. Build each engine in **Workshop → Materials** with 2 Tools, 2 Iron ore and 1 Native copper.
- Mill flour and bake bread. After four manual batches across the workshop trades, learn **Baking plans** to follow a recipe with **Make next**. At 12 total, learn **Multi-batch plans** to mix up to ten batches in one plan. The separate **Batch work** skill lets you gather or make up to five batches of basic goods per tap.
- Sell one Food at a time from either opening. After 30 sales, learn **Wholesale**. **Enterprise** needs eight wholesale deals worth at least $100 in total. Both purchases and sales count.
- **Futures** needs **Options** and **Advanced orders**, 24 Exchange fills and four borough stock deals. **Queue** adds the missing prerequisites in order, counting shared skills once.

The queue stops at the first unmet requirement. Move a ready skill ahead of it to learn that skill immediately. Removing a prerequisite also removes the goals that depend on it.

The [opening playtests](docs/career-playtests.md) target roughly two minutes per skill including reading and planning. Faster play earns skills sooner. See the [skill catalog](docs/game-design.md#complete-skill-catalog) for all 102 skills.

**Save format.** Start a fresh city or load a `capital-city/7` save. This milestone starts a new save format for the separate trees, references and lessons.

### Learn across three trees

- **Skills** unlock actions as you work. The checklist shows your current targets. You keep all the progress you earn.
- **Engineering** uses hands-on experience from making goods, production, calculations and field trials. Learn Workshop trades to start developing technologies at **Career → Institute**.
- **Science** uses study points from reading, library shifts, written work and research facilities. Learn Research to start exploring theories. You can earn a living publishing papers without running a factory.

For example, learn Physics, then study Mechanical dynamics using Machine tools you developed or a book you bought. A manufacturer can buy your paper to develop Assembly lines. Learning the underlying theory personally also reduces the engineering cost by 10%.

**Career → Expertise** shows which fields lead in each tree and what that does to learning costs, Calm use, quality and work speed. An even spread is neutral. Two strong fields can earn an extra shared benefit. Learn **Adaptability** to halve penalties or **Deliberate practice** to increase bonuses by 20%.

A manual lets you follow an activity before you have the skill. A book supplies technology and a journal paper supplies theory. A copy cuts the work for mastery by 25%. A direct lesson cuts it by 40%. Together they save 55% before rounding. You still need the earlier subjects in your own branch to master it. Find copies in the Institute’s reference library in solo play.

### Play together

In the [browser game](https://vmi3395973.contaboserver.net/game), open **Settings → Multiplayer → Open this world**. This brings a copy of your First Avenue career, company and map online. Your local save stays separate. You can also choose [Play together](https://vmi3395973.contaboserver.net/partners) from the title. Rail Rush, Open City, scripted storylines, succession and programmable wholesale orders stay in solo. Desktop and offline versions open the online game in the browser. Use Export and Import first to carry a desktop city across.

Share your private code with up to three people you trust. Guests enter it under **Join world** and start with $0. The footer shows who is online. Click it to manage invitations, rotate the code, remove a participant or return to solo.

- Each founder has their own milestones and skill queue. Paid partner shifts and Exchange fills count toward the founder who earned them. Learn **Enterprise** to build. A founder owns the lots they develop. Everyone can use the roads and inspect neighboring businesses.
- Learning **Trade relations** opens Neighbors. Use **Post an offer** to bid on a job, buy stock or sell a product. With **Factory staffing** you can also hire another founder for a vacant workshop. For a live supply line, pick a workshop at either end. Price and capacity matter. Payment happens when goods leave, so a paid load still arrives if you end the contract.
- Contract trucks can take streets built by any founder. For journeys beyond 192 blocks, either trading partner can study **Rail signals**. The **In transit** list shows the current leg and time remaining until the goods reach the buyer.
- With **Trade relations**, open **Neighbors** to buy manuals, engineering books and papers from other founders. **Publishing** lets authors sell copies of subjects they have mastered. An online founder with **Teaching** can also teach a skill, mentor an engineer or tutor a science student. The instructor or author receives the full price.
- Founders draw food, timber, stone, iron ore and native copper from shared reserves that replenish every fourth cycle. Shops compete for the same households, land and labor. Founders trade on one stock exchange. City Hall sets a single wage floor and tax policy. Each career, brokerage account, loan, warehouse and company belongs to its founder.

Time advances at normal speed while someone plays. Return with the same browser profile and cookies to resume. Worlds expire after 30 inactive days. **Return to solo** preserves the online seat. **Give up seat** permanently retires the guest. The host can delete the entire online world.

### Explore a finished block

For a working example, import a `capital-city/7` copy of **Riverside.json** through **Settings → Import** after starting a game. Import replaces the current autosave, so keep a checkpoint first if you want to return. The example is paused in Open City with 63 buildings and 56 road segments. Zoom out to see the freight station and industrial blocks. Choose **Freight** to dispatch orders or **Goods → Logistics** to inspect payroll and deliveries. Use Resume when you want the city to run.

### Work toward a career honor

| Path | First move | Long-term goal |
| --- | --- | --- |
| Handwork | Deliver papers and learn Freight shifts | Complete 200 paid shifts |
| Investment | Learn Savings after $150 in wholesale deals and open a deposit | Earn $100 from investments |
| Management | Register a firm and send the crew on a free mail run | Complete 24 crew jobs |
| Science | Study theories at the Institute and publish papers | Publish five works |
| Engineering | Make tools in Crafting and auction finished inventions | Sell 12 inventions |
| Personal development | Take a walk or study at the diner | Keep every need at 80% or higher for 96 waking cycles |
| Trading | Deposit funds and trade a fraction of the freight index | Close eight positions at a profit after fees |
| Entrepreneurship | Buy a $32 garden or $36 sawmill in Riverside | Finish Exchange Tower |
| Government official | Represent workers, Main Street or industry in City Hall | Win three elections |

A career letter in **Work** offers a one-time check or a lasting partnership. Learn **Negotiation** to reply. **Professional honors** lets you claim honors and start the next generation with a family grant and an optional apprenticeship. A published handbook also passes down a technology.

### Explore other careers

- In **Work**, learn **Night Line** and follow the story after the introductory period. Keep a neighborhood project on your own schedule or take a deadline for better pay. Three decisions shape this generation’s benefits and the family album.
- In **Career → Institute**, explore the science and engineering graphs, queue a technology and trade publications with neighbors.
- **After hours** offers a boarding room, apartment or cottage once you learn Housekeeping. Clothing and water support paid shifts. Going without them keeps your ordinary pay. With Renovation and 24 supplied shifts, choose a home improvement.
- Open **Goods → Wholesale** to buy and sell minerals as you unlock them. Mining advances gathering milestones even if you sell the ore. Buying minerals counts toward trade milestones. The Foundry turns iron ore into concentrate and stone into silica sand. Rail works uses iron ore for plates and native copper for coils.
- In **Crafting → Workshop**, discover 41 products across six trades. Open the question mark beside your trade rank for a research lead. Sell the whole lot here or learn **Wholesale** and sell any quantity from **Goods → Wholesale**. Learn **Artisan contracts** to tune equipment and fill guild orders.
- Learn **Signature collections** and reach either master rank in one trade or $2,000 in workshop revenue to offer a numbered edition. Choose how to advertise, watch sales and decide when to mark down remaining stock.
- Learn Barter. In **Goods → Trade desk**, compare live exchange rates, inspect past closes or price a larger lot. Learn Standing instructions and set a limit, reserve and trigger to leave a standing order. A rule can watch another pair. A purchase uses money, a sale pays money and swaps use whole goods. Cash and eight goods give 72 directed pairs.
- Selling to a neighbor on credit involves a risk of refusal. Check the escrow and choose between immediate settlement and a claim. Investors may receive a private tip. Reporting it, trading and settling an investigation lead to different payouts and possible suspensions.

### Serve on the council

Open **City Hall** after learning Public office. Learn Public outreach and Legislation to introduce bills. Choose a constituency and chair three hearings. Bills show their projected support, treasury impact and political cost. Keep your pledge for seven extra points in the election. A tie goes to your challenger. You can leave between hearings and come back when you’re ready.

Policies affect wages, hiring, clinics, taxes, credit and trade. Your first win opens community grants and **Labor agreements**. Negotiate before the first vote of a term. The city pays from its own treasury. Meet both demands by election night to open a trade school, store or mill expansion. Break the deal and face a walkout next term.

### Build a neighborhood

1. Learn Wholesale, complete eight deals worth at least $100 in total and learn Enterprise to reveal **City**. Drag to pan, scroll or pinch to zoom, or select a spot on the overview. Arrow keys move between lots and Enter selects one. All four districts and neighboring firms share one continuous map.
2. Select the district name to open **City directory**. Claim development rights, enter coordinates or jump to a district. Under **Saved places**, name the center of the map and choose **Save location**. You can keep 16 pins.
3. Buy a **Market garden** ($32) or **Sawmill** ($36) on open land. You work the first production site yourself. A cycle takes six game seconds. Select the site to see its status and completed batches. On First Avenue your first two deliveries have no deadline.
4. After the first building, learn **Local hiring** in Enterprise or directly at an unstaffed site. Select **Sawmill · Unstaffed** or tap the building on the map, then choose **Hire**. Workers are available before you build housing. They commute, then earn wages per completed batch. **Factory staffing** adds automatic hiring and wage controls.
5. Deliver two freight orders yourself. Choose **Learn Housebuilding** in City, then place **Apartments** ($96) on an empty lot. Tap the building to see occupancy and food due. Keep food in stock. Every three tenants add one local worker, and living near work shortens commutes.
6. With **Road building** and **Quarrying**, select an empty lot and choose **Pave road · 1 stone** to save $3. Learn **Blueprints** to sketch buildings and roads before paying. **Plan layout** uses cash for roads. Only Open City waives construction costs.
7. Select a garden, choose **Route output**, then select a pharmacy. Unlinked goods go to storage. You can also sell to a neighboring firm or sign a supply contract. Connected roads double cart loads. Research **Rail signals** for routes over 192 blocks.
8. Check shipments and wages in **Goods → Logistics**. Set reserves and minimum prices for depot exports in **Goods**. Research **Automatic controls** or hire a company engineer to install machinery.
9. Follow **Landmarks** to complete Exchange Tower, Grand Terminal and Metropolitan Hall. With 22 deliveries you can then claim Crown Heights. Empire Spire needs local production and three World’s Fair medals.

Use **Map layers** next to zoom to find suitable farmland, woodland and iron. On industrial sites the Tool shop uses 2 Timber and local ore, while Motor works uses 2 Tools and 1 Medicine. Freight orders cover the five goods produced by buildings. Depot exports also accept all three minerals. **Workers** shows vacancies and commutes. **Freight** shows on-site output and draws arrows to connected customers. Select **Find a problem** to cycle between workshops needing attention.

### Controls and saves

- On a phone, swipe the bottom row to reach more tabs. Open **All** (**Усі** / **Все**) to pin destinations, including Account and Settings. Your two newest pins stay visible as you swipe. Tap the active tab to return to the top. When you switch back to Goods or Crafting, the last subpage is still open.
- Tap the inventory icons beside your wallet for names, quantities, storage limits and current demand. In Goods, the view buttons stay visible as you scroll. Tap a commodity’s price to see its history.
- On a phone, use **Cash transfer** or **Order ticket** on the Exchange quote board, then **Chart** on the ticket to jump back. These shortcuts preserve your draft.
- In the Exchange, type fractional amounts with either a period or a comma. For example, `0.05` and `0,05` place the same quantity.

- Press **/** or choose the magnifying glass to pause and find an unlocked tab or a control on the current page. Arrow keys move through results. Enter opens a tab or focuses a control so you can check the price first. Escape closes search.

- Use the clock to pause, run at 1× to 8× or advance up to two minutes. Space pauses outside interactive controls. Number keys open unlocked tabs in desktop order. Select the skyline to return to the title.
- Open **After hours** or select a need in the status bar. Meals, sleep, medicine and breaks keep you healthy. At critical levels, work pays half. Recovery at the infirmary costs 10% of the cash you carry.
- **Settings → Save** keeps a separate checkpoint. **Load** returns to it. Autosave normally updates the resume slot every 30 seconds. A new game replaces that slot and keeps the checkpoint.
- After the introductory period, leaving a running game for at least a minute lets you catch up by up to five minutes on return. Catch-up advances wages, markets, needs, freight deadlines and payroll. Rewind to one of the last three one-minute snapshots in the current session for 5% of the cash held at that point.
- Use **Export** before switching devices, moving the standalone file or clearing browser data. **Import** opens a portable save. Match the file encoding under **File options**. Local saves are specific to the browser profile or desktop app. Older prototype saves are incompatible.
- Adjust master, music and effects volumes independently in Settings. The map honors the system reduced-motion preference. The family album can save a postcard locally.

### Private feedback

In the [online game](https://vmi3395973.contaboserver.net/game), choose **Feedback** beside autosave to report a bug or suggest a feature. Offline copies show the web address. You send a category and message. Your save stays local. Check **My feedback** in the same browser profile for replies. Anyone using that profile can see them. Clearing site cookies removes access.

See [roadmap progress](docs/roadmap-progress.md) for implemented scope, limitations and the full campaign study.

## Development

Use Node 26 through nvm, pnpm and the checked-in lockfile. The development server prints the local URL. The game is at `/` or `/game`, the component library at `/ui-kit` and the market lab at `/simulation`.

```sh
source ~/.nvm/nvm.sh
nvm use 26
pnpm install --frozen-lockfile
pnpm dev
```

### Verification

```sh
pnpm check
pnpm test --maxWorkers=2
pnpm exec playwright install chromium
pnpm build
pnpm serve --host 127.0.0.1 --port 4182 --strictPort
```

After building, `pnpm test:challenge-guide` and `pnpm test:challenge-retry` serve the build on their own ports. They cover all four challenges, a cycle 40 Charter win, a last-cycle pause and restoring a checkpoint after retry.

Run `pnpm test:hints` after building to check help dialogs, keyboard and touch controls, focus restoration, solo time and small-screen layouts.

Run `pnpm test:bakery` after building to play from Gathering through engine assembly. It checks mining unlocks, tool and engine costs, recipe discovery, both planning skills, mixed batches, partial sales and layouts down to 320 px.

Run `pnpm test:skill-planner` to queue a cross-branch goal, change its priority and inspect all 102 skills in each language. The built game also has phone and language walkthroughs. Run `pnpm test:mobile` for pinning and scroll restoration, `pnpm test:languages` for language changes and saves, and `pnpm test:localized-career`, `pnpm test:localized-city` and `pnpm test:localized-exchange` for localized journeys. Each starts its own local preview.

Run `pnpm test:first-shift` for the grower opening or `node scripts/play-opening.mjs` to follow a worker to the first freight delivery. Use a second terminal against the preview server. These two scripts accept a game URL as their first argument. Older scenario walkthroughs listed below may still refer to the former cash-based licenses.

- `pnpm test:career-journey` follows a founder with two waiting letters through a partnership, a cash offer, an honor and a visit to the Institute.
- `pnpm test:careers`, `pnpm test:government` and `pnpm test:family` cover starting paths, elections and inheritance. `node scripts/play-lifetimes.mjs` takes seven careers through succession.
- `pnpm test:campaign` plays from a blank profile to Exchange Tower. `node scripts/play-metropolis.mjs` targets all four landmarks. `pnpm test:city` imports an advanced city for late-game checks.
- `pnpm test:planning` covers the camera, planning, sharing, saves and time controls. `node scripts/play-world.mjs` tests cross-district routes, pins and rail. `pnpm test:neighborhood` creates and reloads `test-results/capital-city/Riverside.json`.
- `node scripts/play-workshop.mjs http://127.0.0.1:4182/game` checks household supplies. See the [feedback service guide](server/feedback/README.md) for private inbox tests.

Additional playtests cover the trade desk, merchant defaults, story chapters, research, home improvements, editions and search. Run `pnpm test:rooms` to check the private service and two four-founder campaigns. After a production build, `pnpm test:partners` uses a local in-memory service and two browser profiles. Run `node scripts/play-contracts.mjs` for vacancy, counteroffer and shipping checks. See [running shared worlds](server/partners/README.md) for deployment.

The [market profile](docs/simulation-profiling.md) includes the command for reproducing the eight-hour model test.

### Packaging

`pnpm desktop` builds the web game and uses Python 3 to package the standalone HTML and both desktop archives in `release/`. The packaging script downloads the pinned Electron runtime archives and checks each SHA-256 digest. Set `CAPITAL_RUNTIME` to reuse a local directory containing those archives. The web build, release packages and test captures are ignored by Git.

On Linux, build the archives first and then run `pnpm desktop:deb` as a regular user with `dpkg-deb` available. This creates a Debian package with menu integration and the pinned Chromium helper’s required permissions. The build does not install it or change the machine’s settings.

To verify a complete release set, copy the neighborhood test’s `Riverside.json` into `release/` and run `pnpm desktop:verify` with Python 3.11 or newer. It checks the standalone file, both archives, the installer contents and the example save before writing `release/SHA256SUMS`. It reads the installer without extracting it.

The repository license is in [LICENSE](LICENSE). The build includes third-party notices. Desktop distribution outside this workspace, code signing and storefront submission are separate release steps.

After extracting a desktop build, run `pnpm test:desktop /absolute/path/to/executable` from a graphical session. For Linux desktop automation use the extracted `capital-city-bin` executable. The portable `capital-city` launcher may choose the browser. The test uses an isolated profile, quits immediately after construction, then relaunches twice to verify both exit saving and a manual checkpoint.
