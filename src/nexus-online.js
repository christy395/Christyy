import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { createVehicle, animateVehicle } from "./vehicles.js";
import { groundAt } from "./terrain.js";

const TOKEN_KEY = "nexus-rp-access-token";
const API_BASE = "/api";
const css = `
.nexus-auth-layer{position:fixed;inset:0;z-index:10020;display:grid;place-items:center;padding:18px;background:rgba(5,10,19,.84);backdrop-filter:blur(14px);font-family:Inter,system-ui,sans-serif;color:#f4f8ff}
.nexus-auth-card{width:min(440px,100%);padding:26px;border:1px solid rgba(88,220,233,.34);border-radius:22px;background:linear-gradient(145deg,#101c2d,#08111e);box-shadow:0 24px 90px #0009}
.nexus-auth-card h1{margin:0;color:#fff;font-size:30px;letter-spacing:.04em}.nexus-auth-card p{color:#9fb4c9;line-height:1.5}.nexus-auth-card label{display:block;margin:13px 0 6px;color:#b9d0df;font-size:12px}
.nexus-auth-card input,.nexus-auth-card button,.nexus-hud input,.nexus-hud select,.nexus-hud button{font:inherit}
.nexus-auth-card input{box-sizing:border-box;width:100%;padding:13px;border:1px solid #29445b;border-radius:11px;background:#07111e;color:#fff;outline:none}
.nexus-auth-actions{display:flex;gap:10px;margin-top:18px}.nexus-auth-card button,.nexus-hud button{border:0;border-radius:10px;padding:11px 14px;background:#15b7c5;color:#04121a;font-weight:800;cursor:pointer}.nexus-auth-card button.secondary,.nexus-hud button.secondary{background:#1c3043;color:#e7f4ff}
.nexus-auth-error{min-height:20px;color:#ffadad;font-size:13px}.nexus-auth-note{font-size:11px;color:#71889e}
.nexus-hud{position:fixed;z-index:10010;top:12px;right:12px;width:min(340px,calc(100vw - 24px));padding:12px;border:1px solid #4d8293;border-radius:15px;background:rgba(6,17,29,.9);backdrop-filter:blur(10px);color:#effaff;font:13px Inter,system-ui,sans-serif;box-shadow:0 10px 32px #0005}
.nexus-hud-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.nexus-hud-brand{font-weight:900;letter-spacing:.08em}.nexus-hud-status{color:#63e4d2;font-size:11px}.nexus-hud-meta{color:#c2d2e0;margin:6px 0}.nexus-hud-actions{display:flex;gap:7px;flex-wrap:wrap}.nexus-hud button{padding:8px 10px;font-size:12px}
.nexus-hud-panel{display:none;margin-top:10px;padding-top:10px;border-top:1px solid #294356}.nexus-hud-panel.open{display:block}.nexus-hud select{width:100%;padding:9px;border-radius:9px;background:#07111e;color:#fff;border:1px solid #29445b}
.nexus-hud small{display:block;color:#91a8bd;line-height:1.5;margin-top:6px}.nexus-chat-log{height:112px;overflow:auto;background:#07111e;border-radius:8px;padding:8px;margin:8px 0;color:#d9e8f5;white-space:pre-wrap}
.nexus-chat-form{display:flex;gap:6px}.nexus-chat-form input{min-width:0;flex:1;border:1px solid #29445b;border-radius:8px;background:#07111e;color:white;padding:8px}
.nexus-faction-panel{max-height:48vh;overflow:auto;padding-right:3px}
.nexus-faction-kicker{margin:2px 0 9px;color:#8fa6b1;font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}
.nexus-faction-current{padding:10px 11px;margin:0 0 10px;border-left:3px solid #c4a56c;background:#17232b;color:#f4efe4}
.nexus-faction-current strong{display:block;font-size:13px;letter-spacing:.02em}.nexus-faction-current small{display:block;margin-top:3px;color:#aebdc2}
.nexus-faction-note{box-sizing:border-box;width:100%;min-height:54px;resize:vertical;padding:9px;border:1px solid #344b57;border-radius:7px;background:#09141c;color:#edf4f4;font:12px/1.45 Inter,system-ui,sans-serif}
.nexus-faction-list{display:grid;gap:7px;margin-top:9px}
.nexus-faction-card{padding:10px 11px;border:1px solid #30434d;border-radius:8px;background:#0c1820}
.nexus-faction-card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.nexus-faction-card h3{margin:2px 0 5px;color:#f0f4f1;font-size:14px;font-weight:750;letter-spacing:-.01em}
.nexus-faction-card p{margin:4px 0;color:#a9bbc0;font-size:11px;line-height:1.45}
.nexus-faction-type{color:#b9a47c;font-size:9px;font-weight:800;letter-spacing:.13em;text-transform:uppercase}
.nexus-faction-status{flex-shrink:0;padding:4px 6px;border:1px solid #425761;border-radius:4px;color:#c4d3d4;font-size:9px;letter-spacing:.04em;text-transform:uppercase}
.nexus-faction-card button{margin-top:7px;padding:7px 10px;background:#c2a16c;color:#1c1b17;font-size:11px}
.nexus-faction-card button:disabled{background:#293a41;color:#9babad;cursor:default}
.nexus-faction-feedback{min-height:17px;margin-top:6px;color:#d8bd87;font-size:11px}
.nexus-faction-admin{margin-top:12px;padding-top:10px;border-top:1px solid #394b52}
.nexus-faction-review{padding:9px 0;border-bottom:1px solid #263943}
.nexus-faction-review strong{display:block;color:#eaf0ed;font-size:12px}.nexus-faction-review p{margin:4px 0;color:#aab9bd;font-size:11px;line-height:1.4}
.nexus-faction-review-actions{display:flex;gap:6px}.nexus-faction-review-actions button{padding:6px 9px;font-size:10px}.nexus-faction-review-actions button.reject{background:#34434a;color:#e3e9e7}
@media(max-width:600px){.nexus-hud{top:auto;bottom:10px;right:8px;width:min(300px,calc(100vw - 16px));padding:10px}.nexus-auth-card{padding:21px}}
`;
let stylesReady = false;
function addStyles() {
  if (stylesReady) return;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
  stylesReady = true;
}
function escapeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);
}
async function parseGzipModel(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load player model: " + response.status);
  let bytes = await response.arrayBuffer();
  const signature = new Uint8Array(bytes, 0, 2);
  if (signature[0] === 31 && signature[1] === 139) {
    if (typeof DecompressionStream === "undefined") throw new Error("This browser cannot decode the player animation asset.");
    bytes = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  return new GLTFLoader().parseAsync(bytes, url.slice(0, url.lastIndexOf("/") + 1));
}

export function createNexusOnline({ scene, getActor, getMode }) {
  addStyles();
  const remotes = new Map();
  let token = localStorage.getItem(TOKEN_KEY) || "";
  let socket = null;
  let reconnectTimer = null;
  let reconnectAttempt = 0;
  let lastSend = 0;
  let disposed = false;
  let avatarAssetPromise = null;
  let profile = null;
  let jobState = null;

  const auth = document.createElement("div");
  auth.className = "nexus-auth-layer";
  auth.innerHTML = `
    <section class="nexus-auth-card">
      <h1>NEXUS RP</h1>
      <p>Sign in to enter the shared city. Your character, wallet and job progress are stored on the game server.</p>
      <div id="nexus-auth-form">
        <label for="nexus-user">Username</label><input id="nexus-user" autocomplete="username" maxlength="20" placeholder="Choose a username">
        <label for="nexus-pass">Password</label><input id="nexus-pass" type="password" autocomplete="current-password" maxlength="72" placeholder="At least 10 characters">
        <div class="nexus-auth-actions"><button id="nexus-login" type="button">Sign in</button><button id="nexus-register" class="secondary" type="button">Create account</button></div>
      </div>
      <div id="nexus-character-form" hidden>
        <label for="nexus-character-name">Character name</label><input id="nexus-character-name" maxlength="24" placeholder="Alex Morgan">
        <div class="nexus-auth-actions"><button id="nexus-create-character" type="button">Create character</button></div>
      </div>
      <div class="nexus-auth-error" id="nexus-auth-error" role="status"></div>
      <div class="nexus-auth-note">Use a unique password. Never share your password with other players.</div>
    </section>`;
  document.body.append(auth);

  const hud = document.createElement("section");
  hud.className = "nexus-hud";
  hud.hidden = true;
  hud.innerHTML = `
    <div class="nexus-hud-head"><span class="nexus-hud-brand">NEXUS RP</span><span id="nexus-online-status" class="nexus-hud-status">Connecting…</span></div>
    <div id="nexus-hud-meta" class="nexus-hud-meta"></div>
    <div class="nexus-hud-actions"><button type="button" data-panel="jobs">Civilian jobs</button><button type="button" class="secondary" data-panel="factions">Organizations</button><button type="button" class="secondary" data-panel="chat">Chat</button><button type="button" class="secondary" id="nexus-signout">Sign out</button></div>
    <div class="nexus-hud-panel" id="nexus-jobs-panel">
      <select id="nexus-job-select"></select><small id="nexus-job-description">Choose a civilian job.</small>
      <div class="nexus-hud-actions" style="margin-top:8px"><button type="button" id="nexus-job-start">Start shift</button><button type="button" class="secondary" id="nexus-job-complete">Complete shift</button><button type="button" class="secondary" id="nexus-job-cancel">Cancel</button></div>
      <small id="nexus-job-status"></small>
      <small>Starter milestone: shifts are time-gated. Route objectives and job vehicles are still being developed.</small>
    </div>
    <div class="nexus-hud-panel nexus-faction-panel" id="nexus-factions-panel">
      <div class="nexus-faction-kicker">Nexus City · Organization Register</div>
      <div id="nexus-faction-current" class="nexus-faction-current"><strong>No organization joined</strong><small>Apply to a department or group. Membership is reviewed by staff.</small></div>
      <label for="nexus-faction-note" class="nexus-faction-kicker">Application introduction</label>
      <textarea id="nexus-faction-note" class="nexus-faction-note" maxlength="280" placeholder="Introduce your character and why they fit this organization…"></textarea>
      <div id="nexus-faction-feedback" class="nexus-faction-feedback" role="status"></div>
      <div id="nexus-faction-list" class="nexus-faction-list"></div>
      <section id="nexus-faction-admin" class="nexus-faction-admin" hidden>
        <div class="nexus-faction-kicker">Staff Desk · Pending Applications</div>
        <div id="nexus-faction-admin-list"></div>
      </section>
    </div>
    <div class="nexus-hud-panel" id="nexus-chat-panel">
      <div id="nexus-chat-log" class="nexus-chat-log" aria-live="polite"></div>
      <form id="nexus-chat-form" class="nexus-chat-form"><input id="nexus-chat-input" maxlength="160" placeholder="Message the city…" autocomplete="off"><button type="submit">Send</button></form>
    </div>`;
  document.body.append(hud);

  const el = (id) => document.getElementById(id);
  const showError = (message) => { el("nexus-auth-error").textContent = message || ""; };
  const setStatus = (message) => { el("nexus-online-status").textContent = message; };
  const setMeta = () => {
    if (!profile?.character) return;
    const c = profile.character;
    el("nexus-hud-meta").textContent = c.name + " · Level " + c.level + " · Cash $" + c.cash.toLocaleString() + " · Bank $" + c.bank.toLocaleString();
  };
  async function api(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (token) headers.Authorization = "Bearer " + token;
    const response = await fetch(API_BASE + path, { ...options, headers });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "Request failed.");
    return body;
  }
  function chatLine(name, message) {
    const log = el("nexus-chat-log");
    const row = document.createElement("div");
    row.textContent = name + ": " + message;
    log.append(row);
    while (log.children.length > 20) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  function returnToAuth(message) {
    token = "";
    localStorage.removeItem(TOKEN_KEY);
    if (socket) socket.close();
    hud.hidden = true;
    auth.hidden = false;
    auth.querySelector("#nexus-auth-form").hidden = false;
    auth.querySelector("#nexus-character-form").hidden = true;
    showError(message);
    document.body.append(auth);
  }
  function connect() {
    if (disposed || !token) return;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (socket && socket.readyState !== WebSocket.CLOSED) socket.close();
    const scheme = location.protocol === "https:" ? "wss:" : "ws:";
    const nextSocket = new WebSocket(scheme + "//" + location.host + "/realtime");
    socket = nextSocket;
    setStatus("Connecting…");
    nextSocket.addEventListener("open", () => {
      reconnectAttempt = 0;
      nextSocket.send(JSON.stringify({ type: "auth", token }));
    });
    nextSocket.addEventListener("message", (event) => {
      let packet;
      try { packet = JSON.parse(event.data); } catch { return; }
      if (packet.type === "welcome") {
        setStatus("Connected");
        return;
      }
      if (packet.type === "snapshot") {
        setStatus("Online · " + packet.online);
        reconcileRemotes(packet.players || []);
        return;
      }
      if (packet.type === "error") {
        setStatus("Unable to join");
        chatLine("System", packet.message || "The city could not accept this connection.");
        return;
      }
      if (packet.type === "chat") chatLine(packet.from, packet.text);
    });
    nextSocket.addEventListener("close", (event) => {
      if (socket !== nextSocket || disposed || !token) return;
      if (event.code === 4401) {
        returnToAuth("Your session expired. Please sign in again.");
        return;
      }
      if (event.code === 4001) {
        returnToAuth("This account was signed in on another device.");
        return;
      }
      setStatus("Reconnecting…");
      const delay = Math.min(15000, 1000 * (2 ** Math.min(reconnectAttempt, 4)));
      reconnectAttempt += 1;
      reconnectTimer = setTimeout(connect, delay);
    });
    nextSocket.addEventListener("error", () => setStatus("Connection error"));
  }
  async function getAvatarAssets() {
    if (!avatarAssetPromise) {
      avatarAssetPromise = Promise.all([
        parseGzipModel("/models/people/M_Casual_2.glb.gz"),
        parseGzipModel("/models/people/anims.glb.gz")
      ]).then(([body, animations]) => ({ body, clips: animations.animations || [] }));
    }
    return avatarAssetPromise;
  }
  async function createRemote(id) {
    const assets = await getAvatarAssets();
    if (disposed || remotes.has(id)) return remotes.get(id);
    const root = cloneSkinned(assets.body.scene);
    root.scale.setScalar(0.92);
    root.traverse((node) => { if (node.isMesh) { node.castShadow = true; node.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of assets.clips) if (["Walk", "Run", "Idle"].includes(clip.name)) actions[clip.name] = mixer.clipAction(clip);
    if (actions.Idle) actions.Idle.play();
    scene.add(root);
    const car = createVehicle(0, false, "sedan");
    car.visible = false;
    scene.add(car);
    const remote = { id, root, mixer, actions, current: "Idle", car, target: null, name: "" };
    remotes.set(id, remote);
    return remote;
  }
  async function reconcileRemotes(players) {
    const ownId = profile?.character?.id;
    const seen = new Set();
    for (const player of players) {
      if (!player?.id || player.id === ownId) continue;
      seen.add(player.id);
      let remote = remotes.get(player.id);
      if (!remote) {
        try { remote = await createRemote(player.id); } catch (error) { console.warn("NEXUS remote avatar:", error.message); continue; }
      }
      if (remote) { remote.target = player; remote.name = player.name || "Resident"; }
    }
    for (const [id, remote] of remotes) {
      if (!seen.has(id)) {
        scene.remove(remote.root);
        scene.remove(remote.car);
        remotes.delete(id);
      }
    }
  }
  async function loadJobs() {
    const data = await api("/jobs");
    jobState = data;
    const select = el("nexus-job-select");
    select.innerHTML = "";
    for (const job of data.jobs) {
      const option = document.createElement("option");
      option.value = job.key;
      option.textContent = job.label + " · $" + job.reward;
      select.append(option);
    }
    const selected = data.jobs.find((job) => job.key === select.value) || data.jobs[0];
    el("nexus-job-description").textContent = selected ? selected.description : "";
    el("nexus-job-status").textContent = data.activeJob
      ? data.activeJob.label + " active · " + data.activeJob.elapsedSeconds + "/" + data.activeJob.minSeconds + " seconds"
      : "No active shift.";
  }
  async function loadFactions() {
    const data = await api("/factions");
    const current = el("nexus-faction-current");
    const list = el("nexus-faction-list");
    const membership = data.membership;
    current.innerHTML = membership
      ? "<strong>" + escapeText(membership.name) + "</strong><small>" + escapeText(membership.rank_name) + " · Member since " + escapeText(new Date(membership.joined_at).toLocaleDateString()) + "</small>"
      : "<strong>No organization joined</strong><small>Apply to a department or group. Membership is reviewed by staff.</small>";
    list.innerHTML = data.factions.map((faction) => {
      const isMember = membership && membership.slug === faction.slug;
      const pending = faction.application_status === "pending";
      const rejected = faction.application_status === "rejected";
      const status = isMember ? "Active member" : pending ? "Under review" : rejected ? "Not selected" : "Open";
      const disabled = Boolean(membership) || pending || !faction.recruiting;
      const action = isMember ? "Joined" : pending ? "Application sent" : !faction.recruiting ? "Closed" : rejected ? "Apply again" : "Apply";
      return '<article class="nexus-faction-card">' +
        '<div class="nexus-faction-card-top"><div><div class="nexus-faction-type">' + escapeText(faction.category.replace(/-/g, " ")) + '</div><h3>' + escapeText(faction.name) + '</h3></div>' +
        '<span class="nexus-faction-status">' + escapeText(status) + '</span></div>' +
        '<p>' + escapeText(faction.description) + '</p><p><strong>Entry:</strong> ' + escapeText(faction.requirements) + '</p>' +
        '<button type="button" data-faction-apply="' + escapeText(faction.slug) + '"' + (disabled ? " disabled" : "") + '>' + action + '</button></article>';
    }).join("");
    el("nexus-faction-admin").hidden = !profile?.user?.isAdmin;
    if (profile?.user?.isAdmin) await loadAdminApplications();
  }

  async function loadAdminApplications() {
    const container = el("nexus-faction-admin-list");
    if (!profile?.user?.isAdmin) return;
    const data = await api("/admin/faction-applications");
    container.innerHTML = data.applications.length ? data.applications.map((application) =>
      '<article class="nexus-faction-review"><strong>' + escapeText(application.character_name) + ' · ' + escapeText(application.faction_name) + '</strong>' +
      '<p>Account: ' + escapeText(application.username) + '<br>Note: ' + escapeText(application.note) + '</p>' +
      '<div class="nexus-faction-review-actions"><button type="button" data-faction-review="' + escapeText(application.id) + '" data-decision="approve">Approve</button>' +
      '<button type="button" class="reject" data-faction-review="' + escapeText(application.id) + '" data-decision="reject">Decline</button></div></article>'
    ).join("") : "<small>No applications waiting for review.</small>";
  }

  async function finishSignIn() {
    profile = await api("/me");
    if (!profile.character) {
      el("nexus-auth-form").hidden = true;
      el("nexus-character-form").hidden = false;
      showError("Create your character to enter the city.");
      return;
    }
    auth.remove();
    hud.hidden = false;
    setMeta();
    connect();
    loadJobs().catch((error) => chatLine("System", error.message));
  }
  async function signIn(action) {
    const username = el("nexus-user").value.trim();
    const password = el("nexus-pass").value;
    showError("");
    try {
      const result = await api("/auth/" + action, { method: "POST", body: JSON.stringify({ username, password }) });
      token = result.token;
      localStorage.setItem(TOKEN_KEY, token);
      await finishSignIn();
    } catch (error) { showError(error.message); }
  }

  el("nexus-login").addEventListener("click", () => signIn("login"));
  el("nexus-register").addEventListener("click", () => signIn("register"));
  el("nexus-pass").addEventListener("keydown", (event) => { if (event.key === "Enter") signIn("login"); });
  el("nexus-create-character").addEventListener("click", async () => {
    showError("");
    try {
      profile = await api("/characters", { method: "POST", body: JSON.stringify({ name: el("nexus-character-name").value }) });
      auth.remove();
      hud.hidden = false;
      setMeta();
      connect();
      await loadJobs();
    } catch (error) { showError(error.message); }
  });
  el("nexus-job-select").addEventListener("change", () => {
    const job = jobState?.jobs.find((item) => item.key === el("nexus-job-select").value);
    el("nexus-job-description").textContent = job ? job.description : "";
  });
  el("nexus-job-start").addEventListener("click", async () => {
    try { await api("/jobs/start", { method: "POST", body: JSON.stringify({ jobKey: el("nexus-job-select").value }) }); await loadJobs(); }
    catch (error) { el("nexus-job-status").textContent = error.message; }
  });
  el("nexus-job-complete").addEventListener("click", async () => {
    try {
      const result = await api("/jobs/complete", { method: "POST", body: "{}" });
      profile = result.profile;
      setMeta();
      el("nexus-job-status").textContent = "Shift paid: $" + result.payout + " · +" + result.xp + " XP";
      await loadJobs();
    } catch (error) { el("nexus-job-status").textContent = error.message; }
  });
  el("nexus-job-cancel").addEventListener("click", async () => {
    try { await api("/jobs/cancel", { method: "POST", body: "{}" }); await loadJobs(); }
    catch (error) { el("nexus-job-status").textContent = error.message; }
  });
  el("nexus-faction-list").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-faction-apply]");
    if (!button || button.disabled) return;
    button.disabled = true;
    el("nexus-faction-feedback").textContent = "Sending application…";
    try {
      await api("/factions/" + encodeURIComponent(button.dataset.factionApply) + "/apply", { method: "POST", body: JSON.stringify({ note: el("nexus-faction-note").value.trim() }) });
      el("nexus-faction-note").value = "";
      el("nexus-faction-feedback").textContent = "Application sent. Staff will review it.";
      await loadFactions();
    } catch (error) { el("nexus-faction-feedback").textContent = error.message; button.disabled = false; }
  });
  el("nexus-faction-admin-list").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-faction-review]");
    if (!button) return;
    button.disabled = true;
    try {
      await api("/admin/faction-applications/" + encodeURIComponent(button.dataset.factionReview) + "/review", { method: "POST", body: JSON.stringify({ decision: button.dataset.decision }) });
      await loadFactions();
    } catch (error) { el("nexus-faction-admin-list").prepend(document.createTextNode(error.message)); button.disabled = false; }
  });
  hud.querySelectorAll("[data-panel]").forEach((button) => button.addEventListener("click", () => {
    const panel = el("nexus-" + button.dataset.panel + "-panel");
    panel.classList.toggle("open");
    if (button.dataset.panel === "factions" && panel.classList.contains("open")) loadFactions().catch((error) => { el("nexus-faction-feedback").textContent = error.message; });
  }));
  el("nexus-chat-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = el("nexus-chat-input");
    const message = input.value.trim();
    if (!message || socket?.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: "chat", text: message }));
    input.value = "";
  });
  el("nexus-signout").addEventListener("click", () => {
    token = "";
    localStorage.removeItem(TOKEN_KEY);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (socket) socket.close();
    for (const remote of remotes.values()) { scene.remove(remote.root); scene.remove(remote.car); }
    remotes.clear();
    hud.hidden = true;
    auth.hidden = false;
    auth.querySelector("#nexus-auth-form").hidden = false;
    auth.querySelector("#nexus-character-form").hidden = true;
    showError("Signed out.");
    document.body.append(auth);
  });

  if (token) {
    finishSignIn().catch((error) => {
      token = "";
      localStorage.removeItem(TOKEN_KEY);
      showError("Sign in to the online server. " + error.message);
    });
  }

  function update(dt, state) {
    if (disposed) return;
    const delta = Math.max(0, Math.min(0.08, Number(dt) || 0));
    for (const remote of remotes.values()) {
      const target = remote.target;
      if (!target) continue;
      const isCar = target.mode === "car";
      const alpha = 1 - Math.exp(-delta * 12);
      if (remote.lastX === undefined) { remote.lastX = target.x; remote.lastZ = target.z; remote.lastHeading = target.heading; }
      remote.lastX += (target.x - remote.lastX) * alpha;
      remote.lastZ += (target.z - remote.lastZ) * alpha;
      remote.lastHeading += ((((target.heading - remote.lastHeading) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * alpha;
      if (isCar) {
        remote.car.visible = true;
        remote.root.visible = false;
        remote.car.position.set(remote.lastX, 0.12 + groundAt(remote.lastX, remote.lastZ), remote.lastZ);
        remote.car.rotation.set(0, remote.lastHeading, 0);
        animateVehicle(remote.car, target.speed || 0, 0, delta, false);
      } else {
        remote.car.visible = false;
        remote.root.visible = true;
        remote.root.position.set(remote.lastX, 0.13 + groundAt(remote.lastX, remote.lastZ), remote.lastZ);
        remote.root.rotation.set(0, remote.lastHeading + Math.PI, 0);
        const next = Math.abs(target.speed || 0) > 0.25 ? (target.running ? "Run" : "Walk") : "Idle";
        if (remote.current !== next && remote.actions[next]) {
          remote.actions[next].reset().setEffectiveWeight(1).play();
          if (remote.actions[remote.current]) remote.actions[remote.current].crossFadeTo(remote.actions[next], 0.25, false);
          remote.current = next;
        }
        const action = remote.actions[remote.current];
        if (action) action.timeScale = remote.current === "Walk" ? THREE.MathUtils.clamp(Math.abs(target.speed || 1) / 1.25, 0.55, 1.7) : 1;
        remote.mixer.update(delta);
      }
    }

    if (state?.active && token && socket?.readyState === WebSocket.OPEN && state.actor) {
      const now = performance.now();
      if (now - lastSend >= 100) {
        lastSend = now;
        const actor = state.actor;
        socket.send(JSON.stringify({
          type: "position",
          state: {
            x: actor.x, z: actor.z, heading: actor.heading || 0,
            speed: actor.speed || 0, mode: state.mode || getMode?.() || "car",
            running: Boolean(state.running)
          }
        }));
      }
    }
  }

  return {
    update,
    dispose() {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (socket) socket.close();
      for (const remote of remotes.values()) { scene.remove(remote.root); scene.remove(remote.car); }
      remotes.clear();
      auth.remove();
      hud.remove();
    }
  };
}
