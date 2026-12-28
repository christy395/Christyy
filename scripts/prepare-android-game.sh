#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/android-app/app/src/main/assets/game"

# Build the same NEXUS RP web client and signed asset manifest published by Pages.
bash "$ROOT/scripts/build-pages.sh"

# Keep the APK lightweight. The first-launch installer downloads the complete
# world package from Pages, verifies SHA-256 for every file, and stores it in
# private app storage. This avoids a multi-gigabyte APK and supports delta updates.
rm -rf "$DEST"
mkdir -p "$DEST"
cp "$ROOT/dist/game-assets.json" "$DEST/game-assets.json"

# Keep small static help/legal routes in the APK as a compatibility fallback.
# The full asset manifest also contains them for fresh installs and delta updates.
mkdir -p "$DEST/about"
cp "$ROOT/dist/about/index.html" "$DEST/about/index.html"
cp "$ROOT/dist/about/cities-map.svg" "$DEST/about/cities-map.svg"
cp "$ROOT/dist/THIRD_PARTY_LICENSES.txt" "$DEST/THIRD_PARTY_LICENSES.txt"

node --input-type=module - "$DEST/game-assets.json" <<'NODE'
import { readFile } from "node:fs/promises";
const manifest = JSON.parse(await readFile(process.argv[2], "utf8"));
const required = [
  "/index.html",
  "/data/city.pack",
  "/data/buildings3d-index.json",
  "/cities/index.json",
  "/about/index.html",
  "/THIRD_PARTY_LICENSES.txt",
];
for (const path of required) {
  if (!manifest.assets?.some((asset) => asset.url === path)) {
    throw new Error("Required NEXUS RP game file is missing from the remote package: " + path);
  }
}
if (!Number.isSafeInteger(manifest.totalBytes) || manifest.totalBytes <= 0) {
  throw new Error("The NEXUS RP world package has an invalid size.");
}
if (manifest.totalBytes > 4 * 1024 ** 3) {
  throw new Error("The NEXUS RP world package exceeds the 4 GiB installer limit.");
}
console.log("NEXUS RP first-install world package:", manifest.fileCount,
  "files,", (manifest.totalBytes / 1073741824).toFixed(2), "GiB.");
if (manifest.totalBytes < 2 * 1024 ** 3) {
  console.warn("The live world package is below the requested 2 GiB target. Add real city, character and world assets; do not pad the package with dummy files.");
}
NODE

test -s "$DEST/game-assets.json"
echo "Prepared a lightweight NEXUS RP launcher APK; world files will download on first launch."
