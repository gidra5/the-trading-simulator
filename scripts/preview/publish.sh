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
install -m 644 "$source_dir"/{index.html,mark.svg,NOTICES.md,capital-city.webp,first-shift.webp} "$stage/"
# Record only this release's files before linking the previous set for open tabs.
for file in "$source_dir"/assets/*; do
  [[ "$file" =~ \.(js|css|woff2|png|webp|svg)$ ]] || continue
  install -m 644 "$file" "$stage/assets/"
  printf '%s\n' "${file##*/}"
done > "$stage/assets.list"
if [[ -f "$root/live/assets.list" ]]; then
  while read -r name; do
    test -e "$stage/assets/$name" || ln "$root/live/assets/$name" "$stage/assets/"
  done < "$root/live/assets.list"
elif [[ -d "$root/live/assets" ]]; then
  # The first switch from the old publisher has no manifest.
  cp -al --update=none "$root/live/assets/." "$stage/assets/"
  for file in "$root/live"/*.png; do
    if [[ -f "$file" ]]; then ln "$file" "$stage/"; fi
  done
fi
printf '{"revision":"%s","published":"%s"}\n' "$revision" "$(date -u +%FT%TZ)" > "$stage/version.json"
ln -s "$stage" "$stage.next"
mv -Tf "$stage.next" "$root/live"
cat "$stage/version.json"
# Keep three rollback targets in addition to the live build.
find "$root" -mindepth 1 -maxdepth 1 -type d -name 'build.*' ! -samefile "$root/live/" -printf '%T@ %p\n' |
  sort -nr | tail -n +4 | cut -d' ' -f2- |
  while read -r old; do rm -rf -- "$old"; done
