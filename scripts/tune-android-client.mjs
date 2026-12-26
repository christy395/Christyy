import { readFile, writeFile } from "node:fs/promises";

const path = process.argv[2];
if (!path) throw new Error("Pass the Worldhood src/main.js path.");
let source = await readFile(path, "utf8");

function replaceExactly(before, after, label) {
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(label + ": expected one source match, found " + count);
  source = source.replace(before, after);
}

replaceExactly(
  "const renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance'});",
  "const isNexusAndroid=/NEXUSRP-Android/i.test(navigator.userAgent);\nconst renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:!isNexusAndroid,powerPreference:'high-performance'});",
  "Android WebGL renderer"
);
replaceExactly(
  "const maxPixelRatio=Math.min(devicePixelRatio,1.5),resolution=createAdaptiveResolution({max:maxPixelRatio,min:Math.min(maxPixelRatio,.85)});",
  "const maxPixelRatio=Math.min(devicePixelRatio,isNexusAndroid ? 1 : 1.5),resolution=createAdaptiveResolution({max:maxPixelRatio,min:Math.min(maxPixelRatio,isNexusAndroid ? .6 : .85),target:isNexusAndroid ? 34 : 18,relax:isNexusAndroid ? 26 : 13});",
  "Android adaptive resolution"
);
replaceExactly(
  "sun.shadow.mapSize.set(2048,2048);",
  "sun.shadow.mapSize.set(isNexusAndroid ? 1024 : 2048,isNexusAndroid ? 1024 : 2048);",
  "Android shadow quality"
);
replaceExactly(
  "let post=null;try{post=createPostPipeline(renderer);}catch(e){console.warn('Post pipeline unavailable, rendering directly:',e);}",
  "let post=null;if(!isNexusAndroid){try{post=createPostPipeline(renderer);}catch(e){console.warn('Post pipeline unavailable, rendering directly:',e);}}",
  "Android post-processing"
);
replaceExactly(
  "{const q=new URLSearchParams(location.search).get('quality'),n=q==='low'?9:+q||0;for(let i=0;i<n;i++)governor.update(99,{atMin:true,smoothed:99});}",
  "{const q=new URLSearchParams(location.search).get('quality'),n=isNexusAndroid?9:q==='low'?9:+q||0;for(let i=0;i<n;i++)governor.update(99,{atMin:true,smoothed:99});}",
  "Android low-detail preset"
);

await writeFile(path, source);
console.log("Applied Android 3D performance preset to Worldhood client.");
