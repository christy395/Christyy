#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/android-app/app/src/main/assets/game"

# Build the exact same branded Three.js client that Cloudflare Pages publishes.
bash "$ROOT/scripts/build-pages.sh"

# The Android app is self-contained for the shipped Helsinki city: game
# interface, Three.js engine, world data, models, materials and fonts are all
# stored in the APK. Only the account and multiplayer API needs internet.
rm -rf "$DEST"
mkdir -p "$DEST/cities"

cp "$ROOT/dist/index.html" "$DEST/index.html"
for folder in assets data models materials fonts; do
  if [[ ! -d "$ROOT/dist/$folder" ]]; then
    echo "::error::Required game asset folder is missing: dist/$folder"
    exit 1
  fi
  cp -R "$ROOT/dist/$folder" "$DEST/$folder"
done

if [[ ! -s "$ROOT/dist/cities/index.json" ]]; then
  echo "::error::The city index is missing from the built game."
  exit 1
fi
cp "$ROOT/dist/cities/index.json" "$DEST/cities/index.json"
cp "$ROOT/dist/game-assets.json" "$DEST/game-assets.json"

for file in favicon.svg nexus-icon.svg manifest.webmanifest; do
  if [[ -f "$ROOT/dist/$file" ]]; then
    cp "$ROOT/dist/$file" "$DEST/$file"
  fi
done

test -s "$DEST/index.html"
test -s "$DEST/game-assets.json"
test -s "$DEST/data/city.pack"
test -s "$DEST/data/buildings3d-index.json"
test -s "$DEST/cities/index.json"
test -d "$DEST/assets"
test -d "$DEST/models"
test -d "$DEST/materials"
test -d "$DEST/fonts"
if ! grep -Eq 'src="/assets/[^"]+\.js|src="/assets/[^"]+\.mjs' "$DEST/index.html"; then
  echo "::error::The built game entry script was not found in index.html."
  exit 1
fi

echo "Bundled standalone NEXUS RP Android game:"
du -sh "$DEST"
