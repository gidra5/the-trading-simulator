# Private shared worlds

Run `server/partners/install.sh` as the administrator with the project's nvm Node active. The script builds the same economy used by the browser game, runs the private room tests and installs a separate non-login service behind Caddy. Reinstall after an economy or Node update. Install the [feedback service](../feedback/README.md) first for the base preview setup. Play over HTTPS. The desktop edition opens the online game in a separate browser.

## Data and authority

The public interface is `/api/partners`. Browser identity comes from a dedicated secure HTTP-only cookie and is stored as a digest. A private code admits new players. It cannot grant an existing seat. Hosts can replace their code, lock joining, remove participants or delete the world. The service checks origin, content type, request size, quotas and room membership. Every accepted change commits in a single SQLite transaction. The 16 most recent action receipts per seat let the client retry a lost response.

Only a host starting a world can supply an initial First Avenue save. This is a private game with a host-chosen starting position. A valid file does not prove that the host earned every asset. The service checks the versioned structure, account funding, active order ownership and development limits and removes scenario scripting. It supplies the normal server clock and settings. The upload limit is 512,000 bytes. After creation, the server accepts bounded action batches up to 16,384 bytes and resolves them against the member's own actor. Commands are drawn from a fixed registry. Display names, company names, public sites, trips, offers and deals are visible to other founders. Guests cannot read another founder's save or use their money directly.

## Storage and recovery

Private state lives in `/var/lib/capital-partners/cities.sqlite`. Use SQLite's online backup API to include the write-ahead log. Normal synchronization means abrupt power loss may roll back the latest edits. The service limits storage to 65,536 pages and admits at most 512 worlds, eight per browser and four founders per world. Each founder has room for 512 sites and 1,024 road tiles. A world can hold up to 2,500,000 serialized characters. The shared exchange allows 72 resting orders per founder. Watch disk use and database capacity before expanding the preview.

Visible clients poll for changes. City time advances in whole seconds, with a maximum three seconds per request after a gap. Businesses continue when a founder goes away while others play. Personal needs and ordinary shifts rest after 12 seconds without a check-in. The city expires after 30 inactive days. Returning to solo keeps the founder. Giving up a seat retires it, cancels standing commitments and returns its cash to circulation.

## Verification

Run `pnpm test:rooms` to exercise the service and play two four-founder cities from zero through all four landmarks. Run `pnpm build && pnpm test:partners` for two real browser profiles, then `node scripts/play-contracts.mjs` to negotiate payroll and route a factory delivery. The local checks use temporary databases. The browser test can also take a deployed HTTPS URL and removes its own test world afterward.
