import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(process.argv[2] || "worldhood");
const read = (path) => readFile(resolve(root, path), "utf8");
const write = (path, value) => writeFile(resolve(root, path), value);

function replaceRequired(source, before, after, label) {
  if (source.includes(after)) return source;
  if (!source.includes(before)) throw new Error("Could not find upstream marker: " + label);
  return source.replace(before, after);
}

let main = await read("src/main.js");

// Retry temporary network/server errors while required city data is loading.
const jsonStart = main.indexOf("async function json(");
if (jsonStart < 0) throw new Error("Could not find the city JSON loader.");
const jsonEnd = main.indexOf("\n", jsonStart);
if (jsonEnd < 0) throw new Error("Could not find the end of the city JSON loader.");
const oldJson = main.slice(jsonStart, jsonEnd);
if (!oldJson.includes("fetchGameAsset(")) {
  const newJson = "async function fetchGameAsset(url,init){let lastError;for(let attempt=0;attempt<3;attempt++){try{const response=await fetch(url,init);if(response.ok||![408,425,429,500,502,503,504].includes(response.status))return response;lastError=new Error('Could not load '+url+' ('+response.status+')');}catch(error){lastError=error;}if(attempt<2)await new Promise(resolve=>setTimeout(resolve,450*(attempt+1)));}throw new Error('Network request failed for '+url+': '+(lastError?.message||'connection interrupted'));}\n" +
    "async function json(url,{cache='default'}={}){const r=await fetchGameAsset(url,{cache,headers:{Accept:'application/json'}});const missing=r.ok&&/text\\/html/i.test(r.headers.get('content-type')||'');if(!r.ok||missing)throw Object.assign(Error('Could not load '+url+' ('+(missing?404:r.status)+')'),{status:missing?404:r.status,url});return r.json();}";
  main = main.slice(0, jsonStart) + newJson + main.slice(jsonEnd);
}

const unpackLine = main.split("\n").find((line) => line.startsWith("async function unpack(url)"));
if (!unpackLine) throw new Error("Could not find the packed city-data loader.");
if (!unpackLine.includes("fetchGameAsset(url)")) {
  const updatedUnpack = unpackLine.replace("const r=await fetch(url)", "const r=await fetchGameAsset(url)");
  if (updatedUnpack === unpackLine) throw new Error("Could not patch the packed city-data request.");
  main = main.replace(unpackLine, updatedUnpack);
}

// Retry the essential Helsinki pavilion model if a transient request fails.
main = replaceRequired(
  main,
  "new GLTFLoader().loadAsync('/models/senate-pavilions.glb')",
  "(async()=>{let lastError;for(let attempt=0;attempt<3;attempt++){try{return await new GLTFLoader().loadAsync('/models/senate-pavilions.glb');}catch(error){lastError=error;if(attempt<2)await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));}}throw new Error('Could not load /models/senate-pavilions.glb: '+(lastError?.message||'browser asset request failed'));})()",
  "retry required Helsinki model"
);
await write("src/main.js", main);

let resilience = await read("src/game-resilience.js");
// Three.js/XHR may reject with a ProgressEvent instead of an Error.
resilience = replaceRequired(
  resilience,
  "const detail=String(error?.message||error||'Unknown error');",
  "const errorTarget=error?.target||error?.currentTarget||null;\n  const failedUrl=errorTarget?.responseURL||errorTarget?.currentSrc||errorTarget?.src||errorTarget?.href||'';\n  const eventType=typeof error?.type==='string'?error.type:'';\n  const responseStatus=Number(errorTarget?.status)||0;\n  const detail=String(error?.message||(eventType?'Browser '+eventType+' event'+(failedUrl?' while loading '+failedUrl:'')+(responseStatus?' (HTTP '+responseStatus+')':''):String(error||'Unknown error')));",
  "format browser event errors"
);
resilience = replaceRequired(
  resilience,
  "win.worldhoodFailure={kind,message:detail};",
  "win.worldhoodFailure={kind,message:detail,url:failedUrl||null,eventType:eventType||null,status:responseStatus||null};",
  "store structured failure detail"
);
await write("src/game-resilience.js", resilience);

console.log("NEXUS RP startup retry and diagnostic fixes applied.");
