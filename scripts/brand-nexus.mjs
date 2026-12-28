import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.argv[2] || 'worldhood');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const write = (path, value) => writeFileSync(resolve(root, path), value);

function replaceRequired(source, from, to, label) {
  if (source.includes(to)) return source;
  if (!source.includes(from)) throw new Error(`Could not find expected upstream marker: ${label}`);
  return source.replaceAll(from, to);
}

let html = read('index.html');
html = replaceRequired(html, '<title>worldhood — Explore the world</title>', '<title>NEXUS RP — Live the city</title>', 'page title');
html = replaceRequired(html, '<meta name="theme-color" content="#f3f0e9" />', '<meta name="theme-color" content="#08131b" />\n    <link rel="manifest" href="/manifest.webmanifest" />\n    <link rel="icon" type="image/svg+xml" href="/nexus-icon.svg" />\n    <meta name="mobile-web-app-capable" content="yes" />\n    <meta name="apple-mobile-web-app-capable" content="yes" />\n    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />', 'PWA metadata');
html = replaceRequired(html, 'Explore the world, and build your own corner of it. An open-source city playground to drive, walk, cycle and explore.', 'NEXUS RP — explore a detailed 3D city in this early standalone game preview.', 'description');
html = html.replaceAll('<meta property="og:site_name" content="worldhood" />', '<meta property="og:site_name" content="NEXUS RP" />');
html = html.replaceAll('<meta property="og:title" content="worldhood" />', '<meta property="og:title" content="NEXUS RP" />');
html = html.replaceAll('<meta property="og:description" content="check out some hoods, then build your own." />', '<meta property="og:description" content="NEXUS RP — live the city." />');
html = html.replaceAll('aria-label="worldhood home"', 'aria-label="NEXUS RP home"');
html = html.replaceAll('<span class="brand-name">worldhood</span>', '<span class="brand-name">NEXUS RP</span><span class="brand-light">ROLEPLAY CITY</span>');
html = replaceRequired(html, '<p class="boot-tagline">check out some hoods,<br />then build your own.</p>', '<p class="boot-tagline">YOUR CITY.<br />YOUR STORY.</p>', 'boot tagline');
html = html.replaceAll('Angled 3D driving view of Helsinki city centre', 'NEXUS RP 3D city preview');
html = html.replaceAll('<span id="start-label">Let’s explore</span>', '<span id="start-label">Enter the city</span>');
// Remove upstream analytics from this derivative; gameplay does not depend on it.
html = html.replaceAll('<script defer src="https://morning-report.literate.workers.dev/a.js" data-site="worldhood.org"></script>', '');
const androidDownloadCta = '<a id="nexus-apk-cta" href="/download.html" style="position:fixed;z-index:9999;top:14px;right:14px;padding:12px 16px;border-radius:12px;background:linear-gradient(120deg,#8066ef,#6048c6);color:#fff;font:800 12px/1.2 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.06em;text-decoration:none;box-shadow:0 6px 20px rgba(0,0,0,.3)">DOWNLOAD ANDROID APK</a>';
if (!html.includes('id="nexus-apk-cta"')) {
  html = replaceRequired(html, '</body>', androidDownloadCta + '\n</body>', 'Android APK download link');
}
write('index.html', html);

// The APK loads the About route through the same local asset loader.
// Keep it inside the published game package and clearly branded as NEXUS RP.
let about = read('public/about/index.html');
about = about.replaceAll('<title>About — worldhood</title>', '<title>About — NEXUS RP</title>');
about = about.replaceAll('content="Explore real cities on foot, by car, bicycle or scooter, and help build your own corner of the world."',
  'content="Learn about NEXUS RP, its 3D city foundation and current beta features."');
about = about.replaceAll('<meta name="theme-color" content="#f3f0e9">', '<meta name="theme-color" content="#08131b">');
about = about.replaceAll('<meta property="og:site_name" content="Worldhood">', '<meta property="og:site_name" content="NEXUS RP">');
about = about.replaceAll('<meta property="og:title" content="About Worldhood">', '<meta property="og:title" content="About NEXUS RP">');
about = about.replaceAll('<meta property="og:description" content="check out some hoods, then build your own.">',
  '<meta property="og:description" content="NEXUS RP — your city, your story.">');
about = about.replaceAll('<meta property="og:url" content="https://worldhood.org/about/">',
  '<meta property="og:url" content="https://nexus-rp.pages.dev/about/">');
about = about.replaceAll('<script defer src="https://morning-report.literate.workers.dev/a.js" data-site="worldhood.org"></script>', '');
const aboutBodyStart = about.indexOf('<body>');
const aboutBodyEnd = about.lastIndexOf('</body>');
if (aboutBodyStart < 0 || aboutBodyEnd < aboutBodyStart) throw new Error('Could not find the About page body.');
const nexusAboutBody = "<body>\n" +
  "<main>\n" +
  ' <a class="brand" href="/"><img src="/favicon.svg" width="38" height="38" alt="">NEXUS RP</a>\n' +
  ' <h1>Your city. Your story.</h1>\n' +
  ' <p class="lead"><strong>Welcome to NEXUS RP, an experimental 3D roleplay game for Android and the web.</strong></p>\n' +
  ' <p>Explore the city, drive or walk through its streets, create a character and discover the roleplay systems as they develop.</p>\n' +
  ' <div class="cta"><a class="primary" href="/">Enter the city</a><a class="secondary" href="/download.html">Android download</a></div>\n' +
  ' <h2>About the game</h2>\n' +
  ' <p>NEXUS RP combines a browser-based 3D city with account onboarding, saved characters, shared player presence, city chat and starter roleplay activities. The online experience is in beta and features are still being developed.</p>\n' +
  ' <h2>Open-source foundation</h2>\n' +
  ' <p>The 3D city foundation uses the open-source <a href="https://github.com/worldhood/worldhood">Worldhood project</a>. NEXUS RP adds its own game identity, Android app, account services and roleplay systems. Third-party software and asset credits are available in the <a href="/THIRD_PARTY_LICENSES.txt">open-source notices</a>.</p>\n' +
  ' <footer>NEXUS RP · YOUR CITY. YOUR STORY.</footer>\n' +
  "</main>\n</body>";
about = about.slice(0, aboutBodyStart) + nexusAboutBody + about.slice(aboutBodyEnd + '</body>'.length);
write('public/about/index.html', about);

// Keep the heavy city simulation paused while players use the account screen.
// The online client starts the city only after a player is signed in.
let loading = read('src/loading-screen.js');
loading = replaceRequired(loading,
  "ready(title='Olympia Terminal'){if(failed())return;root.classList.add('ready');root.setAttribute('aria-busy','false');el('boot-title').textContent=title;el('boot-loader').hidden=true;el('boot-launch').hidden=false;el('start-btn').disabled=false;},",
  "ready(title='Olympia Terminal'){if(failed())return;root.classList.add('ready');root.setAttribute('aria-busy','false');el('boot-title').textContent=title;el('boot-loader').hidden=true;el('boot-launch').hidden=false;el('start-btn').disabled=false;try{if(window.NEXUSAndroid?.isEmbeddedApp?.())window.dispatchEvent(new Event('nexus-game-ready'));}catch{}},\n  starting(){if(failed())return;el('boot-title').textContent='Loading city…';el('boot-launch').hidden=true;el('boot-loader').hidden=false;el('load-percent').hidden=true;root.querySelector('[role=\"progressbar\"]').hidden=true;el('start-btn').disabled=true;},",
  "ready(title='Olympia Terminal'){if(failed())return;root.classList.add('ready');root.setAttribute('aria-busy','false');el('boot-title').textContent=title;el('boot-loader').hidden=true;el('boot-launch').hidden=false;el('start-btn').disabled=false;try{if(window.NEXUSAndroid?.isEmbeddedApp?.())window.dispatchEvent(new Event('nexus-game-ready'));}catch{}},",
  'automatic city entry in the embedded Android app');
write('src/loading-screen.js', loading);

let brand = read('src/worldhood-brand.js');
brand = brand.replaceAll('worldhood — ${name}', 'NEXUS RP — ${name}');
brand = brand.replaceAll('worldhood · ${city.name}', 'NEXUS RP · ${city.name}');
brand = brand.replaceAll('You’re exploring ${city.name}', 'NEXUS RP · ${city.name}');
brand = brand.replace('name:city.name});', 'name:city.name,accent:"#10cbd4"});');
write('src/worldhood-brand.js', brand);

let main = read('src/main.js');
main = replaceRequired(main,
  "const renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance'});",
  "const nexusMobileMode=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||matchMedia('(max-width: 760px)').matches;\nconst renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:!nexusMobileMode,powerPreference:nexusMobileMode?'default':'high-performance'});",
  'mobile-safe WebGL renderer');
main = replaceRequired(main,
  "const maxPixelRatio=Math.min(devicePixelRatio,1.5),resolution=createAdaptiveResolution({max:maxPixelRatio,min:Math.min(maxPixelRatio,.85)});",
  "const maxPixelRatio=Math.min(devicePixelRatio,nexusMobileMode?1:1.5),resolution=createAdaptiveResolution({max:maxPixelRatio,min:Math.min(maxPixelRatio,.75)});",
  'mobile render resolution cap');
main = replaceRequired(main,
  'renderer.shadowMap.enabled=true;',
  'renderer.shadowMap.enabled=!nexusMobileMode;',
  'mobile shadow-map reduction');
main = replaceRequired(main,
  "let post=null;try{post=createPostPipeline(renderer);}catch(e){console.warn('Post pipeline unavailable, rendering directly:',e);}",
  "let post=null;try{post=createPostPipeline(renderer);}catch(e){console.warn('Post pipeline unavailable, rendering directly:',e);}\nif(nexusMobileMode&&post){post.options.ao=false;post.options.bloom=false;}",
  'mobile post-processing reduction');
main = replaceRequired(main,
  "import {PERIOD as PERSON_PERIOD,personLook,flushPeople,loadDogModel,setDogModel,drawLooseDog} from './person-model.js';",
  "import {PERIOD as PERSON_PERIOD,personLook,flushPeople,loadDogModel,setDogModel,drawLooseDog,createPersonBatch} from './person-model.js';",
  'Family Registrar person model');
if (!main.includes("import './nexus-brand.css';")) {
  main += "\nimport './nexus-brand.css';\n";
}
main = replaceRequired(main, "import {updateWorldhoodBrand} from './worldhood-brand.js';", "import {updateWorldhoodBrand} from './worldhood-brand.js';\nimport {createNexusOnline} from './nexus-online.js';", 'online client import');
main = replaceRequired(main, 'const scene=new THREE.Scene();', 'const scene=new THREE.Scene();\nconst nexusOnline=createNexusOnline({scene,getActor:()=>travel?.actor||car,getMode:()=>travel?.mode||\'car\'});', 'online client initialization');
main = replaceRequired(main,
  "const nexusOnline=createNexusOnline({scene,getActor:()=>travel?.actor||car,getMode:()=>travel?.mode||'car'});",
  "const nexusOnline=createNexusOnline({scene,getActor:()=>travel?.actor||car,getMode:()=>travel?.mode||'car'});\nconst familyRegistrarNpc={id:'nexus-family-registrar',name:'Family Registrar',x:78.5,z:61.5,heading:Math.PI/2,speed:0,walking:false,talkable:true,visible:true,pose:'idle',gaitWalk:0,gaitRun:0,gaitPhase:0};\nconst familyRegistrarLook=personLook(20261226,{shirt:'#263c4b',trousers:'#202a31',hair:'#241f1b',coat:.72,outer:'coat',accessory:null,phoneWalk:false,age:'adult'});\nconst familyRegistrarBatch=createPersonBatch(1,{name:'NEXUS RP Family Registrar',castShadow:false});\nscene.add(familyRegistrarBatch.group);",
  'Government House Family Registrar NPC');
main = replaceRequired(main, 'if(!skipRender){if(post)post.render(scene,camera);else renderer.render(scene,camera);}', 'nexusOnline.update(dt,{active:started&&!paused&&!mapOpen&&!!travel,actor:travel?.actor||car,mode:travel?.mode||\'car\',running:!!travel?.sprint});\n  if(!skipRender){if(post)post.render(scene,camera);else renderer.render(scene,camera);}', 'online client frame update');
main = replaceRequired(main,
  "const nearbyPeople=()=>[...(mobility?.people||[]),...detailPeople,...(marketShopRenderer?.vendors||[])];",
  "const nearbyPeople=()=>[...(mobility?.people||[]),...detailPeople,...(marketShopRenderer?.vendors||[]),...(city?.id==='helsinki'?[familyRegistrarNpc]:[])];",
  'Family Registrar interaction target');
main = replaceRequired(main,
  " const result=peopleInteraction.interact(car,nearbyPeople(),{enabled:true});",
  " if(city?.id==='helsinki'&&Math.hypot(car.x-familyRegistrarNpc.x,car.z-familyRegistrarNpc.z)<=2.9){peopleInteraction?.close();marketShop?.close();nexusOnline.openFamilies(true);return true;}\n const result=peopleInteraction.interact(car,nearbyPeople(),{enabled:true});",
  'Family Registrar interaction action');
main = replaceRequired(main,
  "flushPeople(scene); // every crowd's instances into the shared person batches (person-model.js)",
  "flushPeople(scene); // every crowd's instances into the shared person batches (person-model.js)\n  familyRegistrarBatch.group.visible=city?.id==='helsinki';\n  if(familyRegistrarBatch.group.visible){familyRegistrarBatch.begin(car);familyRegistrarBatch.draw(familyRegistrarNpc,familyRegistrarLook,familyRegistrarNpc);familyRegistrarBatch.end();}",
  'Family Registrar rendering');
write('src/main.js', main);
let interactionUi = read('src/people-interaction-ui.js');
interactionUi = replaceRequired(interactionUi,
  "const invitation=state.person?.vendor?'Talk to seller':'Say hello';",
  "const invitation=state.person?.id==='nexus-family-registrar'?'Talk to Family Registrar':state.person?.vendor?'Talk to seller':'Say hello';",
  'Family Registrar interaction label');
write('src/people-interaction-ui.js', interactionUi);

const css = `
/* NEXUS RP identity layer — leaves the upstream city rendering untouched. */
.wordmark {
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  font-weight: 800;
  letter-spacing: .035em;
}
.wordmark .brand-name { color: #101a2a; }
.brand-light {
  display: block;
  margin-top: 3px;
  color: #087f91;
  font: 700 9px/1.2 Inter, ui-sans-serif, system-ui, sans-serif;
  letter-spacing: .19em;
}
.boot-tagline {
  color: #0b8793;
  font-weight: 700;
  letter-spacing: .09em;
}
@media (max-width: 700px) {
  .brand-light { font-size: 8px; letter-spacing: .16em; }
}
` + `
/* NEXUS RP mobile touch controls: compact, high-contrast surfaces with no backdrop blur. */
@media(pointer:coarse){
 body.mobile-controls-ready .topbar .wordmark{
  background:rgba(13,17,35,.94)!important;color:#f6f3ff!important;
  border:1px solid rgba(177,158,255,.32)!important;border-radius:11px!important;
  box-shadow:0 5px 15px rgba(0,0,0,.22)!important;
 }
 body.mobile-controls-ready .topbar .wordmark .brand-name{color:#fff!important}
 body.mobile-controls-ready .topbar .wordmark .brand-light{color:#b8a7ff!important}
 body.mobile-controls-ready.driving #touch-aux #touch-menu{
  background:rgba(17,21,43,.96)!important;color:#f7f3ff!important;
  border:1px solid rgba(177,158,255,.42)!important;border-radius:12px!important;
  box-shadow:0 5px 15px rgba(0,0,0,.25)!important;
 }
 body.mobile-controls-ready #touch-controls :is(button,.mobile-steer){
  color:#f4f0ff!important;background:rgba(18,23,48,.94)!important;
  border:1px solid rgba(180,162,255,.38)!important;
  box-shadow:0 5px 16px rgba(0,0,0,.28)!important;
 }
 body.mobile-controls-ready #touch-controls .mobile-steer{
  border-radius:19px!important;background:rgba(17,22,45,.86)!important;
 }
 body.mobile-controls-ready #touch-controls .mobile-steer-track{background:rgba(190,175,255,.28)!important}
 body.mobile-controls-ready #touch-controls .mobile-steer-thumb{
  background:linear-gradient(145deg,#8b72f3,#5944b8)!important;
  border:1px solid rgba(220,210,255,.62)!important;
  box-shadow:0 3px 10px rgba(0,0,0,.35)!important;
 }
 body.mobile-controls-ready #touch-controls .mobile-steer-thumb i{background:#f7f3ff!important}
 body.mobile-controls-ready #touch-controls .mobile-steer-label{color:#d9d1ff!important}
 body.mobile-controls-ready #touch-controls .mobile-steer-arrow{color:#c0b4fa!important}
 body.mobile-controls-ready #touch-controls .mobile-pedal{
  border-radius:16px!important;background:rgba(19,24,50,.96)!important;
  color:#f5f1ff!important;border:1px solid rgba(176,158,255,.44)!important;
  font-weight:800!important;
 }
 body.mobile-controls-ready #touch-controls .mobile-go{
  background:linear-gradient(145deg,#8268ed,#5c45c0)!important;
  color:#fff!important;border-color:rgba(213,199,255,.72)!important;
 }
 body.mobile-controls-ready #touch-controls button:is(:active,.pressed){
  background:#7860df!important;color:#fff!important;border-color:#c2b3ff!important;
 }
 body.mobile-controls-ready #app .dashboard .speedometer{
  background:rgba(17,22,45,.94)!important;color:#fff!important;
  border:1px solid rgba(177,158,255,.38)!important;border-radius:11px!important;
  box-shadow:0 4px 13px rgba(0,0,0,.25)!important;
 }
 body.mobile-controls-ready #app #speed{color:#fff!important}
 body.mobile-controls-ready #app .speed-unit{color:#b9b1dd!important}
 body.mobile-controls-ready #mobile-menu{
  background:#11162d!important;color:#f4f1ff!important;
  border-color:rgba(177,158,255,.34)!important;
  box-shadow:0 -12px 36px rgba(0,0,0,.45)!important;
 }
 body.mobile-controls-ready #mobile-menu::backdrop{
  background:rgba(4,7,18,.72)!important;backdrop-filter:none!important;
 }
 body.mobile-controls-ready .mobile-menu-head h2{color:#fff!important}
 body.mobile-controls-ready .mobile-menu-status,
 body.mobile-controls-ready #mobile-steering-note{color:#a8a6c8!important}
 body.mobile-controls-ready .mobile-menu-actions button{
  background:#1c2241!important;color:#f4f1ff!important;
  border:1px solid rgba(177,158,255,.22)!important;border-radius:10px!important;
 }
 body.mobile-controls-ready .mobile-menu-actions small{color:#a6a4c6!important}
 body.mobile-controls-ready .mobile-menu-close{
  border-color:rgba(177,158,255,.28)!important;background:#202645!important;color:#fff!important;
 }
 body.mobile-controls-ready .mobile-steering-options legend{color:#d9d1fb!important}
 body.mobile-controls-ready .mobile-steering-options button{
  background:#1c2241!important;color:#d9d6ef!important;
  border-color:rgba(177,158,255,.24)!important;border-radius:8px!important;
 }
 body.mobile-controls-ready .mobile-steering-options button[aria-pressed=true]{
  background:#735bd7!important;color:#fff!important;border-color:#ae9aff!important;
 }
 body.mobile-controls-ready .mobile-menu-secondary button{color:#bcb4e9!important}
 body.mobile-controls-ready .mobile-menu-resume{
  background:linear-gradient(120deg,#8066ef,#6048c6)!important;
  color:#fff!important;border-radius:10px!important;
 }
}
/* Keep the profile/menu chip clear of the top-right touch-menu and the driving pedals. */
@media(max-width:760px){
 .nexus-hud{
  top:calc(max(8px,env(safe-area-inset-top)) + 54px)!important;
  left:max(8px,env(safe-area-inset-left))!important;
  right:auto!important;
  width:min(235px,calc(100vw - 16px))!important;
 }
}
@media(prefers-reduced-motion:reduce){
 .nexus-hud,.nexus-hud button,.nexus-auth-card button{transition:none!important}
}
`;
const bootUiCss = `
/* Matching NEXUS RP startup panel. The game canvas remains visible behind it. */
#intro.boot-screen{
 --display:Inter,ui-sans-serif,system-ui,sans-serif;
 --ui:Inter,ui-sans-serif,system-ui,sans-serif;
 --muted:#aaa6c8;--soft:rgba(177,158,255,.12);
 background:rgba(15,19,40,.96)!important;color:#f4f1ff!important;
 border:1px solid rgba(177,158,255,.32)!important;border-radius:16px!important;
 box-shadow:0 18px 48px rgba(0,0,0,.38)!important;
}
#intro.boot-screen .boot-brand{
 font:900 23px/1 Inter,ui-sans-serif,system-ui,sans-serif!important;
 letter-spacing:.08em!important;color:#fff!important;
}
#intro.boot-screen .boot-brand .brand-icon{
 background:linear-gradient(145deg,#8066ef,#5943b9)!important;
 border-radius:10px!important;
}
#intro.boot-screen .boot-tagline{
 font:850 clamp(25px,4vw,34px)/1.08 Inter,ui-sans-serif,system-ui,sans-serif!important;
 letter-spacing:-.045em!important;color:#f7f4ff!important;
}
#intro.boot-screen .boot-era{color:#aaa6c8!important}
#intro.boot-screen #boot-title{color:#fff!important;font:800 19px/1.3 Inter,ui-sans-serif,system-ui,sans-serif!important}
#intro.boot-screen .boot-place-label{color:#b7a9ee!important}
#intro.boot-screen .start-picker{background:#1c2241!important;border:1px solid rgba(177,158,255,.25)!important;border-radius:9px!important}
#intro.boot-screen .start-arrow{color:#e8e2ff!important}
#intro.boot-screen .start-arrow:active{background:rgba(177,158,255,.2)!important}
#intro .boot-progress-heading{color:#b5b2d0!important}
#intro .load-progress{background:#34395b!important;border-radius:8px!important}
#intro #load-fill{background:linear-gradient(90deg,#7055dc,#b39fff)!important;border-radius:8px!important}
#intro .primary-btn{background:linear-gradient(120deg,#8066ef,#6048c6)!important;color:#fff!important;border:1px solid rgba(216,205,255,.45)!important;border-radius:10px!important;font:800 14px Inter,ui-sans-serif,system-ui,sans-serif!important}
#intro .primary-btn:hover{background:linear-gradient(120deg,#927bf7,#735ce0)!important}
#intro .boot-enter,#intro .boot-help summary,#intro .boot-controls,#intro .boot-touch{color:#aaa6c8!important}
#intro .boot-help summary{color:#e4e0f6!important}
#intro .boot-footer{border-color:rgba(177,158,255,.2)!important;color:#aaa6c8!important}
#intro .boot-footer a{color:#e1dcfa!important}
#intro kbd{background:#252b4a!important;color:#f4f1ff!important;border-color:#464a6d!important}
@media(max-width:700px){
 #intro.boot-screen{background:rgba(15,19,40,.97)!important;border-radius:15px!important}
 #intro.boot-screen .boot-brand{font-size:20px!important}
 #intro.boot-screen .boot-tagline{font-size:27px!important;line-height:1.08!important}
}
`;
write('src/nexus-brand.css', css.trimStart() + "\n" + bootUiCss);

console.log('NEXUS RP branding applied to', root);
