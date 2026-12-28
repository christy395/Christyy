#!/usr/bin/env bash
# Initial Pages deployment trigger for the nexus-rp Cloudflare project.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
WORLDHOOD_COMMIT="04d55256545ed3498ad893a203df2cdb1a0dac78"
git init "$WORK/worldhood"
git -C "$WORK/worldhood" remote add origin https://github.com/worldhood/worldhood.git
git -C "$WORK/worldhood" fetch --depth 1 origin "$WORLDHOOD_COMMIT"
git -C "$WORK/worldhood" checkout --detach FETCH_HEAD
cp "$ROOT/scripts/brand-nexus.mjs" "$WORK/brand-nexus.mjs"
cp "$ROOT/scripts/build-game-manifest.mjs" "$WORK/build-game-manifest.mjs"
cp "$ROOT/src/nexus-online.js" "$WORK/worldhood/src/nexus-online.js"
cp -R "$ROOT/public/." "$WORK/worldhood/public/"
node "$WORK/brand-nexus.mjs" "$WORK/worldhood"
node "$ROOT/scripts/patch-game-startup.mjs" "$WORK/worldhood"
node "$ROOT/scripts/tune-android-client.mjs" "$WORK/worldhood/src/main.js"
cd "$WORK/worldhood"

# The upstream lockfile can lag behind security fixes. Keep the client on
# patched, semver-compatible releases before installing the build dependencies.
node --input-type=module <<'NODE'
import { readFile, writeFile } from "node:fs/promises";
const packagePath = "package.json";
const manifest = JSON.parse(await readFile(packagePath, "utf8"));
manifest.dependencies ??= {};
manifest.devDependencies ??= {};
manifest.dependencies["fast-xml-parser"] = "^5.12.2";
manifest.devDependencies.vite = "^7.3.8";
await writeFile(packagePath, JSON.stringify(manifest, null, 2) + "\n");
NODE

npm install --package-lock-only --ignore-scripts --no-audit --no-fund
npm ci --no-fund
# Apply only fixes allowed by the declared semver ranges, then fail the build
# if any moderate-or-higher advisory remains. This avoids forced major upgrades.
npm audit fix --no-fund
npm audit --audit-level=moderate
npm run build
node "$WORK/build-game-manifest.mjs" "$WORK/worldhood/dist"
rm -rf "$ROOT/dist"
mkdir -p "$ROOT/dist"
cp -R "$WORK/worldhood/dist/." "$ROOT/dist/"
echo "NEXUS RP static game built at $ROOT/dist"
