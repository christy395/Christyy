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
write('index.html', html);

// The bundled Android app has already opened the game after login. Start the
// city automatically as soon as the Three.js scene reaches its ready state.
let loading = read('src/loading-screen.js');
loading = replaceRequired(loading,
  "ready(title='Olympia Terminal'){if(failed())return;root.classList.add('ready');root.setAttribute('aria-busy','false');el('boot-title').textContent=title;el('boot-loader').hidden=true;el('boot-launch').hidden=false;el('start-btn').disabled=false;},",
  "ready(title='Olympia Terminal'){if(failed())return;root.classList.add('ready');root.setAttribute('aria-busy','false');el('boot-title').textContent=title;el('boot-loader').hidden=true;el('boot-launch').hidden=false;el('start-btn').disabled=false;try{if(window.NEXUSAndroid?.isEmbeddedApp?.())requestAnimationFrame(()=>el('start-btn')?.click());}catch{}},",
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
`;
write('src/nexus-brand.css', css.trimStart());

console.log('NEXUS RP branding applied to', root);
