const API = (process.env.NEXUS_API_URL || "https://nexus-rp-api.christygijo82.workers.dev").replace(/\/$/, "");
const WS_URL = API.replace(/^https:/, "wss:").replace(/^http:/, "ws:") + "/realtime";
const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 10);

async function api(path, method = "GET", data, token) {
  const response = await fetch(API + path, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) },
    ...(data === undefined ? {} : { body: JSON.stringify(data) })
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(path + " returned " + response.status + ": " + (body.error || "unknown error"));
  return body;
}

function connect(token) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const queue = [];
    const waiters = [];
    const deliver = (packet) => {
      const index = waiters.findIndex((w) => w.test(packet));
      if (index >= 0) {
        const waiter = waiters.splice(index, 1)[0];
        clearTimeout(waiter.timer);
        waiter.resolve(packet);
      } else queue.push(packet);
    };
    ws.waitFor = (test, timeout = 12000) => {
      const index = queue.findIndex(test);
      if (index >= 0) return Promise.resolve(queue.splice(index, 1)[0]);
      return new Promise((res, rej) => {
        const waiter = { test, resolve: res, reject: rej };
        waiter.timer = setTimeout(() => {
          const i = waiters.indexOf(waiter);
          if (i >= 0) waiters.splice(i, 1);
          rej(new Error("Timed out waiting for city WebSocket packet."));
        }, timeout);
        waiters.push(waiter);
      });
    };
    ws.addEventListener("message", (event) => {
      try { deliver(JSON.parse(String(event.data))); } catch {}
    });
    ws.addEventListener("error", () => reject(new Error("City WebSocket connection failed.")));
    ws.addEventListener("close", (event) => {
      for (const w of waiters.splice(0)) {
        clearTimeout(w.timer);
        w.reject(new Error("City WebSocket closed before expected packet: " + event.code));
      }
    });
    ws.addEventListener("open", () => ws.send(JSON.stringify({ type: "auth", token })));
    ws.waitFor((m) => m.type === "welcome").then((packet) => resolve({ ws, packet }), reject);
  });
}

async function newPlayer(label) {
  const username = "nexus" + label.toLowerCase() + suffix;
  const password = "SmokeTest-" + crypto.randomUUID();
  const registered = await api("/api/auth/register", "POST", { username, password });
  if (!registered.token) throw new Error("Registration did not return a token.");
  const initial = await api("/api/me", "GET", undefined, registered.token);
  if (initial.character !== null) throw new Error("New account unexpectedly has a character.");
  const uniqueName = [...suffix].map((digit) => "abcdefghijklmnop"[Number.parseInt(digit, 16)]).join("");
  const characterName = "Smoke " + uniqueName + label.slice(0, 1);
  const created = await api("/api/characters", "POST", { name: characterName }, registered.token);
  if (created.character?.name !== characterName) throw new Error("Character save failed.");
  const loggedIn = await api("/api/auth/login", "POST", { username, password });
  const confirmed = await api("/api/me", "GET", undefined, loggedIn.token);
  if (confirmed.character?.name !== characterName) throw new Error("Login did not restore the saved character.");
  const factions = await api("/api/factions", "GET", undefined, registered.token);
  const jobs = await api("/api/jobs", "GET", undefined, registered.token);
  if (!Array.isArray(factions.factions) || factions.factions.length < 5) throw new Error("Faction catalog is unavailable.");
  if (!Array.isArray(jobs.jobs) || jobs.jobs.length < 3) throw new Error("Civilian job catalog is unavailable.");
  if (confirmed.character.level !== 1 || factions.level !== 1) throw new Error("New characters should start at level 1.");
  if (confirmed.character.dollars !== confirmed.character.cash || confirmed.character.cash < 0 || confirmed.character.bank < 0) throw new Error("Player Dollar wallet profile is invalid.");
  const families = await api("/api/families", "GET", undefined, registered.token);
  if (!Array.isArray(families.families) || families.membership !== null) throw new Error("Family directory did not initialise correctly.");
  const organizationWork = await fetch(API + "/api/organization-work", {
    headers: { authorization: "Bearer " + registered.token }
  });
  if (organizationWork.status !== 409) throw new Error("A player without an organization must not start organization work.");
  const adminAccounts = await fetch(API + "/api/admin/accounts", {
    headers: { authorization: "Bearer " + registered.token }
  });
  if (adminAccounts.status !== 403) throw new Error("Main Admin account controls are not protected.");
  const cityHall = factions.factions.find((faction) => faction.slug === "city-hall");
  if (!cityHall || Number(cityHall.min_level) < 2) throw new Error("Organisation minimum-level data is unavailable.");
  const blockedResponse = await fetch(API + "/api/factions/city-hall/apply", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + registered.token },
    body: JSON.stringify({ note: "Smoke test application for level gating." })
  });
  const blockedBody = await blockedResponse.json().catch(() => ({}));
  if (blockedResponse.status !== 403 || !String(blockedBody.error || "").includes("Level")) {
    throw new Error("Server did not block an under-level organisation application.");
  }
  return registered.token;
}

const health = await api("/api/health");
if (health.ok !== true) throw new Error("Health check failed.");
const tokenA = await newPlayer("Alpha");
const tokenB = await newPlayer("Bravo");
const a = await connect(tokenA);
const b = await connect(tokenB);
try {
  const createFar = await fetch(API + "/api/families/create", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + tokenA },
    body: JSON.stringify({ name: "Smoke Family " + suffix, tag: "SMK", description: "Automated location-gate test." })
  });
  if (createFar.status !== 403) throw new Error("Family creation must require the live Government House registrar location.");
  const invalidStartWarning = a.ws.waitFor((m) => m.type === "chat" && m.from === "System" && m.text.includes("approved NEXUS RP starting point"));
  a.ws.send(JSON.stringify({ type: "position", state: { x: 78.5, z: 61.5, heading: 0, speed: 0, mode: "walk", running: false } }));
  await invalidStartWarning;
  const createFromSpoofedStart = await fetch(API + "/api/families/create", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + tokenA },
    body: JSON.stringify({ name: "Smoke Family " + suffix, tag: "SMK", description: "Automated initial-position anti-teleport test." })
  });
  if (createFromSpoofedStart.status !== 403) throw new Error("A fake initial position must not authorise the Government House registrar.");
  a.ws.send(JSON.stringify({ type: "position", state: { x: 195.46224, z: 1083.93836, heading: 0, speed: 0, mode: "walk", running: false } }));
  b.ws.send(JSON.stringify({ type: "position", state: { x: 197.46224, z: 1083.93836, heading: 0, speed: 0, mode: "walk", running: false } }));
  await new Promise((resolve) => setTimeout(resolve, 200));
  a.ws.send(JSON.stringify({ type: "position", state: { x: 78.5, z: 61.5, heading: 0, speed: 0, mode: "walk", running: false } }));
  await new Promise((resolve) => setTimeout(resolve, 160));
  const createAfterTeleportAttempt = await fetch(API + "/api/families/create", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + tokenA },
    body: JSON.stringify({ name: "Smoke Family " + suffix, tag: "SMK", description: "Automated movement anti-teleport test." })
  });
  if (createAfterTeleportAttempt.status !== 403) throw new Error("A distant position teleport must not move the server-authoritative player.");
  const [snapshotA, snapshotB] = await Promise.all([
    a.ws.waitFor((m) => m.type === "snapshot" && m.online >= 2),
    b.ws.waitFor((m) => m.type === "snapshot" && m.online >= 2)
  ]);
  if (!snapshotA.players.length || !snapshotB.players.length) throw new Error("Players did not see each other.");
  const text = "NEXUS-SMOKE-" + suffix;
  const chatReceived = b.ws.waitFor((m) => m.type === "chat" && m.text === text);
  a.ws.send(JSON.stringify({ type: "chat", text }));
  await chatReceived;
  console.log(JSON.stringify({
    ok: true,
    api: "healthy",
    accountsAndCharacters: "passed",
    jobsAndFactions: "passed",
    familiesAndDollarEconomy: "passed",
    adminEndpointsProtected: "passed",
    firstPositionAntiTeleport: "passed",
    governmentHouseLocationGate: "passed",
    realtimeTwoPlayerPresence: "passed",
    crossPlayerChat: "passed",
    reportedOnline: health.onlinePlayers,
    configuredCap: health.configuredPlayerLimit
  }, null, 2));
} finally {
  a.ws.close();
  b.ws.close();
}
