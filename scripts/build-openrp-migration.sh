#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
UPSTREAM="$ROOT/vendor/openrp"

if [[ ! -f "$UPSTREAM/package.json" ]]; then
  echo "::error::OpenRP submodule is missing. Run: git submodule update --init --recursive"
  exit 1
fi

cd "$UPSTREAM"
node --version
npm ci --no-audit --no-fund
npm run check

# Build a separately staged web artifact; do not overwrite the production NEXUS dist.
npm run build
OUT="$ROOT/dist-openrp"
rm -rf "$OUT"
mkdir -p "$OUT"
cp -R dist/. "$OUT/"

# NEXUS identity is applied only to generated output, leaving upstream source untouched.
node --input-type=module <<'NODE'
import { readFile, writeFile } from "node:fs/promises";
const path = new URL("../dist-openrp/index.html", import.meta.url);
let html = await readFile(path, "utf8");
html = html
  .replaceAll("OpenRP — Your city. Your rules. Play free.", "NEXUS RP — Your city. Your story.")
  .replaceAll("OpenRP: a multiplayer city roleplay sandbox.", "NEXUS RP: a multiplayer city roleplay experience.")
  .replaceAll("OpenRP", "NEXUS RP");
await writeFile(path, html);
NODE

test -s "$OUT/index.html"
echo "NEXUS-branded OpenRP web build staged at $OUT"
