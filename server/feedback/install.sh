#!/usr/bin/env bash
# Install only the game inbox and the game-specific Caddy rules.
set -euo pipefail
cd "$(dirname "$0")"
getent group capital-ingress >/dev/null || groupadd --system capital-ingress
getent group capital-partners >/dev/null || groupadd --system capital-partners
id capital-feedback >/dev/null 2>&1 || useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin --gid capital-ingress capital-feedback
install -d -m 755 /opt/capital-city/feedback
install -m 755 "$(command -v node)" /opt/capital-city/node.next
mv /opt/capital-city/node.next /opt/capital-city/node
install -m 644 serve.mjs storage.mjs http.mjs review.mjs inspect.mjs /opt/capital-city/feedback/
install -m 755 inbox /opt/capital-city/inbox
install -m 644 capital-feedback.service /etc/systemd/system/
set -a
source /etc/capital-city/address
set +a
/opt/capital-city/caddy validate --config ../../scripts/preview/Caddyfile --adapter caddyfile
install -m 644 ../../scripts/preview/Caddyfile /etc/capital-city/
install -m 644 ../../scripts/preview/capital-city.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable capital-feedback
systemctl restart capital-feedback
for i in {1..30}; do
  if curl --silent --fail --unix-socket /run/capital-feedback/public.sock -H 'X-Game-Address: 127.0.0.1' http://localhost/api/feedback >/dev/null; then
    systemctl restart capital-city
    exit 0
  fi
  sleep .25
done
echo 'The feedback socket did not become ready.' >&2
exit 1
