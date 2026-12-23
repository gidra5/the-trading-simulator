# Public game preview

The public site serves only the staged static build. The development server stays on loopback. Install Caddy at `/opt/capital-city/caddy`, install the Caddyfile under `/etc/capital-city/` and put the public DNS hostname and IPv4 address in `/etc/capital-city/address` as GAME_HOST and GAME_IP assignments. Install the service unit in `/etc/systemd/system/`. After the first publish run `systemctl daemon-reload && systemctl enable --now capital-city`.

For each tested milestone run `pnpm build && scripts/preview/publish.sh` from the repository root with the project's nvm Node. The script switches the live directory atomically. Open /version.json to check the revision, then reload /game. The server keeps earlier bundles so that pages loading during the switch can finish. Point /srv/capital-city/live back at a previous build directory to roll back.
