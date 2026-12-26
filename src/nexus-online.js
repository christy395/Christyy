import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { createVehicle, animateVehicle } from "./vehicles.js";
import { groundAt } from "./terrain.js";

const TOKEN_KEY = "nexus-rp-access-token";
const API_ORIGIN = globalThis.NEXUS_API_ORIGIN || "https://nexus-rp-api.christygijo82.workers.dev";
const API_BASE = API_ORIGIN.replace(/\/$/, "") + "/api";
const REALTIME_URL = API_ORIGIN.replace(/^https:/, "wss:").replace(/^http:/, "ws:").replace(/\/$/, "") + "/realtime";
const EMBEDDED_ANDROID = (() => {
  try { return window.NEXUSAndroid?.isEmbeddedApp?.() === true; }
  catch { return false; }
})();
const css = `
.nexus-auth-layer{position:fixed;inset:0;z-index:10020;display:grid;place-items:center;overflow:auto;padding:22px;background:radial-gradient(ellipse at 16% 12%,rgba(19,91,100,.18),transparent 38%),linear-gradient(145deg,#07121a,#0b1821 58%,#111b22);font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#f0f2ed}
.nexus-auth-card{box-sizing:border-box;width:min(940px,100%);min-height:520px;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(340px,.85fr);overflow:hidden;border:1px solid #31434a;border-radius:18px;background:#101d25;box-shadow:0 28px 90px #0008}
.nexus-auth-story{position:relative;display:flex;flex-direction:column;justify-content:space-between;padding:38px 40px;background:linear-gradient(155deg,#172c34 0%,#12232c 58%,#18252a 100%);border-right:1px solid #31434a}
.nexus-auth-mark{display:flex;align-items:center;gap:12px}.nexus-auth-symbol{width:42px;height:42px;display:grid;place-items:center;border:1px solid #a88b60;border-radius:11px;color:#d9bc89;font:800 22px/1 Georgia,serif}.nexus-auth-mark strong{display:block;font-size:14px;letter-spacing:.14em}.nexus-auth-mark small{display:block;margin-top:4px;color:#9eafb0;font-size:9px;letter-spacing:.19em}
.nexus-auth-story-copy{max-width:430px;margin:46px 0}.nexus-auth-kicker,.nexus-auth-step{color:#c6a978;font-size:10px;font-weight:800;letter-spacing:.19em;text-transform:uppercase}
.nexus-auth-story h1{max-width:420px;margin:15px 0 13px;color:#f1eee5;font:500 clamp(34px,4.5vw,51px)/1.06 Georgia,'Times New Roman',serif;letter-spacing:-.035em}
.nexus-auth-story-copy>p{max-width:390px;margin:0;color:#b0bec0;font-size:14px;line-height:1.75}
.nexus-auth-details{display:flex;flex-wrap:wrap;gap:8px;margin-top:25px}.nexus-auth-details span{padding:8px 10px;border:1px solid #40545a;border-radius:6px;color:#d1dad6;font-size:10px;letter-spacing:.04em}
.nexus-auth-story-foot{color:#7f959a;font-size:9px;letter-spacing:.14em;text-transform:uppercase}
.nexus-auth-side{display:flex;flex-direction:column;justify-content:center;padding:38px 34px;background:#101a22}
.nexus-auth-side-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:27px;padding-bottom:13px;border-bottom:1px solid #2b3b42}
.nexus-auth-side-head strong{color:#e9eee9;font-size:12px;letter-spacing:.1em}.nexus-auth-side-head span:last-child{color:#789196;font-size:9px;letter-spacing:.13em}
.nexus-auth-side h2{margin:0 0 8px;color:#f0f1ec;font:500 27px/1.2 Georgia,'Times New Roman',serif}
.nexus-auth-side p{margin:0 0 20px;color:#9fadb0;font-size:12px;line-height:1.6}
.nexus-auth-card label{display:block;margin:15px 0 7px;color:#c5d0ce;font-size:11px;font-weight:650;letter-spacing:.04em}
.nexus-auth-card input{box-sizing:border-box;width:100%;padding:13px 14px;border:1px solid #3a4c52;border-radius:7px;background:#09141b;color:#f6f4ed;font:13px Inter,system-ui,sans-serif;outline:none;transition:border-color .15s,box-shadow .15s}
.nexus-auth-card input:focus{border-color:#b69a6c;box-shadow:0 0 0 3px #b69a6c22}
.nexus-auth-actions{display:flex;gap:9px;margin-top:20px}.nexus-auth-card button,.nexus-hud button{border:1px solid #b99a68;border-radius:7px;padding:12px 15px;background:#c0a274;color:#1b211f;font:750 12px Inter,system-ui,sans-serif;cursor:pointer;transition:background .15s,transform .15s}.nexus-auth-card button:hover:not(:disabled){background:#d0b487;transform:translateY(-1px)}.nexus-auth-card button.secondary,.nexus-hud button.secondary{border-color:#40535a;background:#1b2a32;color:#e5ece8}.nexus-auth-card button:disabled{opacity:.5;cursor:wait}
.nexus-auth-actions button{flex:1;min-height:44px}.nexus-auth-error{min-height:20px;margin-top:12px;color:#f0a3a0;font-size:12px;line-height:1.45}.nexus-auth-note{margin-top:17px;color:#71868b;font-size:10px;line-height:1.6}
.nexus-install-summary{display:flex;justify-content:space-between;gap:12px;margin:17px 0 9px;color:#d9e1dc;font-size:11px}.nexus-install-summary span:last-child{color:#d5b884;font-variant-numeric:tabular-nums}
.nexus-install-progress{height:8px;overflow:hidden;border-radius:5px;background:#24343a}.nexus-install-progress>span{display:block;width:0;height:100%;border-radius:5px;background:linear-gradient(90deg,#9b815a,#d7bd8c);transition:width .16s}
.nexus-install-status{min-height:34px;margin-top:11px;color:#9facad;font-size:11px;line-height:1.5}
.nexus-install-actions{display:grid;gap:8px;margin-top:14px}.nexus-install-actions button{width:100%}.nexus-pwa-hint{margin-top:12px;color:#788d91;font-size:10px;line-height:1.55}
.nexus-pwa-button{display:none!important}.nexus-pwa-button.visible{display:block!important}
.nexus-mobile-app-link{display:none;align-items:center;gap:11px;margin:0 0 18px;padding:11px 13px;border:1px solid #806d4e;border-radius:8px;background:linear-gradient(110deg,#27332f,#17252a);color:#f0e8d7;text-decoration:none}.nexus-mobile-app-link>span:first-child{display:grid;place-items:center;width:31px;height:31px;border-radius:7px;background:#c0a274;color:#1b211f;font-size:19px;font-weight:900}.nexus-mobile-app-link strong,.nexus-mobile-app-link small{display:block}.nexus-mobile-app-link strong{font-size:11px;letter-spacing:.07em}.nexus-mobile-app-link small{margin-top:3px;color:#aebbb4;font-size:10px}
.nexus-hud{position:fixed;z-index:10010;top:12px;right:12px;width:min(340px,calc(100vw - 24px));padding:12px;border:1px solid #4d8293;border-radius:15px;background:rgba(6,17,29,.9);backdrop-filter:blur(10px);color:#effaff;font:13px Inter,system-ui,sans-serif;box-shadow:0 10px 32px #0005}
.nexus-hud-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.nexus-hud-brand{font-weight:900;letter-spacing:.08em}.nexus-hud-status{color:#63e4d2;font-size:11px}.nexus-hud-meta{color:#c2d2e0;margin:6px 0}.nexus-level-card{margin:8px 0 12px;padding:10px 11px;border:1px solid #344952;border-radius:9px;background:linear-gradient(120deg,#17262c,#101b22)}.nexus-level-row{display:flex;align-items:center;justify-content:space-between;gap:10px}.nexus-level-row strong{color:#e8d3ad;font-size:11px;letter-spacing:.13em}.nexus-level-row span{color:#aabdc2;font-size:10px;font-variant-numeric:tabular-nums}.nexus-level-track{height:7px;margin-top:8px;overflow:hidden;border-radius:8px;background:#2b3a40}.nexus-level-track span{display:block;width:0;height:100%;border-radius:8px;background:linear-gradient(90deg,#92784f,#dfc18d);transition:width .25s}.nexus-level-next{display:block;margin-top:6px;color:#94a9ae;font-size:10px}.nexus-hud-actions{display:flex;gap:7px;flex-wrap:wrap}.nexus-hud button{padding:8px 10px;font-size:12px}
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
.nexus-family-panel{max-height:52vh;overflow:auto;padding-right:3px}
.nexus-family-card,.nexus-family-current,.nexus-admin-account{margin:8px 0;padding:10px 11px;border:1px solid #30434d;border-radius:9px;background:#0c1820}
.nexus-family-card h3{margin:2px 0 5px;color:#f0f4f1;font-size:14px}.nexus-family-card p,.nexus-admin-account p{margin:4px 0;color:#a9bbc0;font-size:11px;line-height:1.45}
.nexus-family-current{border-left:3px solid #c4a56c;background:#17232b}.nexus-family-current strong{display:block;color:#f4efe4;font-size:13px}
.nexus-family-current small{display:block;margin-top:4px;color:#aebdc2}
.nexus-family-form{display:grid;gap:7px;margin:8px 0;padding:10px;border:1px solid #4c5a50;border-radius:9px;background:#17232b}
.nexus-family-form input,.nexus-family-form textarea,.nexus-admin-account input,.nexus-admin-account select{box-sizing:border-box;width:100%;min-width:0;padding:8px;border:1px solid #344b57;border-radius:7px;background:#09141c;color:#edf4f4;font:12px Inter,system-ui,sans-serif}
.nexus-family-form textarea{min-height:44px;resize:vertical}
.nexus-family-feedback{min-height:18px;color:#d8bd87;font-size:11px;line-height:1.4}
.nexus-family-list,.nexus-family-members,.nexus-family-applications,.nexus-admin-accounts,.nexus-admin-families{display:grid;gap:7px}
.nexus-family-card button,.nexus-family-current button,.nexus-family-form button,.nexus-admin-account button{margin-top:6px;padding:7px 9px;font-size:10px}
.nexus-family-card button:disabled{background:#293a41;color:#9babad}
.nexus-family-review{padding:8px 0;border-bottom:1px solid #263943}.nexus-family-review p{margin:4px 0;color:#aab9bd;font-size:11px;line-height:1.4}
.nexus-family-review-actions{display:flex;gap:6px}.nexus-family-review-actions button{padding:6px 9px;font-size:10px}
.nexus-org-work{margin:9px 0;padding:10px;border:1px solid #344952;border-radius:9px;background:#13232b}.nexus-org-work strong{color:#e7d4ae;font-size:11px}
.nexus-admin-panel{max-height:55vh;overflow:auto;padding-right:3px}.nexus-admin-account strong{display:block;color:#f0f4f1;font-size:12px}
.nexus-admin-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:7px}
.nexus-admin-account button{width:100%}
.nexus-faction-review-actions{display:flex;gap:6px}.nexus-faction-review-actions button{padding:6px 9px;font-size:10px}.nexus-faction-review-actions button.reject{background:#34434a;color:#e3e9e7}
@media(max-width:700px){.nexus-mobile-app-link{display:flex}.nexus-auth-layer{place-items:start center;padding:12px}.nexus-auth-card{grid-template-columns:1fr;min-height:0;border-radius:13px}.nexus-auth-story{padding:21px 21px 14px;border-right:0;border-bottom:1px solid #31434a}.nexus-auth-story-copy{margin:22px 0 13px}.nexus-auth-story h1{font-size:34px}.nexus-auth-story-copy>p{font-size:12px}.nexus-auth-details{margin-top:14px}.nexus-auth-story-foot{display:none}.nexus-auth-side{padding:23px 21px}.nexus-auth-side-head{margin-bottom:19px}.nexus-auth-side h2{font-size:24px}.nexus-hud{top:auto;bottom:10px;right:8px;width:min(300px,calc(100vw - 16px));padding:10px}}
@media(min-width:701px) and (max-height:650px){.nexus-auth-card{min-height:0}.nexus-auth-story,.nexus-auth-side{padding:24px 30px}.nexus-auth-story-copy{margin:24px 0}.nexus-auth-story h1{font-size:38px}}
`;
let stylesReady = false;
function addStyles() {
  if (stylesReady) return;
  const style = document.createElement("style");
  style.textContent = css + (EMBEDDED_ANDROID ? `
.nexus-auth-card{box-shadow:none}
.nexus-hud{-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}
` : "");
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
      <div class="nexus-auth-story">
        <div class="nexus-auth-mark"><span class="nexus-auth-symbol">N</span><span><strong>NEXUS RP</strong><small>ONLINE ROLEPLAY CITY</small></span></div>
        <div class="nexus-auth-story-copy">
          <div class="nexus-auth-kicker">WELCOME TO NEXUS CITY</div>
          <h1>Find your place<br>in the city.</h1>
          <p>Start with a character. Meet people, discover the city and build a story that belongs to you.</p>
          <div class="nexus-auth-details"><span>Shared online city</span><span>Player characters</span><span>Live roleplay</span></div>
        </div>
        <div class="nexus-auth-story-foot">WORLDHOOD 3D FOUNDATION · NEXUS RP ONLINE</div>
      </div>
      <div class="nexus-auth-side">
        <div class="nexus-auth-side-head"><strong>PLAYER ACCESS</strong><span id="nexus-auth-step">ACCOUNT</span></div>
        <a class="nexus-mobile-app-link" href="https://github.com/christy395/Christyy/releases/download/android-latest/NEXUS-RP.apk" aria-label="Download the NEXUS RP Android app"><span aria-hidden="true">↓</span><span><strong>DOWNLOAD ANDROID APP</strong><small>APK installer · Android 8.0 or later</small></span></a>
        <div id="nexus-auth-form">
          <h2>Welcome back.</h2>
          <p>Sign in to continue, or create an account to begin your character.</p>
          <label for="nexus-user">Username</label><input id="nexus-user" autocomplete="username" autocapitalize="none" maxlength="20" placeholder="3–20 letters, numbers or _">
          <label for="nexus-pass">Password</label><input id="nexus-pass" type="password" autocomplete="current-password" maxlength="72" minlength="12" placeholder="12–72 characters">
          <div class="nexus-auth-actions"><button id="nexus-login" type="button">Sign in</button><button id="nexus-register" class="secondary" type="button">Create account</button></div>
          <div class="nexus-auth-note">Your account saves your character and progress on the NEXUS RP server. Use a unique password and never share it.</div>
        </div>
        <div id="nexus-character-form" hidden>
          <h2>Create your character.</h2>
          <p>Choose the name people in NEXUS City will see above your character.</p>
          <label for="nexus-character-name">Character name</label><input id="nexus-character-name" maxlength="24" placeholder="Alex Morgan">
          <div class="nexus-auth-actions"><button id="nexus-create-character" type="button">Continue</button></div>
        </div>
        <div id="nexus-install-form" hidden>
          <h2>Download the city.</h2>
          <p>The first setup downloads the Helsinki map, buildings, terrain, vehicles, character models, textures, fonts and game interface. The files are saved on this device for future launches.</p>
          <div class="nexus-install-summary"><span id="nexus-install-size">Preparing download details…</span><span id="nexus-install-percent">0%</span></div>
          <div class="nexus-install-progress" role="progressbar" aria-label="NEXUS RP game download" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span id="nexus-install-fill"></span></div>
          <div id="nexus-install-status" class="nexus-install-status" role="status" aria-live="polite">Checking files already on this device…</div>
          <div class="nexus-install-actions"><button id="nexus-install-start" type="button" disabled>Check game files</button><button id="nexus-pwa-install" class="secondary nexus-pwa-button" type="button">Install NEXUS RP app</button></div>
          <div class="nexus-pwa-hint">A stable internet connection is required for the first download. Wi-Fi is recommended. The city package is stored in browser app storage and may be removed by device storage settings.</div>
        </div>
        <div class="nexus-auth-error" id="nexus-auth-error" role="status"></div>
      </div>
    </section>`;
  document.body.append(auth);

  const hud = document.createElement("section");
  hud.className = "nexus-hud";
  hud.hidden = true;
  hud.innerHTML = `
    <div class="nexus-hud-head"><span class="nexus-hud-brand">NEXUS RP</span><span id="nexus-online-status" class="nexus-hud-status">Connecting…</span></div>
    <div id="nexus-hud-meta" class="nexus-hud-meta"></div>
    <div class="nexus-level-card"><div class="nexus-level-row"><strong id="nexus-level-title">LEVEL 1</strong><span id="nexus-level-xp">0 / 500 XP</span></div><div class="nexus-level-track"><span id="nexus-level-fill"></span></div><small id="nexus-level-next" class="nexus-level-next">500 XP to Level 2</small></div>
    <div class="nexus-hud-actions"><button type="button" data-panel="jobs">Civilian jobs</button><button type="button" class="secondary" data-panel="factions">Organizations</button><button type="button" class="secondary" data-panel="families">Families</button><button type="button" class="secondary" data-panel="chat">Chat</button><button type="button" class="secondary" id="nexus-main-admin-button" data-panel="main-admin" hidden>Main Admin</button><button type="button" class="secondary" id="nexus-signout">Sign out</button></div>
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
      <div class="nexus-org-work">
        <strong>Organization service shift · Earn Dollar + XP</strong>
        <small id="nexus-org-work-status">Join an organization to work a department shift.</small>
        <div class="nexus-hud-actions" style="margin-top:8px"><button type="button" id="nexus-org-work-start">Start shift</button><button type="button" class="secondary" id="nexus-org-work-complete">Complete shift</button></div>
      </div>
      <div id="nexus-faction-list" class="nexus-faction-list"></div>
      <section id="nexus-faction-admin" class="nexus-faction-admin" hidden>
        <div class="nexus-faction-kicker">Staff Desk · Pending Applications</div>
        <div id="nexus-faction-admin-list"></div>
      </section>
    </div>
    <div class="nexus-hud-panel nexus-family-panel" id="nexus-families-panel">
      <div class="nexus-faction-kicker">Government House · Family Register</div>
      <div id="nexus-family-current" class="nexus-family-current"><strong>No family joined</strong><small>Create a family with the Family Registrar or apply to an existing family.</small></div>
      <div id="nexus-family-create-wrap" class="nexus-family-form" hidden>
        <strong>Create a family · 5,000,000 Dollar</strong>
        <input id="nexus-family-name" maxlength="24" placeholder="Family name">
        <input id="nexus-family-tag" maxlength="5" placeholder="Family tag · 2–5 letters/numbers">
        <textarea id="nexus-family-description" maxlength="180" placeholder="Short family description"></textarea>
        <button type="button" id="nexus-family-create">Create family · 5,000,000 Dollar</button>
      </div>
      <div id="nexus-family-feedback" class="nexus-family-feedback" role="status"></div>
      <div class="nexus-faction-kicker">Families in NEXUS City</div>
      <div id="nexus-family-list" class="nexus-family-list"></div>
      <section id="nexus-family-members-section" hidden>
        <div class="nexus-faction-kicker">Family members</div><div id="nexus-family-members" class="nexus-family-members"></div>
      </section>
      <section id="nexus-family-applications-section" hidden>
        <div class="nexus-faction-kicker">Join requests · Owner desk</div><div id="nexus-family-applications" class="nexus-family-applications"></div>
      </section>
      <button type="button" class="secondary" id="nexus-family-leave" hidden>Leave family</button>
    </div>
    <div class="nexus-hud-panel nexus-admin-panel" id="nexus-main-admin-panel">
      <div class="nexus-faction-kicker">Main Admin · City control</div>
      <small>Manage player wallets and remove families. Money changes are recorded in the admin audit log.</small>
      <div class="nexus-faction-kicker">Player accounts</div><div id="nexus-admin-accounts" class="nexus-admin-accounts"></div>
      <div class="nexus-faction-kicker" style="margin-top:12px">Family management</div><div id="nexus-admin-families" class="nexus-admin-families"></div>
      <div id="nexus-admin-feedback" class="nexus-family-feedback" role="status"></div>
    </div>
    <div class="nexus-hud-panel" id="nexus-chat-panel">
      <div id="nexus-chat-log" class="nexus-chat-log" aria-live="polite"></div>
      <form id="nexus-chat-form" class="nexus-chat-form"><input id="nexus-chat-input" maxlength="160" placeholder="Message the city…" autocomplete="off"><button type="submit">Send</button></form>
    </div>`;
  document.body.append(hud);

  const el = (id) => document.getElementById(id);
  const showError = (message) => { el("nexus-auth-error").textContent = message || ""; };
  const showAccountForm = (message = "") => {
    el("nexus-auth-form").hidden = false;
    el("nexus-character-form").hidden = true;
    el("nexus-install-form").hidden = true;
    el("nexus-auth-step").textContent = "ACCOUNT";
    showError(message);
  };
  const showCharacterForm = () => {
    el("nexus-auth-form").hidden = true;
    el("nexus-character-form").hidden = false;
    el("nexus-install-form").hidden = true;
    el("nexus-auth-step").textContent = "CHARACTER";
    showError("");
  };
  const setStatus = (message) => { el("nexus-online-status").textContent = message; };
  const setMeta = () => {
    if (!profile?.character) return;
    const c = profile.character;
    const level = Math.max(1, Number(c.level) || 1);
    const totalXp = Math.max(0, Number(c.xp) || 0);
    const xpInLevel = totalXp % 500;
    const remainingXp = 500 - xpInLevel;
    el("nexus-hud-meta").textContent = c.name + " · Dollar $" + c.cash.toLocaleString() + " · Bank $" + c.bank.toLocaleString();
    el("nexus-main-admin-button").hidden = !profile?.user?.isMainAdmin;
    el("nexus-level-title").textContent = "LEVEL " + level;
    el("nexus-level-xp").textContent = xpInLevel + " / 500 XP";
    el("nexus-level-fill").style.width = ((xpInLevel / 500) * 100) + "%";
    el("nexus-level-next").textContent = remainingXp + " XP to Level " + (level + 1);
  };
  async function api(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (token) headers.Authorization = "Bearer " + token;
    let response;
    try {
      response = await fetch(API_BASE + path, { ...options, headers });
    } catch {
      throw new Error("Could not reach the NEXUS RP server. Check your internet connection and try again.");
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (body.error) throw new Error(body.error);
      if (response.status >= 500) throw new Error("The NEXUS RP account service is temporarily unavailable. Please try again.");
      throw new Error("The request failed (" + response.status + "). Please try again.");
    }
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
    showAccountForm(message);
    document.body.append(auth);
  }
  function connect() {
    if (disposed || !token) return;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (socket && socket.readyState !== WebSocket.CLOSED) socket.close();
    const nextSocket = new WebSocket(REALTIME_URL);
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
      option.textContent = job.label + " · " + Number(job.reward).toLocaleString() + " Dollar";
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
    const playerLevel = Math.max(1, Number(data.level ?? profile?.character?.level) || 1);
    current.innerHTML = membership
      ? "<strong>" + escapeText(membership.name) + "</strong><small>" + escapeText(membership.rank_name) + " · Member since " + escapeText(new Date(membership.joined_at).toLocaleDateString()) + "</small>"
      : "<strong>No organization joined</strong><small>Apply to a department or group. Membership is reviewed by staff.</small>";
    list.innerHTML = data.factions.map((faction) => {
      const isMember = membership && membership.slug === faction.slug;
      const pending = faction.application_status === "pending";
      const rejected = faction.application_status === "rejected";
      const minimumLevel = Math.max(1, Number(faction.min_level) || 1);
      const levelLocked = playerLevel < minimumLevel;
      const status = isMember ? "Active member" : pending ? "Under review" : !faction.recruiting ? "Closed" : levelLocked ? "Level locked" : rejected ? "Not selected" : "Open";
      const disabled = Boolean(membership) || pending || !faction.recruiting || levelLocked;
      const action = isMember ? "Joined" : pending ? "Application sent" : !faction.recruiting ? "Closed" : levelLocked ? "Reach Level " + minimumLevel : rejected ? "Apply again" : "Apply";
      return '<article class="nexus-faction-card">' +
        '<div class="nexus-faction-card-top"><div><div class="nexus-faction-type">' + escapeText(faction.category.replace(/-/g, " ")) + '</div><h3>' + escapeText(faction.name) + '</h3></div>' +
        '<span class="nexus-faction-status">' + escapeText(status) + '</span></div>' +
        '<p>' + escapeText(faction.description) + '</p><p><strong>Minimum level:</strong> ' + minimumLevel + ' · Current level: ' + playerLevel + '</p><p><strong>Entry:</strong> ' + escapeText(faction.requirements) + '</p>' +
        '<button type="button" data-faction-apply="' + escapeText(faction.slug) + '"' + (disabled ? " disabled" : "") + '>' + action + '</button></article>';
    }).join("");
    el("nexus-faction-admin").hidden = !profile?.user?.isAdmin;
    if (profile?.user?.isAdmin) await loadAdminApplications();
    if (membership) await loadOrganizationWork();
    else {
      el("nexus-org-work-status").textContent = "Join an organization to start a paid department shift.";
      el("nexus-org-work-start").disabled = true;
      el("nexus-org-work-complete").disabled = true;
    }
  }

  async function loadAdminApplications() {
    const container = el("nexus-faction-admin-list");
    if (!profile?.user?.isAdmin) return;
    const data = await api("/admin/faction-applications");
    container.innerHTML = data.applications.length ? data.applications.map((application) =>
      '<article class="nexus-faction-review"><strong>' + escapeText(application.character_name) + ' · ' + escapeText(application.faction_name) + '</strong>' +
      '<p>Account: ' + escapeText(application.username) + '<br>Character level: ' + Number(application.character_level || 1) + ' · Required: ' + Number(application.min_level || 1) + '<br>Note: ' + escapeText(application.note) + '</p>' +
      '<div class="nexus-faction-review-actions"><button type="button" data-faction-review="' + escapeText(application.id) + '" data-decision="approve">Approve</button>' +
      '<button type="button" class="reject" data-faction-review="' + escapeText(application.id) + '" data-decision="reject">Decline</button></div></article>'
    ).join("") : "<small>No applications waiting for review.</small>";
  }


  async function loadFamilies() {
    const data = await api("/families");
    const membership = data.membership;
    const current = el("nexus-family-current");
    current.innerHTML = membership
      ? "<strong>[" + escapeText(membership.tag) + "] " + escapeText(membership.name) + "</strong><small>" + escapeText(membership.role) + " · Founded " + escapeText(new Date(membership.joined_at || membership.created_at).toLocaleDateString()) + "</small>"
      : "<strong>No family joined</strong><small>Visit the Family Registrar NPC at Government House to create a family for 5,000,000 Dollar, or request to join a listed family.</small>";
    el("nexus-family-create-wrap").hidden = Boolean(membership) || !familyRegistrarMode;
    el("nexus-family-leave").hidden = !membership;
    el("nexus-family-members-section").hidden = !membership;
    el("nexus-family-applications-section").hidden = !membership || membership.role !== "Owner";
    if (familyRegistrarMode && !membership) {
      el("nexus-family-feedback").textContent = "Family Registrar · Government House · Creation fee: 5,000,000 Dollar.";
    }
    if (membership) {
      el("nexus-family-members").innerHTML = (data.members || []).map((member) =>
        '<article class="nexus-family-review"><strong>' + escapeText(member.name) + '</strong><small>' + escapeText(member.role) + '</small></article>'
      ).join("") || "<small>No members listed.</small>";
      el("nexus-family-applications").innerHTML = (data.applications || []).map((application) =>
        '<article class="nexus-family-review"><strong>' + escapeText(application.character_name) + '</strong><p>' + escapeText(application.note) + '</p><div class="nexus-family-review-actions"><button type="button" data-family-review="' + escapeText(application.id) + '" data-family-id="' + escapeText(membership.id) + '" data-decision="approve">Accept</button><button type="button" class="secondary" data-family-review="' + escapeText(application.id) + '" data-family-id="' + escapeText(membership.id) + '" data-decision="reject">Decline</button></div></article>'
      ).join("") || "<small>No join requests waiting.</small>";
    } else {
      el("nexus-family-members").replaceChildren();
      el("nexus-family-applications").replaceChildren();
    }
    el("nexus-family-list").innerHTML = (data.families || []).map((family) => {
      const own = membership && membership.id === family.id;
      const application = (data.myApplications || []).find((item) => item.family_id === family.id);
      const status = own ? "Your family" : application?.status === "pending" ? "Request pending" : application?.status === "approved" ? "Joined" : "Open";
      const disabled = Boolean(membership) || own || application?.status === "pending" || application?.status === "approved";
      const action = own ? "Your family" : application?.status === "pending" ? "Request pending" : application?.status === "approved" ? "Joined" : "Request to join";
      return '<article class="nexus-family-card"><div class="nexus-faction-card-top"><div><div class="nexus-faction-type">[' + escapeText(family.tag) + ']</div><h3>' + escapeText(family.name) + '</h3></div><span class="nexus-faction-status">' + status + '</span></div><p>' + escapeText(family.description || "A NEXUS City family.") + '</p><p>Leader: ' + escapeText(family.owner_name) + ' · Members: ' + Number(family.member_count || 0) + '</p><button type="button" data-family-apply="' + escapeText(family.id) + '"' + (disabled ? " disabled" : "") + '>' + action + '</button></article>';
    }).join("") || "<small>No families have been created yet. Visit Government House to register the first one.</small>";
  }

  function openFamilies(atRegistrar = false) {
    familyRegistrarMode = Boolean(atRegistrar);
    hud.querySelectorAll(".nexus-hud-panel").forEach((panel) => panel.classList.remove("open"));
    el("nexus-families-panel").classList.add("open");
    loadFamilies().catch((error) => { el("nexus-family-feedback").textContent = error.message; });
  }

  async function loadOrganizationWork() {
    const status = el("nexus-org-work-status");
    try {
      const data = await api("/organization-work");
      status.textContent = data.activeWork
        ? "Organization shift active · " + data.activeWork.elapsedSeconds + "/" + data.activeWork.minSeconds + " seconds · Reward " + Number(data.reward).toLocaleString() + " Dollar + " + data.xp + " XP"
        : data.organization.name + " · " + Number(data.reward).toLocaleString() + " Dollar + " + data.xp + " XP after a 60-second shift.";
      el("nexus-org-work-start").disabled = Boolean(data.activeWork);
      el("nexus-org-work-complete").disabled = !data.activeWork || data.activeWork.elapsedSeconds < data.activeWork.minSeconds;
    } catch (error) {
      status.textContent = error.message;
      el("nexus-org-work-start").disabled = true;
      el("nexus-org-work-complete").disabled = true;
    }
  }

  async function loadMainAdmin() {
    if (!profile?.user?.isMainAdmin) return;
    const [accounts, families] = await Promise.all([api("/admin/accounts"), api("/admin/families")]);
    el("nexus-admin-accounts").innerHTML = (accounts.accounts || []).map((account) =>
      '<article class="nexus-admin-account" data-admin-character="' + escapeText(account.character_id) + '"><strong>' + escapeText(account.character_name) + ' · ' + escapeText(account.username) + '</strong><p>Wallet: ' + Number(account.cash).toLocaleString() + ' Dollar · Bank: ' + Number(account.bank).toLocaleString() + ' Dollar · Level ' + Number(account.level) + '</p><div class="nexus-admin-actions"><input type="number" step="1" data-admin-amount placeholder="Amount (+/-)"><select data-admin-wallet><option value="cash">Wallet</option><option value="bank">Bank</option></select></div><input type="text" data-admin-reason maxlength="120" placeholder="Reason for adjustment"><button type="button" data-admin-adjust>Apply money adjustment</button></article>'
    ).join("") || "<small>No player accounts yet.</small>";
    el("nexus-admin-families").innerHTML = (families.families || []).map((family) =>
      '<article class="nexus-admin-account"><strong>[' + escapeText(family.tag) + '] ' + escapeText(family.name) + '</strong><p>Owner: ' + escapeText(family.owner_name) + ' · Members: ' + Number(family.member_count || 0) + '</p><button type="button" class="secondary" data-admin-delete-family="' + escapeText(family.id) + '">Delete family</button></article>'
    ).join("") || "<small>No families have been created.</small>";
  }

  const GAME_CACHE_NAME = "nexus-rp-game-assets-v1";
  let gameManifest = null;
  let installingAssets = false;
  let installController = null;
  let deferredInstallPrompt = null;
  let installerNext = "game";
  let familyRegistrarMode = false;

  const formatBytes = (bytes) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
    const mb = bytes / (1024 * 1024);
    return mb >= 1024 ? (mb / 1024).toFixed(2) + " GB" : mb.toFixed(1) + " MB";
  };

  async function preparePwa() {
    if (!("serviceWorker" in navigator) || !window.isSecureContext || !("caches" in window)) {
      throw new Error("Installable game storage needs a secure HTTPS connection and a browser with offline storage support.");
    }
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await Promise.race([
        new Promise((resolve) => navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true })),
        new Promise((resolve) => setTimeout(resolve, 4000))
      ]);
    }
  }

  async function loadGameManifest() {
    const response = await fetch("/game-assets.json", { cache: "no-store" });
    if (!response.ok) throw new Error("The game download list could not be loaded. Check your internet connection and try again.");
    const manifest = await response.json();
    if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.assets) || !manifest.assets.length) {
      throw new Error("The game download list is invalid. Please refresh the game.");
    }
    if (manifest.assets.some((asset) => !asset.url?.startsWith("/") || !Number.isSafeInteger(asset.size) || typeof asset.sha256 !== "string")) {
      throw new Error("The game download list contains an invalid file entry.");
    }
    return manifest;
  }

  async function inspectGameCache(manifest) {
    const cache = await caches.open(GAME_CACHE_NAME);
    let presentBytes = 0;
    let presentFiles = 0;
    const missing = [];
    for (const asset of manifest.assets) {
      const cached = await cache.match(asset.cacheUrl || asset.url);
      if (cached && cached.headers.get("x-nexus-asset-hash") === asset.sha256) {
        presentBytes += asset.size;
        presentFiles += 1;
      } else {
        missing.push(asset);
      }
    }
    return { cache, presentBytes, presentFiles, missing, missingBytes: missing.reduce((sum, asset) => sum + asset.size, 0) };
  }

  function paintInstallProgress(received, total, filesDone, filesTotal, message) {
    const allFilesVerified = filesTotal > 0 && filesDone >= filesTotal;
    const rawPercent = total ? Math.floor(received / total * 100) : (allFilesVerified ? 100 : 0);
    // Never display 100% while even one manifest entry is missing or unverified.
    const percent = Math.min(allFilesVerified ? 100 : 99, rawPercent);
    el("nexus-install-fill").style.width = percent + "%";
    el("nexus-install-percent").textContent = percent + "%";
    el("nexus-install-size").textContent = formatBytes(received) + " / " + formatBytes(total);
    el("nexus-install-status").textContent = message || (filesDone + " of " + filesTotal + " files saved on this device.");
    el("nexus-install-fill").parentElement.setAttribute("aria-valuenow", String(percent));
  }

  async function showGameInstaller(next = "game") {
    installerNext = next;
    // Let new players sign in or register before any optional browser cache download.
    if (next === "account") {
      showAccountForm();
      return;
    }
    auth.hidden = false;
    document.body.append(auth);
    el("nexus-auth-form").hidden = true;
    el("nexus-character-form").hidden = true;
    el("nexus-install-form").hidden = false;
    el("nexus-auth-step").textContent = "GAME SETUP";
    el("nexus-install-start").disabled = true;
    el("nexus-install-start").textContent = "Checking game files…";
    paintInstallProgress(0, 0, 0, 0, "Connecting to NEXUS RP download service…");
    if (EMBEDDED_ANDROID) {
      if (next === "account") showAccountForm();
      else enterGame();
      return;
    }
    try {
      await preparePwa();
      gameManifest = await loadGameManifest();
      const inspected = await inspectGameCache(gameManifest);
      const totalBytes = gameManifest.totalBytes || gameManifest.assets.reduce((sum, asset) => sum + asset.size, 0);
      paintInstallProgress(
        inspected.presentBytes,
        totalBytes,
        inspected.presentFiles,
        gameManifest.assets.length,
        inspected.missing.length
          ? "First-time setup · " + inspected.missing.length.toLocaleString() + " files still need to be downloaded."
          : "All game files are already installed on this device."
      );
      if (!inspected.missing.length && installerNext === "game") {
        el("nexus-install-status").textContent = "All game files verified. Entering NEXUS City…";
        enterGame();
        return;
      }
      el("nexus-install-start").textContent = inspected.missing.length
        ? "Download " + formatBytes(inspected.missingBytes)
        : (installerNext === "account" ? "Continue to account" : "Enter the city");
      el("nexus-install-start").disabled = false;
      el("nexus-install-start").dataset.ready = inspected.missing.length ? "download" : "continue";
    } catch (error) {
      el("nexus-install-status").textContent = error.message;
      el("nexus-install-start").textContent = "Retry check";
      el("nexus-install-start").dataset.ready = "check";
      el("nexus-install-start").disabled = false;
    }
  }

  async function downloadOneAsset(cache, asset, signal, activeBytes, onProgress) {
    const response = await fetch(asset.cacheUrl || asset.url, {
      cache: "no-store",
      headers: { "X-Nexus-Asset-Download": "1" },
      signal
    });
    if (!response.ok) throw new Error("Could not download " + asset.url + " (" + response.status + ").");
    const headers = new Headers(response.headers);
    headers.set("x-nexus-asset-hash", asset.sha256);
    if (!response.body) {
      const data = await response.arrayBuffer();
      activeBytes.set(asset.url, data.byteLength);
      onProgress();
      await cache.put(asset.cacheUrl || asset.url, new Response(data, { status: response.status, statusText: response.statusText, headers }));
      return;
    }
    const reader = response.body.getReader();
    let received = 0;
    const stream = new ReadableStream({
      async pull(controller) {
        try {
          const part = await reader.read();
          if (part.done) {
            controller.close();
            return;
          }
          received += part.value.byteLength;
          activeBytes.set(asset.url, received);
          onProgress();
          controller.enqueue(part.value);
        } catch (error) {
          controller.error(error);
        }
      },
      cancel(reason) {
        reader.cancel(reason).catch(() => {});
      }
    });
    await cache.put(asset.cacheUrl || asset.url, new Response(stream, {
      status: response.status,
      statusText: response.statusText,
      headers
    }));
  }

  async function installGameAssets() {
    if (installingAssets || !gameManifest) return;
    installingAssets = true;
    installController = new AbortController();
    const button = el("nexus-install-start");
    button.disabled = true;
    button.textContent = "Downloading…";
    let completedBytes = 0;
    let completedFiles = 0;
    const activeBytes = new Map();
    const totalBytes = gameManifest.totalBytes || gameManifest.assets.reduce((sum, asset) => sum + asset.size, 0);
    const totalFiles = gameManifest.assets.length;
    try {
      const inspected = await inspectGameCache(gameManifest);
      completedBytes = inspected.presentBytes;
      completedFiles = inspected.presentFiles;
      const missing = inspected.missing;
      paintInstallProgress(completedBytes, totalBytes, completedFiles, totalFiles, "Preparing " + missing.length.toLocaleString() + " remaining files…");
      const cache = inspected.cache;
      let cursor = 0;
      const updateProgress = () => {
        const active = Array.from(activeBytes.values()).reduce((sum, value) => sum + value, 0);
        paintInstallProgress(
          Math.min(totalBytes, completedBytes + active),
          totalBytes,
          completedFiles,
          totalFiles,
          "Downloading city files · " + completedFiles.toLocaleString() + " / " + totalFiles.toLocaleString() + " saved"
        );
      };
      const worker = async () => {
        while (true) {
          if (installController.signal.aborted) throw new DOMException("Download cancelled", "AbortError");
          const index = cursor++;
          if (index >= missing.length) return;
          const asset = missing[index];
          await downloadOneAsset(cache, asset, installController.signal, activeBytes, updateProgress);
          activeBytes.delete(asset.url);
          completedBytes += asset.size;
          completedFiles += 1;
          updateProgress();
        }
      };
      await Promise.all(Array.from({ length: 4 }, () => worker()));
      paintInstallProgress(totalBytes, totalBytes, totalFiles, totalFiles, "Download complete. All NEXUS RP game files are saved on this device.");
      if (installerNext === "game") {
        enterGame();
        return;
      }
      button.textContent = "Continue to account";
      button.dataset.ready = "continue";
      button.disabled = false;
    } catch (error) {
      if (error.name === "AbortError") {
        el("nexus-install-status").textContent = "Download paused. Files already saved will be kept; press retry to continue.";
      } else {
        el("nexus-install-status").textContent = error.message + " Your completed files are still saved. Check your connection or device storage, then retry.";
      }
      button.textContent = "Retry download";
      button.dataset.ready = "download";
      button.disabled = false;
    } finally {
      installingAssets = false;
      installController = null;
    }
  }

  function enterGame() {
    auth.remove();
    hud.hidden = false;
    setMeta();
    connect();
    loadJobs().catch((error) => chatLine("System", error.message));
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    el("nexus-pwa-install").classList.add("visible");
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    el("nexus-pwa-install").classList.remove("visible");
    el("nexus-install-status").textContent = "NEXUS RP has been added to your home screen.";
  });

  async function finishSignIn() {
    profile = await api("/me");
    if (!profile.character) {
      showCharacterForm();
      showError("Create your character to enter NEXUS City.");
      return;
    }
    await showGameInstaller("game");
  }
  let authInFlight = false;
  async function signIn(action) {
    if (authInFlight) return;
    const username = el("nexus-user").value.trim();
    const password = el("nexus-pass").value;
    showError("");
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      showError("Username must be 3–20 letters, numbers, or underscores.");
      el("nexus-user").focus();
      return;
    }
    if (action === "register" && (password.length < 12 || password.length > 72)) {
      showError("For a new account, use a password with 12–72 characters.");
      el("nexus-pass").focus();
      return;
    }
    const loginButton = el("nexus-login");
    const registerButton = el("nexus-register");
    const activeButton = action === "register" ? registerButton : loginButton;
    const originalLabel = activeButton.textContent;
    authInFlight = true;
    loginButton.disabled = true;
    registerButton.disabled = true;
    activeButton.textContent = action === "register" ? "Creating…" : "Signing in…";
    try {
      const result = await api("/auth/" + action, { method: "POST", body: JSON.stringify({ username, password }) });
      if (!result.token) throw new Error("The account service did not return a login token. Please try again.");
      token = result.token;
      localStorage.setItem(TOKEN_KEY, token);
      await finishSignIn();
    } catch (error) {
      token = "";
      localStorage.removeItem(TOKEN_KEY);
      showError(error.message || "Could not complete account access. Please try again.");
    } finally {
      authInFlight = false;
      loginButton.disabled = false;
      registerButton.disabled = false;
      activeButton.textContent = originalLabel;
    }
  }

  el("nexus-login").addEventListener("click", () => signIn("login"));
  el("nexus-install-start").addEventListener("click", () => {
    const action = el("nexus-install-start").dataset.ready;
    if (action === "continue") {
      if (installerNext === "account") showAccountForm();
      else enterGame();
    } else if (action === "download") installGameAssets();
    else showGameInstaller(installerNext);
  });
  el("nexus-pwa-install").addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice.catch(() => null);
    deferredInstallPrompt = null;
    el("nexus-pwa-install").classList.remove("visible");
  });
  el("nexus-register").addEventListener("click", () => signIn("register"));
  el("nexus-pass").addEventListener("keydown", (event) => { if (event.key === "Enter") signIn("login"); });
  el("nexus-create-character").addEventListener("click", async () => {
    showError("");
    try {
      profile = await api("/characters", { method: "POST", body: JSON.stringify({ name: el("nexus-character-name").value }) });
      await finishSignIn();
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
      el("nexus-job-status").textContent = "Shift paid: " + result.payout.toLocaleString() + " Dollar · +" + result.xp + " XP";
      await loadJobs();
    } catch (error) { el("nexus-job-status").textContent = error.message; }
  });
  el("nexus-job-cancel").addEventListener("click", async () => {
    try { await api("/jobs/cancel", { method: "POST", body: "{}" }); await loadJobs(); }
    catch (error) { el("nexus-job-status").textContent = error.message; }
  });
  el("nexus-org-work-start").addEventListener("click", async () => {
    try { await api("/organization-work/start", { method: "POST", body: "{}" }); await loadOrganizationWork(); }
    catch (error) { el("nexus-org-work-status").textContent = error.message; }
  });
  el("nexus-org-work-complete").addEventListener("click", async () => {
    try {
      const result = await api("/organization-work/complete", { method: "POST", body: "{}" });
      profile = result.profile; setMeta();
      el("nexus-org-work-status").textContent = "Shift paid: " + Number(result.payout).toLocaleString() + " Dollar · +" + result.xp + " XP";
      await loadOrganizationWork();
    } catch (error) { el("nexus-org-work-status").textContent = error.message; }
  });

  el("nexus-family-create").addEventListener("click", async () => {
    const button = el("nexus-family-create"); button.disabled = true;
    el("nexus-family-feedback").textContent = "Registering family at Government House…";
    try {
      const result = await api("/families/create", { method: "POST", body: JSON.stringify({
        name: el("nexus-family-name").value,
        tag: el("nexus-family-tag").value,
        description: el("nexus-family-description").value
      }) });
      profile = result.profile; setMeta();
      el("nexus-family-name").value = ""; el("nexus-family-tag").value = ""; el("nexus-family-description").value = "";
      familyRegistrarMode = false;
      el("nexus-family-feedback").textContent = "Family created. 5,000,000 Dollar has been paid from your wallet.";
      await loadFamilies();
    } catch (error) { el("nexus-family-feedback").textContent = error.message; }
    finally { button.disabled = false; }
  });
  el("nexus-family-leave").addEventListener("click", async () => {
    if (!window.confirm("Leave this family? If you are the owner, leadership transfers to the longest-serving member. An owner with no other members dissolves the family.")) return;
    try {
      await api("/families/leave", { method: "POST", body: "{}" });
      el("nexus-family-feedback").textContent = "You have left the family.";
      await loadFamilies();
    } catch (error) { el("nexus-family-feedback").textContent = error.message; }
  });
  el("nexus-family-list").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-family-apply]");
    if (!button || button.disabled) return;
    const note = window.prompt("Write a short introduction for the family owner (at least 8 characters).");
    if (!note) return;
    button.disabled = true;
    try {
      await api("/families/" + encodeURIComponent(button.dataset.familyApply) + "/apply", { method: "POST", body: JSON.stringify({ note }) });
      el("nexus-family-feedback").textContent = "Join request sent to the family owner.";
      await loadFamilies();
    } catch (error) { el("nexus-family-feedback").textContent = error.message; button.disabled = false; }
  });
  el("nexus-family-applications").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-family-review]");
    if (!button) return;
    button.disabled = true;
    try {
      await api("/families/" + encodeURIComponent(button.dataset.familyId) + "/applications/" + encodeURIComponent(button.dataset.familyReview) + "/review", { method: "POST", body: JSON.stringify({ decision: button.dataset.decision }) });
      await loadFamilies();
    } catch (error) { el("nexus-family-feedback").textContent = error.message; button.disabled = false; }
  });
  el("nexus-admin-accounts").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-admin-adjust]");
    if (!button) return;
    const row = button.closest("[data-admin-character]");
    const amount = Number(row.querySelector("[data-admin-amount]").value);
    const wallet = row.querySelector("[data-admin-wallet]").value;
    const reason = row.querySelector("[data-admin-reason]").value.trim() || "Main Admin adjustment";
    button.disabled = true;
    try {
      const result = await api("/admin/accounts/" + encodeURIComponent(row.dataset.adminCharacter) + "/money", { method: "POST", body: JSON.stringify({ amount, wallet, reason }) });
      el("nexus-admin-feedback").textContent = "Updated " + result.character.name + " · " + Number(result.balance).toLocaleString() + " Dollar in " + result.wallet + ".";
      await loadMainAdmin();
    } catch (error) { el("nexus-admin-feedback").textContent = error.message; button.disabled = false; }
  });
  el("nexus-admin-families").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-admin-delete-family]");
    if (!button || !window.confirm("Delete this family and all its membership and join requests?")) return;
    button.disabled = true;
    try {
      await api("/admin/families/" + encodeURIComponent(button.dataset.adminDeleteFamily), { method: "DELETE" });
      el("nexus-admin-feedback").textContent = "Family deleted.";
      await loadMainAdmin();
    } catch (error) { el("nexus-admin-feedback").textContent = error.message; button.disabled = false; }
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
    if (button.dataset.panel === "families" && panel.classList.contains("open")) { familyRegistrarMode = false; loadFamilies().catch((error) => { el("nexus-family-feedback").textContent = error.message; }); }
    if (button.dataset.panel === "main-admin" && panel.classList.contains("open")) loadMainAdmin().catch((error) => { el("nexus-admin-feedback").textContent = error.message; });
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
    showAccountForm("Signed out.");
    document.body.append(auth);
  });

  if (token) {
    finishSignIn().catch((error) => {
      token = "";
      localStorage.removeItem(TOKEN_KEY);
      showAccountForm("Sign in to the online server. " + error.message);
    });
  } else {
    showGameInstaller("account");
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
    openFamilies,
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
