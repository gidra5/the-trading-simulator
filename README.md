# Capital City

Build a business in Riverside, an American industrial district where the freight yards meet the river. Fill orders, run an export network, hire a team and trade the Capital Freight Index. The city is single-player and runs locally.

## Start playing

Open **Capital City.html** in a recent Chromium browser, or extract an entire desktop archive before launching **Capital City.exe** on Windows or **capital-city** on Linux. Press F11 to toggle fullscreen in the desktop app. The desktop builds are unsigned x64 release candidates.

1. Choose a free market garden or sawmill, then select a lot marked **+**. The first customer will wait as long as you need.
2. Deliver two batches to Union Station. Each production cycle takes six game seconds. **Work** brings in cash between deliveries.
3. Put a pharmacy next to a garden or a tool shop next to a sawmill. A neighboring supplier adds one unit of output. Select any building to see its inputs, stop production, upgrade it, or move it for free.
4. **Goods** shows bulk quotes and your shift log. Each unit moves the next quote. A depot can export surplus every cycle while protecting your stock reserve and minimum price.
5. Choose a specialty after two deliveries. **Career** can unlock trading for any specialty. Transfer cash to the exchange before placing an order. Deliveries and public works attract buyers to the freight index, while missed deadlines attract sellers.
6. After four deliveries, register a **Company**. Cover payroll before each cycle. Fund public works in partial shipments to earn permanent local benefits.
7. Finish all three floors of Exchange Tower. Keep the city running, host increasingly demanding World’s Fairs or start another city with a fresh seed. Each completed city and each fair medal add $50 to the next founding grant.

Use the heart icon for **After hours**. Food, sleep, medicine and breaks keep you healthy. At critical levels, work pays half. Recovery at the infirmary costs 10% of the cash you carry.

### Controls and saves

- Use the clock controls to pause, run at 1× to 8× or advance up to two minutes. Space pauses when focus is outside an interactive control. The number keys open visible tabs in order. Escape returns to the city or dismisses an open menu.
- Time stops while the game is closed or hidden. An explicit time skip also advances freight deadlines, the exchange and payroll.
- **Settings → Save** creates a separate checkpoint. **Load** returns to it. Autosave normally updates the resume slot every 30 seconds. Starting over replaces that slot and keeps the checkpoint.
- Use **Export** before switching devices, moving the standalone file or clearing browser data. **Import** opens a portable save. Match the file encoding under **File options**. Local saves are specific to the browser profile or desktop app.
- Adjust master, music and effects volumes independently in Settings. The map honors the system reduced-motion preference.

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

In a second terminal, run `pnpm test:city` for saves, trading, public works, the fair and phone layout. It imports an advanced city for late-game checks. Run `pnpm test:campaign` to play from a blank profile through Exchange Tower using only the interface. Both scripts accept an alternative URL as their first argument and write screenshots under `test-results/capital-city/`.

The [market profile](docs/simulation-profiling.md) includes the command for reproducing the eight-hour model test.

### Packaging

`pnpm desktop` builds the web game and uses Python 3 to package the standalone HTML and both desktop archives in `release/`. The packaging script downloads the pinned Electron runtime archives and checks each SHA-256 digest. Set `CAPITAL_RUNTIME` to reuse a local directory containing those archives. The web build, release packages and test captures are ignored by Git.

The repository license is in [LICENSE](LICENSE). The build includes third-party notices. Desktop distribution outside this workspace, code signing and storefront submission are separate release steps.

After extracting a desktop build, run `pnpm test:desktop /absolute/path/to/executable` from a graphical session. The test uses an isolated profile, quits immediately after construction, then relaunches twice to verify both exit saving and a manual checkpoint.
