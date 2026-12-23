# Capital City

Step off the train on First Avenue with empty pockets. Pick up a shift, choose a career and decide what to leave your family. Capital City is a single-player game set in a fictional American metropolis. The economy, stock exchange and neighborhoods all run locally.

## Start playing

Open **Capital City.html** in a recent Chromium browser. For desktop play, extract the entire archive and launch **Capital City.exe** on Windows or **capital-city** on Linux. F11 toggles fullscreen. The unsigned x64 builds are release candidates.

On Debian or Ubuntu, the **capital-city-amd64.deb** installer adds a Capital City shortcut to the applications menu. The portable Linux archive also works without installation. On desktops that restrict unprivileged user namespaces, the portable launcher opens the included game in the system browser. If a browser does not open automatically, open **resources/app/index.html** directly. Use Export and Import to move between browser and desktop profiles.

- **First Avenue** starts with $0 and a newsstand job. After three shifts you can clock in and work automatically. Freight pays more and costs calm. The library opens at six shifts. At ten, open **Career**.
- **Rail Rush** gives you a different shared seed each UTC day. Try to make 20 deliveries within 96 production cycles for a $2,500 prize. The city stays open after the race.
- **Open City** starts with Entrepreneurship, all four neighborhoods, free construction and upgrades, and $100,000. The rest of the economy still runs.

### Explore a finished block

For a working example, import **Riverside.json** through **Settings → Import** after starting a game. Import replaces the current autosave, so keep a checkpoint first if you want to return. The example is paused in Open City with 63 buildings and 56 road segments. Zoom out one step to see the freight station and the industrial blocks. Choose Freight to dispatch orders or Goods to set up exports. Use Resume when you want the city to run.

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

Minimum wages affect paid shifts and payroll. Immigration expands the workforce. Clinics support health and calm. Taxes fund the city. Bank rates set the terms of new loans and bonds. Foreign exchange changes wholesale prices. The municipal treasury is separate from your wallet. After your first victory, use it for school meals, night classes or a trade mission.

### Build a neighborhood

1. Learn Entrepreneurship to reveal **City**. Drag to pan, scroll or pinch to zoom, or use the overview map. The arrow keys move between lots and Enter selects one.
2. Pick a building and choose a site, or use **Plan layout** to sketch several sites and roads. Undo individual sites, save the plan, or build everything for the displayed total. Clear plan cancels the draft.
3. Put a pharmacy next to a garden or a tool shop next to a sawmill. Soil, deposits, woodland, power, weather and roads connected to stations or depots affect production. Select a building to inspect it, move it, upgrade it or stop work.
4. Fill two orders and choose a specialty. The **Freight**, **Landmarks** and **City wire** panels separate orders, construction goals and offers from neighbors. A cycle lasts six game seconds.
5. Protect a reserve and set a minimum price in **Goods** before starting depot exports. Each unit sold moves the next quote. Cover payroll, feed residents, watch for spoilage and keep enough stock to meet deadlines.
6. Use the district name to buy and travel between neighborhoods. Complete Grand Terminal, Metropolitan Hall and Exchange Tower to qualify for Crown Heights. Empire Spire needs local production and three World’s Fair medals.

### Controls and saves

- Use the clock to pause, run at 1× to 8× or advance up to two minutes. Space pauses outside interactive controls. Number keys open visible tabs in order. Select the skyline to return to the title.
- **Crafting** opens on day one. Grow food and gather timber by hand. Learn Engineering or finish three freight orders to open the Workshop for finished products and specialized trades.
- Open **After hours** or select a need in the status bar. Meals, sleep, medicine and breaks keep you healthy. At critical levels, work pays half. Recovery at the infirmary costs 10% of the cash you carry.
- **Settings → Save** keeps a separate checkpoint. **Load** returns to it. Autosave normally updates the resume slot every 30 seconds. A new game replaces that slot and keeps the checkpoint.
- After at least a minute away from a running game, choose whether to simulate up to five minutes. Catch-up advances wages, markets, needs, freight deadlines and payroll. Rewind to one of the last three one-minute snapshots in the current session for 5% of the cash held at that point.
- Use **Export** before switching devices, moving the standalone file or clearing browser data. **Import** opens a portable save. Match the file encoding under **File options**. Local saves are specific to the browser profile or desktop app. Older prototype saves are incompatible.
- Adjust master, music and effects volumes independently in Settings. The map honors the system reduced-motion preference. The family album can save a postcard locally.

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

In a second terminal, run `pnpm test:city` for saves, trading, public works, the fair and phone layout. It imports an advanced city for late-game checks. Run `node scripts/play-lifetimes.mjs` to take the seven non-city trades through succession and `node scripts/play-metropolis.mjs` to build four landmarks. Run `pnpm test:campaign` to play from a blank profile through Exchange Tower using only the interface. Run `pnpm test:government` for defeat, recovery, three elections and succession in City Hall. Run `pnpm test:careers` for the other eight starting paths, `pnpm test:family` for an apprenticeship across generations and `pnpm test:planning` for planning, camera, sharing, checkpoint, catch-up and rewind. Run `pnpm test:neighborhood` to build a 119-site example, simulate 12 cycles and export and reload `test-results/capital-city/Riverside.json`. These scripts accept an alternative URL as their first argument and write screenshots under `test-results/capital-city/`.

The [market profile](docs/simulation-profiling.md) includes the command for reproducing the eight-hour model test.

### Packaging

`pnpm desktop` builds the web game and uses Python 3 to package the standalone HTML and both desktop archives in `release/`. The packaging script downloads the pinned Electron runtime archives and checks each SHA-256 digest. Set `CAPITAL_RUNTIME` to reuse a local directory containing those archives. The web build, release packages and test captures are ignored by Git.

On Linux, build the archives first and then run `pnpm desktop:deb` as a regular user with `dpkg-deb` available. This creates a Debian package with menu integration and the pinned Chromium helper’s required permissions. The build does not install it or change the machine’s settings.

To verify a complete release set, copy the neighborhood test’s `Riverside.json` into `release/` and run `pnpm desktop:verify` with Python 3.11 or newer. It checks the standalone file, both archives, the installer contents and the example save before writing `release/SHA256SUMS`. It reads the installer without extracting it.

The repository license is in [LICENSE](LICENSE). The build includes third-party notices. Desktop distribution outside this workspace, code signing and storefront submission are separate release steps.

After extracting a desktop build, run `pnpm test:desktop /absolute/path/to/executable` from a graphical session. For Linux desktop automation use the extracted `capital-city-bin` executable. The portable `capital-city` launcher may choose the browser. The test uses an isolated profile, quits immediately after construction, then relaunches twice to verify both exit saving and a manual checkpoint.
