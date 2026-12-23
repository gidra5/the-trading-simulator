# Private cooperative cities

Run `server/partners/install.sh` as the administrator with the project's nvm Node active. The script builds the same economy used by the browser game, runs the private room tests, installs a separate non-login service with no network sockets and activates the exact Caddy route. Reinstall after an economy or Node update. Install the [feedback service](../feedback/README.md) first for the base preview setup.

The public interface is `/api/partners`. Browser identity comes from a dedicated secure HTTP-only cookie and is stored as a digest. The server never accepts city snapshots or player names. Fixed-size JSON messages are checked for origin and game rules. Hosts can replace their invite code, lock joining, and remove participants. The code only admits new players. It cannot grant the host seat in an existing game. A shared browser profile shares seats. Clearing site cookies loses access. Never share an invite with anyone you would not trust to change the city.

Private state lives in `/var/lib/capital-partners/cities.sqlite`. Back up using SQLite's online backup API so the write-ahead log is included. Each cooperative game holds four players. Cities expire after 30 inactive days. The service caps rooms at 512, membership at eight cities per browser, development at 160 structures plus 240 road tiles per city and one save at 420,000 characters. Client polling drives server time. A gap counts for at most three seconds, including after a restart.

The service enforces per-address and global quotas, refuses stale edits, and commits each approved transaction before replying. SQLite uses WAL with normal synchronization. An abrupt power loss can roll back the latest edits. Use the production preview over HTTPS to play. The solo desktop edition launches the online page in a separate browser.

## Play through both campaign seeds

From the repository root with the project's nvm Node active, run `node server/partners/build.mjs && node --test server/partners/*.check.mjs`. These checks use a local service and temporary databases. The campaign tests start with the regular grant, take turns across all four seats, redeem each public works contract, and win three fairs before completing the four landmarks. No live room is required.
