#!/usr/bin/env bash
# Install only the compiled simulation and this game's restricted socket service.
set -euo pipefail
cd "$(dirname "$0")/../.."
node server/partners/build.mjs
node --test server/partners/partners.check.mjs
group=capital-partners
getent group "$group" >/dev/null || groupadd --system "$group"
id capital-partners >/dev/null 2>&1 || useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin --gid "$group" capital-partners
dest=/opt/capital-city/partners
install -d -m 755 "$dest"/{.partners-build,server/partners}
install -m 755 "$(command -v node)" "$dest/node.next"
mv "$dest/node.next" "$dest/node"
install -m 644 .partners-build/engine.mjs "$dest/.partners-build/"
install -m 644 server/partners/{serve,http,rooms}.mjs "$dest/server/partners/"
install -m 644 server/partners/capital-partners.service /etc/systemd/system/
set -a
source /etc/capital-city/address
set +a
/opt/capital-city/caddy validate --config scripts/preview/Caddyfile --adapter caddyfile
restart_frontend=false
if ! cmp -s scripts/preview/capital-city.service /etc/systemd/system/capital-city.service ||
   ! cmp -s scripts/preview/Caddyfile /etc/capital-city/Caddyfile ||
   ! systemctl is-active --quiet capital-city; then
  restart_frontend=true
  install -m 644 scripts/preview/capital-city.service /etc/systemd/system/
fi
systemctl daemon-reload
systemctl enable capital-partners
systemctl restart capital-partners
for i in {1..40}; do
 if curl --silent --fail --unix-socket /run/capital-partners/public.sock -H 'X-Game-Address: 127.0.0.1' http://localhost/api/partners >/dev/null; then
    if "$restart_frontend"; then
      install -m 644 scripts/preview/Caddyfile /etc/capital-city/
      systemctl restart capital-city
    fi
    exit 0
 fi
 sleep .25
done
echo 'The partners socket did not become ready.' >&2
exit 1
