#!/usr/bin/env bash
# Run from the repository root, after checking the production build.
set -euo pipefail
root=/srv/capital-city
source_dir=${1:-dist}
revision=$(git rev-parse --verify --short "${2:-HEAD}^{commit}")
mkdir -p "$root"
stage=$(mktemp -d "$root/build.XXXXXXXX")
chmod 755 "$stage"
mkdir "$stage/assets"
install -m 644 "$source_dir"/{index.html,mark.svg,NOTICES.md,capital-city.png,first-shift.png} "$stage/"
# Preserve content-addressed bundles for clients that loaded the previous HTML.
if [[ -d "$root/live/assets" ]]; then
  cp -al "$root/live/assets/." "$stage/assets/"
fi
for file in "$source_dir"/assets/*; do
  [[ "$file" =~ \.(js|css|woff2|png|svg)$ ]] || continue
  test -e "$stage/assets/${file##*/}" || install -m 644 "$file" "$stage/assets/"
done
printf '{"revision":"%s","published":"%s"}\n' "$revision" "$(date -u +%FT%TZ)" > "$stage/version.json"
ln -s "$stage" "$stage.next"
mv -Tf "$stage.next" "$root/live"
cat "$stage/version.json"
