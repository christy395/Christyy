#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/android-app/app/src/main/assets/game"

# Build the same branded Three.js client that Cloudflare Pages publishes.
bash "$ROOT/scripts/build-pages.sh"

# Ship the UI and engine with the APK. The large city data/model files are
# intentionally streamed from the asset origin at runtime to keep the APK
# installable on ordinary Android devices.
rm -rf "$DEST"
mkdir -p "$DEST/assets"
cp "$ROOT/dist/index.html" "$DEST/index.html"
cp -R "$ROOT/dist/assets/." "$DEST/assets/"

for file in favicon.svg nexus-icon.svg; do
  if [[ -f "$ROOT/dist/$file" ]]; then
    cp "$ROOT/dist/$file" "$DEST/$file"
  fi
done

test -s "$DEST/index.html"
test -d "$DEST/assets"
if ! grep -Eq 'src="/assets/[^"]+\.js|src="/assets/[^"]+\.mjs' "$DEST/index.html"; then
  echo "::error::The built game entry script was not found in index.html."
  exit 1
fi

echo "Bundled NEXUS RP game client:"
du -sh "$DEST"
