import { createHash } from "node:crypto";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";

const root = resolve(process.argv[2] || "dist");
const rootFiles = new Set(["index.html", "favicon.svg", "nexus-icon.svg", "manifest.webmanifest", "apple-touch-icon.png", "THIRD_PARTY_LICENSES.txt"]);
const runtimeFolders = new Set(["assets", "data", "models", "materials", "fonts", "about"]);
const versionedRoots = new Set(["cities", "data", "models", "materials"]);
const contentGroups = new Map();

function groupKey(path) {
  const parts = path.split("/");
  if (parts[0] === "cities" && parts.length > 3) return parts.slice(0, 3).join("/") + "/";
  if (parts[0] === "data" && parts.length > 2) return parts.slice(0, 2).join("/") + "/";
  return path;
}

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
    if (!rootFiles.has(path) && !runtimeFolders.has(first) && path !== "cities/index.json") continue;
    const [bytes, info] = await Promise.all([readFile(absolute), stat(absolute)]);
    const asset = { url: "/" + path, size: info.size, sha256: createHash("sha256").update(bytes).digest("hex") };
    if (versionedRoots.has(first)) {
      const key = groupKey(path);
      let group = contentGroups.get(key);
      if (!group) contentGroups.set(key, group = createHash("sha1"));
      group.update(path);
      group.update(bytes);
    }
    result.push(asset);
  }
  return result;
}

const assets = (await collect(root)).sort((a, b) => a.url.localeCompare(b.url));
if (!assets.some((asset) => asset.url === "/index.html")) throw new Error("Built game index.html is missing.");
if (!assets.some((asset) => asset.url.startsWith("/data/"))) throw new Error("Default city data was not found in the build.");
if (!assets.some((asset) => asset.url === "/cities/index.json")) throw new Error("The city index was not found in the build.");
if (!assets.some((asset) => asset.url === "/about/index.html")) throw new Error("The NEXUS RP about page was not found in the build.");
const totalBytes = assets.reduce((sum, asset) => sum + asset.size, 0);
for (const asset of assets) {
  const path = asset.url.slice(1);
  const first = path.split("/")[0];
  if (versionedRoots.has(first)) {
    const group = contentGroups.get(groupKey(path));
    if (!group) throw new Error("Missing Worldhood asset version for " + path);
    asset.cacheUrl = asset.url + "?v=" + group.copy().digest("hex").slice(0, 10);
  } else {
    asset.cacheUrl = asset.url;
  }
}
const version = createHash("sha256").update(assets.map((asset) => asset.url + ":" + asset.sha256).join("\n")).digest("hex").slice(0, 16);
const manifest = { schemaVersion: 1, version, city: "Helsinki", totalBytes, fileCount: assets.length, assets };
await writeFile(resolve(root, "game-assets.json"), JSON.stringify(manifest));
console.log("NEXUS RP game package:", assets.length, "files,", (totalBytes / 1048576).toFixed(1), "MiB,", "version", version);
