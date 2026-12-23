#!/bin/sh
# A portable copy cannot install Chromium's privileged helper. On systems
# without user namespaces, open the exact same game in the system browser.
set -eu
cd "$(dirname "$0")"
if [ -u ./chrome-sandbox ] || ! command -v unshare >/dev/null || unshare -Ur true 2>/dev/null; then
  exec ./capital-city-bin "$@"
fi
file="$PWD/resources/app/index.html"
if command -v xdg-open >/dev/null; then exec xdg-open "$file"; fi
if command -v gio >/dev/null; then exec gio open "$file"; fi
printf 'Open this file in a browser to play offline: %s\n' "$file" >&2
exit 1
