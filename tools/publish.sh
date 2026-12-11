#!/data/data/com.termux/files/usr/bin/bash
# Publishes vox: what Ken's game plays (Ken, 9 Dec 2026: "a build step after coding, that updated what
# the live game in browser actually uses. then said game can do the date based version check without
# fear"). Run it when a change is done and tested, and say so ("published <id>").
#
#   bash tools/publish.sh            lint, check, copy, switch
#   bash tools/publish.sh --list     the snapshots kept, newest last
#
# 1. Lints js/ (jslint); any error stops it, nothing published.
# 2. Checks every <script src> in index.html names a file there.
# 3. Copies what the page is made of (index.html, map.html, js/, style/, media/) into a new
#    snapshot, $VOX_PUBLISHED/<id> (default ~/.cache/vox/published; build output, made again by
#    running this), then writes LATEST last, so the switch is whole or not at all.
# 4. Keeps the newest KEEP snapshots (pages open on an older one go on till they reload).
# tools/serve.py serves http://localhost:8093/index.html from LATEST's snapshot (/v/<id>/); the
# page, returned to, asks /v/<id>/version and moves to a newer one (js/reloadOnReturn.js). The
# working files stay at /dev/ (Test Boxes, walk checks). Uncommitted edits, anyone's, go in too:
# publish at a point that's done.
set -euo pipefail
VOX="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${VOX_PUBLISHED:-$HOME/.cache/vox/published}"
KEEP=10
PARTS=(index.html map.html js style media)

if [ "${1:-}" = "--list" ]; then
  ls -1 "$OUT" 2>/dev/null | grep -v '^LATEST$' | grep -v '^\.' || echo "vox publish: nothing published yet in $OUT"
  [ -f "$OUT/LATEST" ] && echo "LATEST: $(cat "$OUT/LATEST")"
  exit 0
fi
[ $# -eq 0 ] || { echo "vox publish: no arguments but --list (got $*)" >&2; exit 2; }

start=$(date +%s%N)
# 1. Lint.
if ! (cd "$VOX/.." && jslint --cache --cache-location "$HOME/.cache/vox/eslintcache" vox/js); then	# cached: only files changed since are linted again
  echo "vox publish: jslint found errors in js/ (above); nothing published" >&2
  exit 1
fi
# 2. The page's scripts exist.
missing=0
while read -r src; do
  [ -f "$VOX/$src" ] || { echo "vox publish: index.html loads $src, which isn't there" >&2; missing=1; }
done < <(grep -o '<script src="[^"]*"' "$VOX/index.html" | sed 's/<script src="//; s/"$//')
[ $missing = 0 ] || { echo "vox publish: nothing published" >&2; exit 1; }
for p in "${PARTS[@]}"; do [ -e "$VOX/$p" ] || { echo "vox publish: $p, part of the page, isn't in $VOX" >&2; exit 1; }; done

# 3. Copy, then switch.
id="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$OUT"
[ -e "$OUT/$id" ] && { echo "vox publish: $OUT/$id exists already; publish again in a second" >&2; exit 1; }
tmp="$OUT/.making-$id"
rm -rf "$tmp"
mkdir "$tmp"
for p in "${PARTS[@]}"; do cp -r "$VOX/$p" "$tmp/"; done
commit="$(git -C "$VOX" rev-parse --short HEAD)"
changed="$(git -C "$VOX" status --porcelain | wc -l)"
printf '{"id":"%s","commit":"%s","uncommitted":%s,"at":"%s"}\n' "$id" "$commit" "$changed" "$(date -Iseconds)" > "$tmp/published.json"
mv "$tmp" "$OUT/$id"
echo "$id" > "$OUT/.LATEST"
mv "$OUT/.LATEST" "$OUT/LATEST"

# 4. Keep the newest KEEP.
ls -1 "$OUT" | grep -E '^[0-9]{8}-[0-9]{6}$' | sort | head -n -$KEEP | while read -r old; do rm -rf "${OUT:?}/$old"; done

ms=$(( ( $(date +%s%N) - start ) / 1000000 ))
echo "vox: published $id (commit $commit, $changed files uncommitted) in $ms ms; http://localhost:8093/index.html plays it"
