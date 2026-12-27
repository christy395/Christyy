import { readFile, writeFile } from "node:fs/promises";

const path = process.argv[2];
if (!path) throw new Error("Pass the Worldhood src/main.js path.");
let source = await readFile(path, "utf8");

function replaceExactly(before, after, label) {
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(label + ": expected one source match, found " + count);
  source = source.replace(before, after);
}

// brand-nexus.mjs already installs the mobile-safe renderer, disables mobile
// shadow maps and detects Android/phone layouts. Tighten the resolution and
// skip the expensive post pipeline for mobile clients to reduce GPU/CPU load.
replaceExactly(
  "const maxPixelRatio=Math.min(devicePixelRatio,nexusMobileMode?1:1.5),resolution=createAdaptiveResolution({max:maxPixelRatio,min:Math.min(maxPixelRatio,.75)});",
  "const maxPixelRatio=Math.min(devicePixelRatio,nexusMobileMode?.6:1.5),resolution=createAdaptiveResolution({max:maxPixelRatio,min:Math.min(maxPixelRatio,nexusMobileMode?.4:.75),target:nexusMobileMode?38:18,relax:nexusMobileMode?34:13});",
  "mobile adaptive resolution"
);
replaceExactly(
  "sun.shadow.mapSize.set(2048,2048);",
  "sun.shadow.mapSize.set(nexusMobileMode?1024:2048,nexusMobileMode?1024:2048);",
  "mobile shadow quality"
);
replaceExactly(
  "let post=null;try{post=createPostPipeline(renderer);}catch(e){console.warn('Post pipeline unavailable, rendering directly:',e);}",
  "let post=null;if(!nexusMobileMode){try{post=createPostPipeline(renderer);}catch(e){console.warn('Post pipeline unavailable, rendering directly:',e);}}",

  "mobile post-processing"
);
replaceExactly(
  "{const q=new URLSearchParams(location.search).get('quality'),n=q==='low'?9:+q||0;for(let i=0;i<n;i++)governor.update(99,{atMin:true,smoothed:99});}",
  "{const q=new URLSearchParams(location.search).get('quality'),n=nexusMobileMode?9:q==='low'?9:+q||0;for(let i=0;i<n;i++)governor.update(99,{atMin:true,smoothed:99});}",
  "mobile low-detail preset"
);

// Keep Android responsive on the account and idle screens. The upload queue
// must still drain while startup or a start-location preview is waiting on GPU
// uploads; skipping it here deadlocks the loading screen before the player can start.
// Once driving, cap mobile rendering at about 30 FPS while keeping touch input responsive.
// A tap on Start during the final city-loading phase should be queued, not silently ignored.
replaceExactly(
  "let data,world,car,startPoint,roofIndex,surfaceIndex,aerialIndex,ready=false,started=false,paused=false,mapOpen=false;",
  "let data,world,car,startPoint,roofIndex,surfaceIndex,aerialIndex,ready=false,started=false,paused=false,mapOpen=false,startRequested=false,startInProgress=false,nexusStartTapAt=0,nexusFirstStartedFrame=false,nexusStartActionMs=0;",
  "mobile queued start state"
);
replaceExactly(
  "function start(){if(!ready)return;if(previewing){startAfterPreview=true;return;}if(!sound&&!CINEMATIC&&city?.id?.startsWith('copenhagen')){let on=true;try{on=localStorage.getItem('cph-sound')!=='0';}catch{}if(on)$('sound-btn').click();}started=true;setTimeout(()=>prefetchOtherEra(),20000);paused=false;document.body.classList.add('driving');loadingScreen.enter();carGroup.visible=true;marker.visible=false;toast(touchScreen?'Slide to steer · Hold Go to move · Menu for the map and settings':'WASD or arrow keys to drive · Space to handbrake');$('world').focus();}",
  "function start(){if(!ready){startRequested=true;toast('City is still loading…');return;}if(startInProgress||started)return;if(previewing){startAfterPreview=true;return;}startInProgress=true;nexusStartTapAt=performance.now();nexusFirstStartedFrame=false;window.__nexusStartTapAt=nexusStartTapAt;loadingScreen.starting();requestAnimationFrame(()=>{if(started||!ready){startInProgress=false;return;}if(!sound&&!CINEMATIC&&city?.id?.startsWith('copenhagen')){let on=true;try{on=localStorage.getItem('cph-sound')!=='0';}catch{}if(on)$('sound-btn').click();}started=true;setTimeout(()=>prefetchOtherEra(),20000);paused=false;document.body.classList.add('driving');loadingScreen.enter();carGroup.visible=true;marker.visible=false;toast(touchScreen?'Slide to steer · Hold Go to move · Menu for the map and settings':'WASD or arrow keys to drive · Space to handbrake');$('world').focus();nexusStartActionMs=performance.now()-nexusStartTapAt;startInProgress=false;});}",
  "mobile queued start action"
);
replaceExactly(
  "ready=true;carGroup.visible=true;marker.visible=true;loadingScreen.ready(startPoint.name);",
  "ready=true;carGroup.visible=true;marker.visible=true;loadingScreen.ready(startPoint.name);if(startRequested){startRequested=false;start();}",
  "mobile resume queued start"
);

replaceExactly(
  "function frame(now){",
  "const NEXUS_MOBILE_FRAME_INTERVAL=1000/30;let nexusMobileNextFrameAt=0;\nfunction frame(now){",
  "mobile idle-frame gate"
);
replaceExactly(
  "if(!fixedCall){requestAnimationFrame(frame);if(FIXED){fixedNow=now;if(cinematic?.phase==='play')return;}} /* ?fixed: while a shot plays, only the capture script advances the world */frameNow=now;",
  "if(!fixedCall){requestAnimationFrame(frame);if(FIXED){fixedNow=now;if(cinematic?.phase==='play')return;}} /* ?fixed: while a shot plays, only the capture script advances the world */\n if(nexusMobileMode&&!started){uploads.step();lastTime=now;nexusMobileNextFrameAt=0;return;}\n if(nexusMobileMode&&!fixedCall){if(!nexusMobileNextFrameAt)nexusMobileNextFrameAt=now;if(now+.5<nexusMobileNextFrameAt)return;const late=Math.max(0,now-nexusMobileNextFrameAt);nexusMobileNextFrameAt+=(Math.floor(late/NEXUS_MOBILE_FRAME_INTERVAL)+1)*NEXUS_MOBILE_FRAME_INTERVAL;}frameNow=now;",
  "mobile idle and 30 FPS frame gate"
);

replaceExactly(
  "await Promise.race([renderer.compileAsync(scene,camera).catch(()=>{}),new Promise(r=>setTimeout(r,6000))]);for(const o of shown)o.visible=false;",
  "await Promise.race([renderer.compileAsync(scene,camera).catch(e=>console.warn('Shader warm-up compile failed:',e)),new Promise(r=>setTimeout(r,6000))]);try{renderer.render(scene,camera);}catch(e){console.warn('Hidden scene warm-up render failed:',e);}for(const o of shown)o.visible=false;",
  "mobile hidden scene warm-up render"
);

replaceExactly(
  "if(!skipRender){if(post)post.render(scene,camera);else renderer.render(scene,camera);} /* ?fixed: __cineFrame(n,false) steps the world without drawing (scripts/cine-check) */\n const cpu2=performance.now();lastCpuMs=cpu2-cpu0;",
  "const nexusRenderStartedAt=performance.now();if(!skipRender){if(post)post.render(scene,camera);else renderer.render(scene,camera);} /* ?fixed: __cineFrame(n,false) steps the world without drawing (scripts/cine-check) */\n const cpu2=performance.now();if(nexusMobileMode&&started&&!nexusFirstStartedFrame){nexusFirstStartedFrame=true;const firstFrameRenderMs=cpu2-nexusRenderStartedAt;const tapToFirstFrameMs=nexusStartTapAt?cpu2-nexusStartTapAt:null;const perf={startActionMs:nexusStartActionMs,firstFrameRenderMs,tapToFirstFrameMs};window.__nexusPerf=perf;console.info('[NEXUS RP] start/first-frame timing',perf);}lastCpuMs=cpu2-cpu0;",
  "mobile first-frame timing"
);


// NEXUS RP mobile crowd budget: keep the Helsinki city active without simulating
// the desktop population on entry-level Android hardware.
replaceExactly(
  "mobility=helsinki?new Mobility(correctHarbourLanes(mobilityData),world,{stationCars:16,corridorCars:HARBOUR_CORRIDOR_CARS,corridor:harbourCorridor(world.roads)}):new Mobility(mobilityData,world,city.era===1760?{cars:20,people:320,walkSpawn:130,walkRecycle:220}:city.id==='copenhagen'?{cars:72,people:300,walkSpawn:130,walkRecycle:220}:undefined /* Copenhagen: walkers kept close, so streets in view are not empty */);",
  "mobility=helsinki?new Mobility(correctHarbourLanes(mobilityData),world,touchScreen?{cars:20,people:36,stationCars:5,corridorCars:8,corridor:harbourCorridor(world.roads)}:{stationCars:16,corridorCars:HARBOUR_CORRIDOR_CARS,corridor:harbourCorridor(world.roads)}):new Mobility(mobilityData,world,city.era===1760?{cars:20,people:320,walkSpawn:130,walkRecycle:220}:city.id==='copenhagen'?{cars:72,people:300,walkSpawn:130,walkRecycle:220}:undefined /* Copenhagen: walkers kept close, so streets in view are not empty */);",
  "mobile Helsinki traffic and pedestrian budget"
);
replaceExactly(
  "cyclists=city.id==='copenhagen'?new CityCyclists(mobility.roads,world,64):new Cyclists(data);",
  "cyclists=city.id==='copenhagen'?new CityCyclists(mobility.roads,world,64):new Cyclists(data,touchScreen?3:8);",
  "mobile cyclist count"
);
replaceExactly(
  "npcScooters=new ScooterRiders(mobility.walks,world,city.id.startsWith('copenhagen')?{count:0}:undefined);",
  "npcScooters=new ScooterRiders(mobility.walks,world,city.id.startsWith('copenhagen')?{count:0}:touchScreen?{count:2}:undefined);",
  "mobile scooter count"
);

await writeFile(path, source);
console.log("Applied NEXUS RP mobile performance preset to the Worldhood client.");
