#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
UPSTREAM="$ROOT/vendor/openrp"
EXPECTED_OPENRP_COMMIT="c2029f087d2cfb69eb9950ce3c8e14a22f499e55"
KEEP_WORKDIR="${NEXUS_KEEP_OPENRP_BUILD:-0}"
if [[ "$KEEP_WORKDIR" == "1" ]]; then
  WORK="$ROOT/.openrp-staging-build"
  rm -rf "$WORK"
  mkdir -p "$WORK"
else
  WORK="$(mktemp -d)"
  trap 'rm -rf "$WORK"' EXIT
fi
if [[ ! -f "$UPSTREAM/package.json" ]]; then
  echo "::error::OpenRP submodule is missing. Run: git submodule update --init vendor/openrp"
  exit 1
fi
ACTUAL_COMMIT="$(git -C "$UPSTREAM" rev-parse HEAD)"
if [[ "$ACTUAL_COMMIT" != "$EXPECTED_OPENRP_COMMIT" ]]; then
  echo "::error::Unexpected OpenRP source revision: $ACTUAL_COMMIT"
  exit 1
fi
mkdir -p "$WORK/openrp"
git -C "$UPSTREAM" archive --format=tar HEAD | tar -x -C "$WORK/openrp"
node "$ROOT/scripts/prepare-openrp-mobile.mjs" "$WORK/openrp"
cd "$WORK/openrp"
node --version
npm ci --no-audit --no-fund
npm run check
npm run build
OUT="$ROOT/dist-openrp"
rm -rf "$OUT"
mkdir -p "$OUT"
cp -R dist/. "$OUT/"
cp LICENSE "$OUT/OPENRP-LICENSE.txt"
NEXUS_OUT="$OUT" node --input-type=module <<'NODE'
import { readdir, readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
const root = process.env.NEXUS_OUT;
if (!root) throw new Error("NEXUS_OUT is required");
const extensions = new Set([".html", ".js", ".css", ".svg", ".webmanifest", ".txt"]);
const files = [];
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (extensions.has(extname(entry.name))) files.push(path);
  }
}
await walk(root);
for (const path of files) {
  const before = await readFile(path, "utf8");
  const after = before.replaceAll("OpenRP", "NEXUS RP")
    .replaceAll("OPEN<span>RP</span>", "NEXUS RP")
    .replaceAll("OPENRP", "NEXUS RP");
  if (after !== before) await writeFile(path, after);
}
const html = await readFile(join(root, "index.html"), "utf8");
if (!/<title>NEXUS RP/.test(html)) throw new Error("NEXUS RP page title was not applied");
if (html.includes("<title>OpenRP")) throw new Error("Upstream product title remains");
console.log("Branded " + files.length + " generated text files for NEXUS RP.");
NODE
test -s "$OUT/index.html"
if [[ "$KEEP_WORKDIR" == "1" ]]; then
  rm -rf "$WORK/openrp/dist"
  mkdir -p "$WORK/openrp/dist"
  cp -R "$OUT"/. "$WORK/openrp/dist/"
  echo "Prepared deployable NEXUS RP Worker source at $WORK/openrp"
fi
echo "NEXUS RP OpenRP web client built at $OUT"
