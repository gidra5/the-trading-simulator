# Capital City

Step off the train on First Avenue with empty pockets. Pick up a shift, choose a career and decide what to leave your family. Capital City is a single-player game set in a fictional American metropolis. The economy, stock exchange and neighborhoods all run locally.

## Start playing

Play [in your browser](https://vmi3395973.contaboserver.net/game) or open **Capital City.html** offline in a recent Chromium browser. For desktop play, extract the entire archive and launch **Capital City.exe** on Windows or **capital-city** on Linux. F11 toggles fullscreen. The unsigned x64 builds are release candidates.

On Debian or Ubuntu, the **capital-city-amd64.deb** installer adds a Capital City shortcut to the applications menu. The portable Linux archive also works without installation. On desktops that restrict unprivileged user namespaces, the portable launcher opens the included game in the system browser. If a browser does not open automatically, open **resources/app/index.html** directly. Use Export and Import to move between browser and desktop profiles.

- **First Avenue** starts with $0. Deliver papers in **Work**. Three shifts open steady work and the freight yard. Freight pays more and costs calm. The library opens at six shifts and **Career** at ten. The clock waits until you clock in or choose a license. Daily needs stay covered for the first 20 cycles after you choose a career.
- **Rail Rush** gives you a different shared seed each UTC day. Try to make 20 deliveries within 96 production cycles for a $2,500 prize. The city stays open after the race.
- **Open City** starts with Entrepreneurship, all four districts, rail freight, free construction and upgrades, and $100,000. The rest of the economy still runs.

**Crafting** and **After hours** are available immediately. Grow food, gather timber, eat or rest. Learn Engineering or finish three freight orders to open **Crafting → Workshop**. Sell the finished goods or keep bread, preserves, soap and first aid kits for **After hours**. Higher quality restores more.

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

### Controls and saves

- Use the clock to pause, run at 1× to 8× or advance up to two minutes. Space pauses outside interactive controls. Number keys open visible tabs in order. Select the skyline to return to the title.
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

Run these in a second terminal against the preview server. Browser scripts accept a game URL as their first argument and save screenshots under `test-results/capital-city/`.

- `pnpm test:careers`, `pnpm test:government` and `pnpm test:family` cover starting paths, elections and inheritance. `node scripts/play-lifetimes.mjs` takes seven careers through succession.
- `pnpm test:campaign` plays from a blank profile to Exchange Tower. `node scripts/play-metropolis.mjs` targets all four landmarks. `pnpm test:city` imports an advanced city for late-game checks.
- `pnpm test:planning` covers the camera, planning, sharing, saves and time controls. `node scripts/play-world.mjs` tests cross-district routes, pins and rail. `pnpm test:neighborhood` creates and reloads `test-results/capital-city/Riverside.json`.
- `node scripts/play-workshop.mjs http://127.0.0.1:4182/game` checks household supplies. See the [feedback service guide](server/feedback/README.md) for private inbox tests.

The [market profile](docs/simulation-profiling.md) includes the command for reproducing the eight-hour model test.

### Packaging

`pnpm desktop` builds the web game and uses Python 3 to package the standalone HTML and both desktop archives in `release/`. The packaging script downloads the pinned Electron runtime archives and checks each SHA-256 digest. Set `CAPITAL_RUNTIME` to reuse a local directory containing those archives. The web build, release packages and test captures are ignored by Git.

On Linux, build the archives first and then run `pnpm desktop:deb` as a regular user with `dpkg-deb` available. This creates a Debian package with menu integration and the pinned Chromium helper’s required permissions. The build does not install it or change the machine’s settings.

To verify a complete release set, copy the neighborhood test’s `Riverside.json` into `release/` and run `pnpm desktop:verify` with Python 3.11 or newer. It checks the standalone file, both archives, the installer contents and the example save before writing `release/SHA256SUMS`. It reads the installer without extracting it.

The repository license is in [LICENSE](LICENSE). The build includes third-party notices. Desktop distribution outside this workspace, code signing and storefront submission are separate release steps.

After extracting a desktop build, run `pnpm test:desktop /absolute/path/to/executable` from a graphical session. For Linux desktop automation use the extracted `capital-city-bin` executable. The portable `capital-city` launcher may choose the browser. The test uses an isolated profile, quits immediately after construction, then relaunches twice to verify both exit saving and a manual checkpoint.
