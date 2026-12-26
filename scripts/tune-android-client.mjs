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
  "const maxPixelRatio=Math.min(devicePixelRatio,nexusMobileMode?1:1.5),resolution=createAdaptiveResolution({max:maxPixelRatio,min:Math.min(maxPixelRatio,nexusMobileMode?.6:.75),target:nexusMobileMode?34:18,relax:nexusMobileMode?26:13});",
  "mobile adaptive resolution"
);
replaceExactly(
  "sun.shadow.mapSize.set(2048,2048);",
  "sun.shadow.mapSize.set(nexusMobileMode?1024:2048,nexusMobileMode?1024:2048);",
  "mobile shadow quality"
);
replaceExactly(
  "let post=null;try{post=createPostPipeline(renderer);}catch(e){console.warn('Post pipeline unavailable, rendering directly:',e);}\\nif(nexusMobileMode&&post){post.options.ao=false;post.options.bloom=false;}",
  "let post=null;if(!nexusMobileMode){try{post=createPostPipeline(renderer);}catch(e){console.warn('Post pipeline unavailable, rendering directly:',e);}}",
  "mobile post-processing"
);
replaceExactly(
  "{const q=new URLSearchParams(location.search).get('quality'),n=q==='low'?9:+q||0;for(let i=0;i<n;i++)governor.update(99,{atMin:true,smoothed:99});}",
  "{const q=new URLSearchParams(location.search).get('quality'),n=nexusMobileMode?9:q==='low'?9:+q||0;for(let i=0;i<n;i++)governor.update(99,{atMin:true,smoothed:99});}",
  "mobile low-detail preset"
);

await writeFile(path, source);
console.log("Applied NEXUS RP mobile performance preset to the Worldhood client.");
