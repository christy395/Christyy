import { createHash } from "node:crypto";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";

const root = resolve(process.argv[2] || "dist");
const rootFiles = new Set(["index.html", "favicon.svg", "nexus-icon.svg", "manifest.webmanifest", "apple-touch-icon.png"]);
const runtimeFolders = new Set(["assets", "data", "models", "materials", "fonts"]);

async function collect(folder) {
  const result = [];
  const entries = await readdir(folder, { withFileTypes: true });
  for (const entry of entries) {
    const absolute = resolve(folder, entry.name);
    if (entry.isDirectory()) {
      result.push(...await collect(absolute));
      continue;
    }
    if (!entry.isFile()) continue;
    const path = relative(root, absolute).split(sep).join("/");
    const first = path.split("/")[0];
    if (!rootFiles.has(path) && !runtimeFolders.has(first)) continue;
    const [bytes, info] = await Promise.all([readFile(absolute), stat(absolute)]);
    result.push({ url: "/" + path, size: info.size, sha256: createHash("sha256").update(bytes).digest("hex") });
  }
  return result;
}

const assets = (await collect(root)).sort((a, b) => a.url.localeCompare(b.url));
if (!assets.some((asset) => asset.url === "/index.html")) throw new Error("Built game index.html is missing.");
if (!assets.some((asset) => asset.url.startsWith("/data/"))) throw new Error("Default city data was not found in the build.");
const totalBytes = assets.reduce((sum, asset) => sum + asset.size, 0);
const version = createHash("sha256").update(assets.map((asset) => asset.url + ":" + asset.sha256).join("\n")).digest("hex").slice(0, 16);
const manifest = { schemaVersion: 1, version, city: "Helsinki", totalBytes, fileCount: assets.length, assets };
await writeFile(resolve(root, "game-assets.json"), JSON.stringify(manifest));
console.log("NEXUS RP game package:", assets.length, "files,", (totalBytes / 1048576).toFixed(1), "MiB,", "version", version);
