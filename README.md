# Capital City

Step off the train on First Avenue with empty pockets. Pick up a shift, choose a career and decide what to leave your family. Play your own career offline or share your city with up to three friends. Solo saves stay on your device.

The [game design document](docs/game-design.md) covers the core loop, unlocks, catalogs, economy, multiplayer rules and a reproducible opening playthrough.

## Start playing

Play [in your browser](https://vmi3395973.contaboserver.net/game) or open **Capital City.html** offline in a recent Chromium browser. For desktop play, extract the entire archive and launch **Capital City.exe** on Windows or **capital-city** on Linux. F11 toggles fullscreen. The unsigned x64 builds are release candidates.

Choose **English**, **Українська** or **Русский** below the title menu or in **Settings** during play. The game follows your browser’s language until you choose one. Your choice stays on this device, separate from the city save.

On Debian or Ubuntu, the **capital-city-amd64.deb** installer adds a Capital City shortcut to the applications menu. The portable Linux archive also works without installation. On desktops that restrict unprivileged user namespaces, the portable launcher opens the included game in the system browser. If a browser does not open automatically, open **resources/app/index.html** directly. Use Export and Import to move between browser and desktop profiles.

- **First Avenue** starts with $0. Deliver papers in **Work**. Three shifts open steady work and the freight yard. Freight pays more and costs calm. The library opens at six shifts and **Career** at ten. The clock waits until you clock in or choose a license. Daily needs stay covered for the first 20 cycles after you choose a career.
- **Rail Rush** gives you a different shared seed each UTC day. Try to make 20 deliveries within 96 production cycles for a $2,500 prize. The city stays open after the race.
- **Hard Winter** opens with $45 and Entrepreneurship. Deliver freight, then set aside the materials for two Exchange Tower stages by cycle 72. The first 36 cycles are snowy.
- **Merchant Freeport** opens with $120 and access to both City and Exchange. Reach $1,500 in net worth by cycle 60. Moving money between your wallet and broker leaves that total unchanged.
- **People’s Charter** starts you in City Hall with $33 of public debt. Win two elections and reach 70 average prosperity by cycle 120. Try funding three public works jobs in the second term.
- **Open City** starts with Entrepreneurship, all four districts, rail freight, free construction and upgrades, and $100,000. The rest of the economy still runs.

After choosing a license, look for **Career focus** on the Work time card. It shows what counts toward a letter, where to go next, and what you chose when you replied. Switch between licenses or waiting letters without losing progress. **Read and reply** takes you to the offer. A reply opens Training, where you can spend 60 study points to specialize.

Each timed scenario shows the next move, remaining cycles and gross prize. The clock pauses when you reach the final playable cycle. Take your last actions, then resume to continue the city. After a win or miss, **Retry same seed** starts fresh and preserves your checkpoint. Best finishes stay on this device, with a separate record for each Rail Rush day.

**Crafting** and **After hours** are available immediately. Grow food, gather timber, eat or rest. Learn Engineering or finish three freight orders to open **Crafting → Workshop**. Sell the finished goods or keep bread, preserves, soap and first aid kits for **After hours**. Higher quality restores more.

### Play together

In the [browser game](https://vmi3395973.contaboserver.net/game), open **Settings → Multiplayer → Open this world**. This brings a copy of your First Avenue career, company and map online. Your local save stays separate. You can also choose [Play together](https://vmi3395973.contaboserver.net/partners) from the title. Rail Rush, Open City, scripted storylines, succession and programmable wholesale orders stay in solo. Desktop and offline versions open the online game in the browser. Use Export and Import first to carry a desktop city across.

Share your private code with up to three people you trust. Guests enter it under **Join world** and start with $0. The footer shows who is online. Click it to manage invitations, rotate the code, remove a participant or return to solo.

- **Work → Career** lets each person choose their own path. Choose Entrepreneurship to build. A founder owns the lots they develop. Everyone can use the roads and inspect neighboring businesses.
- **Neighbors → Post an offer** lets you hire another founder for a vacant workshop, bid on a job, buy stock or sell a product. For a live supply line, pick a workshop at either end. Price and capacity matter. Payment happens when goods leave, so a paid load still arrives if you end the contract.
- Contract trucks can take streets built by any founder. For journeys beyond 192 blocks, either trading partner can study **Rail signals**. The **In transit** list shows the current leg and time remaining until the goods reach the buyer.
- After learning Science, open **Career → Institute** to research and publish a handbook. Other founders with Institute access and the prerequisite can buy it from **Neighbors**. Each study point saved pays the author $1.
- Shops compete for the same households, land and labor. Founders trade on one stock exchange. City Hall sets a single wage floor and tax policy. Each career, brokerage account, loan, warehouse and company belongs to its founder.

Time advances at normal speed while someone plays. Return with the same browser profile and cookies to resume. Worlds expire after 30 inactive days. **Return to solo** preserves the online seat. **Give up seat** permanently retires the guest. The host can delete the entire online world.

### Explore a finished block

For a working example, import **Riverside.json** through **Settings → Import** after starting a game. Import replaces the current autosave, so keep a checkpoint first if you want to return. The example is paused in Open City with 63 buildings and 56 road segments. Zoom out to see the freight station and industrial blocks. Choose **Freight** to dispatch orders or **Goods → Logistics** to inspect payroll and deliveries. Use Resume when you want the city to run.

### Pick your first license

| Path | First move | Long-term goal |
| --- | --- | --- |
| Handwork | Raise your wages, then train in the skilled trades | Complete 200 paid shifts |
| Investment | Save the last 50 cents from your first ten paper shifts or back a local business | Earn $100 from investments |
| Management | Register a firm and send the crew on a free mail run | Complete 24 crew jobs |
| Science | Work at the library, research apprenticeships and start publishing | Write five handbooks |
| Engineering | Make tools in Crafting and auction finished inventions | Sell 12 inventions |
| Personal development | Take a walk or study at the diner | Keep every need at 80% or higher for 96 waking cycles |
| Trading | Deposit funds and trade a fraction of the freight index | Close eight positions at a profit after fees |
| Entrepreneurship | Choose a free garden or sawmill in Riverside | Finish Exchange Tower |
| Government official | Represent workers, Main Street or industry in City Hall | Win three elections |

Handwork costs $2. The first specialty costs $5. Additional specialties cost progressively more. Queue a license to buy it automatically when you can afford it. A career letter in **Work** offers a one-time check or a lasting partnership. Collect a career honor to start the next generation with a family grant and an optional apprenticeship. A published handbook also passes down a technology.

### Develop a second specialty

- In **Work**, follow **The Night Line** after the introductory period. Keep a neighborhood project on your own schedule or take a deadline for better pay. Three decisions shape this generation’s benefits and the family album.
- In **Career → Training**, choose a focus after a career offer. Look ahead in the Institute’s three branches, queue a goal and study the prerequisites in order. Trade published field guides with neighbors for courses you haven’t learned.
- **After hours** offers a boarding room, apartment or cottage after 30 shifts, a license and the introductory period. Clothing and water support paid shifts. Going without them keeps your ordinary pay. After 24 supplied shifts, choose a home improvement.
- In **Crafting → Workshop**, compare the inputs for 41 products in six trades. Plan a guild order to see which batch to make next. Fund equipment and build expertise. Reach master rank or earn $2,000 in workshop revenue to offer a numbered edition. Choose how to advertise, watch sales and decide when to mark down remaining stock.
- In **Goods → Trade desk**, compare live exchange rates, inspect past closes or price a larger lot. Set a limit, reserve and trigger to leave a standing order. A rule can watch another pair. A purchase uses money, a sale pays money and swaps use whole goods. All 30 directions across the six assets are available as you unlock them.
- Selling to a neighbor on credit involves a risk of refusal. Check the escrow and choose between immediate settlement and a claim. Investors may receive a private tip. Reporting it, trading and settling an investigation lead to different payouts and possible suspensions.

### Serve on the council

Open **City Hall** after learning Government official. Choose a constituency and chair three hearings. Bills show their projected support, treasury impact and political cost. Keep your pledge for seven extra points in the election. A tie goes to your challenger. You can leave between hearings and come back when you’re ready.

Policies affect wages, hiring, clinics, taxes, credit and trade. Your first win opens community grants and **Labor agreements**. Negotiate before the first vote of a term. The city pays from its own treasury. Meet both demands by election night to open a trade school, store or mill expansion. Break the deal and face a walkout next term.

### Build a neighborhood

1. Learn Entrepreneurship to reveal **City**. Drag to pan, scroll or pinch to zoom, or select a spot on the overview. Arrow keys move between lots and Enter selects one. All four districts and neighboring firms share one continuous map.
2. Select the district name to open **City directory**. Claim development rights, enter coordinates or jump to a district. Under **Saved places**, name the center of the map and choose **Save location**. You can keep 16 pins.
3. Pick a market garden or sawmill and choose open land. Your first business is free and you run it yourself. A cycle takes six game seconds. On First Avenue your first two deliveries have no deadline. Then choose a specialty and watch the timers in **Freight**.
4. Use **Plan layout** to sketch buildings and roads before paying. Select the next workshop to **Hire** a worker, or use **Hire for all sites** to fill vacancies automatically. Homes shorten commutes. You pay workers per completed batch.
5. Select a garden, choose **Route output**, then select a pharmacy. Unlinked goods go to storage. You can also sell to a neighboring firm or sign a supply contract. Connected roads double cart loads. Research **Rail signals** for routes over 192 blocks.
6. Check shipments and wages in **Goods → Logistics**. Set reserves and minimum prices for depot exports in **Goods**. Research **Automatic controls** or hire a company engineer to install machinery.
7. Follow **Landmarks** to complete Exchange Tower, Grand Terminal and Metropolitan Hall. With 22 deliveries you can then claim Crown Heights. Empire Spire needs local production and three World’s Fair medals.

Use **Map layers** next to zoom to find suitable farmland, woodland and iron. **Workers** shows vacancies and commutes. **Freight** shows on-site output and draws arrows to connected customers. Select **Find a problem** to cycle between workshops needing attention.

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

The built game also has phone and language walkthroughs. Run `pnpm test:mobile` for pinning and scroll restoration, `pnpm test:languages` for language changes and saves, and `pnpm test:localized-career`, `pnpm test:localized-city` and `pnpm test:localized-exchange` for localized journeys. Each starts its own local preview.

Run these in a second terminal against the preview server. Browser scripts accept a game URL as their first argument and save screenshots under `test-results/capital-city/`.

- `pnpm test:career-journey` follows a founder with two waiting letters through a partnership, a cash offer, advanced practice, an honor and a visit to the Institute.
- `pnpm test:careers`, `pnpm test:government` and `pnpm test:family` cover starting paths, elections and inheritance. `node scripts/play-lifetimes.mjs` takes seven careers through succession.
- `pnpm test:campaign` plays from a blank profile to Exchange Tower. `node scripts/play-metropolis.mjs` targets all four landmarks. `pnpm test:city` imports an advanced city for late-game checks.
- `pnpm test:planning` covers the camera, planning, sharing, saves and time controls. `node scripts/play-world.mjs` tests cross-district routes, pins and rail. `pnpm test:neighborhood` creates and reloads `test-results/capital-city/Riverside.json`.
- `node scripts/play-workshop.mjs http://127.0.0.1:4182/game` checks household supplies. See the [feedback service guide](server/feedback/README.md) for private inbox tests.

Additional playtests cover the trade desk, merchant defaults, story chapters, training, home improvements, editions and search. Run `pnpm test:rooms` to check the private service and two four-founder campaigns. After a production build, `pnpm test:partners` uses a local in-memory service and two browser profiles. Run `node scripts/play-contracts.mjs` for vacancy, counteroffer and shipping checks. See [running shared worlds](server/partners/README.md) for deployment.

The [market profile](docs/simulation-profiling.md) includes the command for reproducing the eight-hour model test.

### Packaging

`pnpm desktop` builds the web game and uses Python 3 to package the standalone HTML and both desktop archives in `release/`. The packaging script downloads the pinned Electron runtime archives and checks each SHA-256 digest. Set `CAPITAL_RUNTIME` to reuse a local directory containing those archives. The web build, release packages and test captures are ignored by Git.

On Linux, build the archives first and then run `pnpm desktop:deb` as a regular user with `dpkg-deb` available. This creates a Debian package with menu integration and the pinned Chromium helper’s required permissions. The build does not install it or change the machine’s settings.

To verify a complete release set, copy the neighborhood test’s `Riverside.json` into `release/` and run `pnpm desktop:verify` with Python 3.11 or newer. It checks the standalone file, both archives, the installer contents and the example save before writing `release/SHA256SUMS`. It reads the installer without extracting it.

The repository license is in [LICENSE](LICENSE). The build includes third-party notices. Desktop distribution outside this workspace, code signing and storefront submission are separate release steps.

After extracting a desktop build, run `pnpm test:desktop /absolute/path/to/executable` from a graphical session. For Linux desktop automation use the extracted `capital-city-bin` executable. The portable `capital-city` launcher may choose the browser. The test uses an isolated profile, quits immediately after construction, then relaunches twice to verify both exit saving and a manual checkpoint.
