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
  "const maxPixelRatio=Math.min(devicePixelRatio,nexusMobileMode?.75:1.5),resolution=createAdaptiveResolution({max:maxPixelRatio,min:Math.min(maxPixelRatio,nexusMobileMode?.5:.75),target:nexusMobileMode?34:18,relax:nexusMobileMode?30:13});",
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

// Keep Android responsive on the account screen: the city simulation and
// renderer do no per-frame work until the player has successfully entered.
// Once driving, cap mobile rendering at about 30 FPS while keeping touch input responsive.
// A tap on Start during the final city-loading phase should be queued, not silently ignored.
replaceExactly(
  "let data,world,car,startPoint,roofIndex,surfaceIndex,aerialIndex,ready=false,started=false,paused=false,mapOpen=false;",
  "let data,world,car,startPoint,roofIndex,surfaceIndex,aerialIndex,ready=false,started=false,paused=false,mapOpen=false,startRequested=false;",
  "mobile queued start state"
);
replaceExactly(
  "function start(){if(!ready)return;if(previewing){startAfterPreview=true;return;}",
  "function start(){if(!ready){startRequested=true;toast('City is still loading…');return;}if(previewing){startAfterPreview=true;return;}",
  "mobile queued start action"
);
replaceExactly(
  "ready=true;carGroup.visible=true;marker.visible=true;loadingScreen.ready(startPoint.name);",
  "ready=true;carGroup.visible=true;marker.visible=true;loadingScreen.ready(startPoint.name);if(startRequested){startRequested=false;start();}",
  "mobile resume queued start"
);

replaceExactly(
  "function frame(now){",
  "let nexusMobileFrameTimestamp=0;\nfunction frame(now){",
  "mobile idle-frame gate"
);
replaceExactly(
  "if(!fixedCall){requestAnimationFrame(frame);if(FIXED){fixedNow=now;if(cinematic?.phase==='play')return;}} /* ?fixed: while a shot plays, only the capture script advances the world */frameNow=now;",
  "if(!fixedCall){requestAnimationFrame(frame);if(FIXED){fixedNow=now;if(cinematic?.phase==='play')return;}} /* ?fixed: while a shot plays, only the capture script advances the world */\n if(nexusMobileMode&&!started){lastTime=now;return;}\n if(nexusMobileMode&&!fixedCall&&now-nexusMobileFrameTimestamp<33)return;\n nexusMobileFrameTimestamp=now;frameNow=now;",
  "mobile idle and 30 FPS frame gate"
);

await writeFile(path, source);
console.log("Applied NEXUS RP mobile performance preset to the Worldhood client.");
