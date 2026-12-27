#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
UPSTREAM="$ROOT/vendor/openrp"

if [[ ! -f "$UPSTREAM/package.json" ]]; then
  echo "::error::OpenRP submodule is missing. Run: git submodule update --init vendor/openrp"
  exit 1
fi

cd "$UPSTREAM"
node --version
npm ci --no-audit --no-fund
npm run check
npm run build

OUT="$ROOT/dist-openrp"
rm -rf "$OUT"
mkdir -p "$OUT"
cp -R dist/. "$OUT/"

# Rewrite user-visible product branding in the staged output only.
# Keep upstream source, protocol names, routes, and asset paths unchanged.
NEXUS_OUT="$OUT" node --input-type=module <<'NODE'
import { readdir, readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";

const root = process.env.NEXUS_OUT;
if (!root) throw new Error("NEXUS_OUT is required");

const textExtensions = new Set([".html", ".js", ".css", ".svg", ".webmanifest", ".txt"]);
const files = [];

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (textExtensions.has(extname(entry.name))) files.push(path);
  }
}

await walk(root);
for (const path of files) {
  const before = await readFile(path, "utf8");
  const after = before
    .replaceAll("OpenRP", "NEXUS RP")
    .replaceAll("OPEN<span>RP</span>", "NEXUS RP")
    .replaceAll("OPENRP", "NEXUS RP");
  if (after !== before) await writeFile(path, after);
}

const html = await readFile(join(root, "index.html"), "utf8");
if (!html.includes("<title>NEXUS RP")) {
  throw new Error("NEXUS RP page title was not applied");
}
if (html.includes("<title>OpenRP")) {
  throw new Error("Upstream product title remains in staged HTML");
}
console.log(`Applied NEXUS RP branding to ${files.length} staged text assets.`);
NODE

test -s "$OUT/index.html"
echo "NEXUS RP web build staged at $OUT"
