import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const root = resolve(process.argv[2] || '.');
const controlsCode = "\nif (nexusTouchDevice) {\n  const hud = ui.el('hud');\n  const lookPad = document.createElement('div');\n  lookPad.id = 'nexus-touch-look';\n  lookPad.setAttribute('aria-label', 'Drag to look around');\n  hud.append(lookPad);\n  const touchControls = document.createElement('div');\n  touchControls.id = 'nexus-touch-controls';\n  touchControls.innerHTML = '<div class=\"nexus-move-pad\" aria-label=\"Movement\"><button type=\"button\" data-touch-key=\"KeyW\" aria-label=\"Move forward\">▲</button><div><button type=\"button\" data-touch-key=\"KeyA\" aria-label=\"Move left\">◀</button><button type=\"button\" data-touch-key=\"KeyS\" aria-label=\"Move backward\">▼</button><button type=\"button\" data-touch-key=\"KeyD\" aria-label=\"Move right\">▶</button></div></div><div class=\"nexus-action-pad\" aria-label=\"Actions\"><button type=\"button\" data-touch-key=\"ShiftLeft\">RUN</button><button type=\"button\" data-touch-key=\"Space\">JUMP</button><button type=\"button\" data-touch-action=\"use\">USE</button><button type=\"button\" data-touch-action=\"chat\">CHAT</button><button type=\"button\" data-touch-action=\"menu\">MENU</button></div>';\n  hud.append(touchControls);\n  const held = new Map();\n  touchControls.addEventListener('pointerdown', (event) => {\n    const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');\n    if (!button) return;\n    event.preventDefault();\n    const key = button.dataset.touchKey;\n    if (key) {\n      keys.add(key);\n      held.set(event.pointerId, key);\n      button.setPointerCapture(event.pointerId);\n      return;\n    }\n    const command = button.dataset.touchAction;\n    if (command === 'use') {\n      const target = aim();\n      if (target) action('interact', target.id);\n    } else if (command === 'chat') ui.openChat();\n    else if (command === 'menu') ui.open('pause');\n  });\n  const releaseTouchKey = (event: PointerEvent) => {\n    const key = held.get(event.pointerId);\n    if (key) keys.delete(key);\n    held.delete(event.pointerId);\n  };\n  touchControls.addEventListener('pointerup', releaseTouchKey);\n  touchControls.addEventListener('pointercancel', releaseTouchKey);\n  touchControls.addEventListener('lostpointercapture', releaseTouchKey);\n  let lookPointer = -1, lastLookX = 0, lastLookY = 0;\n  lookPad.addEventListener('pointerdown', (event) => {\n    if (!ui.playing || ui.menu || ui.chatOpen || lookPointer !== -1) return;\n    event.preventDefault();\n    lookPointer = event.pointerId;\n    lastLookX = event.clientX;\n    lastLookY = event.clientY;\n    lookPad.setPointerCapture(event.pointerId);\n  });\n  lookPad.addEventListener('pointermove', (event) => {\n    if (event.pointerId !== lookPointer || ui.menu || ui.chatOpen) return;\n    event.preventDefault();\n    const dx = event.clientX - lastLookX, dy = event.clientY - lastLookY;\n    lastLookX = event.clientX;\n    lastLookY = event.clientY;\n    yaw = (yaw - dx * 0.006) % (Math.PI * 2);\n    pitch = THREE.MathUtils.clamp(pitch - dy * 0.006, -1.48, 1.48);\n  });\n  const stopLook = (event: PointerEvent) => { if (event.pointerId === lookPointer) lookPointer = -1; };\n  lookPad.addEventListener('pointerup', stopLook);\n  lookPad.addEventListener('pointercancel', stopLook);\n  lookPad.addEventListener('lostpointercapture', stopLook);\n}\n";
const styleAppend = "\n\n/* NEXUS RP mobile touch layer. */\n#nexus-touch-look {\n  position: absolute; inset: 13% 24% 16% 26%; z-index: 4;\n  touch-action: none; background: transparent;\n}\n#nexus-touch-controls {\n  position: absolute; inset: 0; z-index: 5;\n  pointer-events: none; touch-action: none;\n}\n#nexus-touch-controls button {\n  pointer-events: auto; min-width: 48px; min-height: 48px;\n  padding: 0.55rem; border: 1px solid #d5e4cd66; border-radius: 14px;\n  background: #101d19c9; color: #f0ead5; font: 700 0.78rem system-ui, sans-serif;\n  box-shadow: 0 3px 12px #0005; touch-action: none; user-select: none;\n  -webkit-user-select: none;\n}\n.nexus-move-pad {\n  position: absolute; left: max(12px, env(safe-area-inset-left));\n  bottom: max(15px, env(safe-area-inset-bottom)); display: grid;\n  justify-items: center; gap: 5px; pointer-events: none;\n}\n.nexus-move-pad > button { pointer-events: auto; }\n.nexus-move-pad > div { display: flex; gap: 5px; pointer-events: none; }\n.nexus-move-pad > div button { pointer-events: auto; }\n.nexus-action-pad {\n  position: absolute; right: max(12px, env(safe-area-inset-right));\n  bottom: max(15px, env(safe-area-inset-bottom));\n  display: grid; grid-template-columns: repeat(2, minmax(48px, 1fr));\n  gap: 6px; pointer-events: none;\n}\n.nexus-action-pad button { pointer-events: auto; }\n.nexus-action-pad button:last-child { grid-column: 1 / -1; }\n@media (pointer: fine) {\n  #nexus-touch-controls, #nexus-touch-look { display: none; }\n}\n";
async function patch(path, transform) {
  const file = resolve(root, path);
  const before = await readFile(file, 'utf8');
  const after = transform(before);
  if (after === before) throw new Error('No changes applied to ' + path);
  await writeFile(file, after);
}
function replaceOnce(source, before, after, label) {
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(label + ': expected one match, found ' + count);
  return source.replace(before, after);
}
function replaceRegexOnce(source, pattern, after, label) {
  const count = [...source.matchAll(pattern)].length;
  if (count !== 1) throw new Error(label + ': expected one match, found ' + count);
  return source.replace(pattern, after);
}
await patch('client/ui.ts', (source) => {
  source = replaceRegexOnce(source,
    /<div class="entry-rule"><\/div><div class="entry-tabs">[\s\S]*?<form id="join-form" hidden>/g,
    '<div class="entry-rule"></div><p class="account-help">GUEST ACCESS · No account creation required. Your guest session stays in this browser.</p><form id="join-form">',
    'guest-only entry panel');
  source = replaceOnce(source,
    "<p class=\"account-help\">Create an account later to keep this guest's belongings across browsers.</p>",
    '<p class="account-help">Guest progress is linked to this browser session.</p>',
    'guest privacy hint');
  source = replaceOnce(source,
    "['jobs', 'shop', 'pocket', 'contracts', 'build', 'laws', 'players', 'account', 'help', 'settings']",
    "['jobs', 'shop', 'pocket', 'contracts', 'build', 'laws', 'players', 'help', 'settings']",
    'remove account menu navigation');
  source = replaceRegexOnce(source,
    /    if \(this\.menu === 'account'\)\n      html = this\.username[\s\S]*?;\n    if \(this\.menu === 'help'\)/g,
    "    if (this.menu === 'help')",
    'remove in-game account page');
  source = source.replace("serverName = 'OpenRP | Union District';", "serverName = 'NEXUS RP | Union District';");
  source = source.replaceAll('https://github.com/DevanMetz/openrp', 'https://github.com/christy395/Christyy');
  source = source.replaceAll('A mouse and keyboard are required.', 'Use the on-screen touch pad to move and look around on mobile.');
  source = source.replaceAll('DESKTOP · KEYBOARD & MOUSE', 'ANDROID · TOUCH CONTROLS SUPPORTED');
  source = source.replaceAll('Low · better performance', 'FPS Boost · low effects');
  return source;
});
await patch('client/main.ts', (source) => {
  source = replaceOnce(source, 'const ui = new UI();',
    "const nexusTouchDevice = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);\nconst ui = new UI();",
    'detect touch device');
  source = replaceOnce(source,
    "new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })",
    "new THREE.WebGLRenderer({ antialias: !nexusTouchDevice, powerPreference: 'high-performance' })",
    'disable mobile antialiasing');
  source = replaceOnce(source, 'renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));',
    'renderer.setPixelRatio(Math.min(devicePixelRatio, nexusTouchDevice ? 0.72 : 1.6));',
    'mobile render scale');
  source = replaceOnce(source, 'renderer.shadowMap.enabled = true;',
    "renderer.shadowMap.enabled = !nexusTouchDevice && ui.settings.quality === 'high';",
    'disable mobile shadows');
  source = replaceOnce(source, 'const city = new City(scene, renderer);',
    'const city = new City(scene, renderer);\ncity.sun.castShadow = renderer.shadowMap.enabled;',
    'apply shadow mode');
  source = replaceOnce(source,
    "  renderer.shadowMap.enabled = ui.settings.quality === 'high';\n  city.setQuality(ui.settings.quality);\n  renderer.setPixelRatio(Math.min(devicePixelRatio, ui.settings.quality === 'high' ? 1.6 : 1));",
    "  renderer.shadowMap.enabled = !nexusTouchDevice && ui.settings.quality === 'high';\n  city.sun.castShadow = renderer.shadowMap.enabled;\n  city.setQuality(ui.settings.quality);\n  const pixelRatioCap = nexusTouchDevice ? (ui.settings.quality === 'low' ? 0.72 : 0.92) : (ui.settings.quality === 'high' ? 1.6 : 1);\n  renderer.setPixelRatio(Math.min(devicePixelRatio, pixelRatioCap));",
    'quality-aware renderer settings');
  source = replaceOnce(source, 'ui.onResume = lock;',
    "ui.onResume = () => {\n  if (nexusTouchDevice) { fallbackActive = true; ui.notice('Touch controls ready. Use the left pad to move and drag the centre area to look.'); }\n  else lock();\n};",
    'touch resume without pointer lock');
  return replaceOnce(source, 'ui.onSettings();\n',
    'ui.onSettings();\n' + controlsCode + '\n',
    'install touch controls');
});
await patch('client/world.ts', (source) => {
  source = replaceOnce(source, 'this.fountainRipples.visible = nearFountain;',
    'this.fountainRipples.visible = nearFountain && this.highDetail;',
    'low-detail fountain');
  return replaceOnce(source, 'if (!nearFountain) return;',
    'if (!nearFountain || !this.highDetail) return;',
    'skip low-detail water updates');
});
await patch('client/ui.ts', (source) => {
  source = replaceOnce(source, "quality: 'high',",
    "quality: matchMedia('(pointer: coarse)').matches ? 'low' : 'high',",
    'default low graphics on touch device');
  return source.replace('For smoother play on integrated graphics, choose Low.',
    'Low mode reduces scene detail and is recommended for mobile devices.');
});
await patch('index.html', (source) => {
  source = replaceOnce(source, '    <link rel="canonical" href="https://openrp.dev/" />', '',
    'remove upstream canonical domain');
  return replaceOnce(source, '    <meta property="og:url" content="https://openrp.dev/" />', '',
    'remove upstream social URL');
});
await patch('wrangler.jsonc', (source) => {
  source = replaceOnce(source, '"name": "openrp"', '"name": "nexus-rp-staging"', 'NEXUS staging Worker name');
  const configLines = source.split(/\r?\n/);
  const routesStart = configLines.findIndex((line) => line.trim() === '"routes": [');
  const routesEnd = configLines.findIndex((line, index) => index > routesStart && line.trim() === '],');
  if (routesStart < 0 || routesEnd < 0) throw new Error('Could not find upstream custom-domain routes');
  configLines.splice(routesStart, routesEnd - routesStart + 1);
  source = configLines.join('\n');
  source = replaceOnce(source, '"SERVER_NAME": "OpenRP | Union District"',
    '"SERVER_NAME": "NEXUS RP | Union District"', 'NEXUS server name');
  return replaceOnce(source, '"ALLOWED_ORIGINS": "https://openrp.dev,https://www.openrp.dev"',
    '"ALLOWED_ORIGINS": ""', 'clear upstream allowed-origin list');
});
await patch('client/style.css', (source) => source + styleAppend);
console.log('Prepared OpenRP source for NEXUS RP guest-only mobile play.');
