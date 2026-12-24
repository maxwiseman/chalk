import { renderer } from "./art.js";
const input = {
  keys: 0,
  hits: 0,
  letters: 0,
  held: 0,
  ptr: [0, 0, 0, 0, 0],
  wheel: 0,
  events: new Map(),
};
const canvas = document.querySelector("#art"),
  nav = document.querySelector("nav"),
  [back, next] = nav.querySelectorAll("button"),
  count = nav.querySelector("span"),
  notice = document.querySelector("output");
const engine = {};
const art = renderer(engine, input.events);
let initializing, ready = false, worldStarted = false, running = false;
const [id, view] = location.hash.slice(1).split("/");
const decoder = new TextDecoder();
let current,
  last = performance.now(),
  lastIndex = -1,
  timer;
const keys = {
  ArrowLeft: 1,
  ArrowRight: 2,
  ArrowUp: 4,
  ArrowDown: 8,
  " ": 16,
  Enter: 32,
  Escape: 64,
  PageUp: 128,
  PageDown: 256,
  Tab: 512,
  Backspace: 1024,
  Delete: 1024,
};
const bits = (e) => [
  keys[e.key] ?? (/^[0-9]$/.test(e.key) ? 2048 << Number(e.key) : 0),
  /^[a-z]$/i.test(e.key) ? 1 << (e.key.toLowerCase().charCodeAt(0) - 97) : 0,
];
// Stage wire IDs are defined by sdk/wire.blood. Request a jump through
// Input.go so the Blood director stays in charge of transitions and state.
function slideId(key) {
  let h=1469598103934665603n;
  for(const b of new TextEncoder().encode(key))
    h=((h^BigInt(b))&0xffffffffffffn)*16777n%0x1000000000000n;
  return Number(((h>>20n)^h)&0xffffffn)||1;
}
window.addEventListener("message",event=>{
  const msg=event.data;
  if(window.parent===window||event.source!==window.parent||event.origin!==location.origin||
    msg?.type!=="chalk-stage-jump"||msg.id!==id||typeof msg.key!=="string"||msg.key.length>120)return;
  input.go=slideId(msg.key);
});
back.onclick = () => (input.hits |= 1);
next.onclick = () => (input.hits |= 2);
window.onkeydown = (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches("input,select") || (e.target.matches("button") && (e.key === " " || e.key === "Enter"))) return;
  const [k, l] = bits(e);
  if (k && k !== 512 && k !== 64) e.preventDefault();
  input.keys |= k;
  input.held |= l;
  if (!e.repeat) {
    input.hits |= k;
    input.letters |= l;
  }
};
window.onkeyup = (e) => {
  const [k, l] = bits(e);
  input.keys &= ~k;
  input.held &= ~l;
};
window.onblur = () => {
  input.keys = input.held = input.ptr[2] = 0;
};
function point(e) {
  const r = canvas.getBoundingClientRect();
  input.ptr[0] = ((e.clientX - r.left) * 1920) / r.width;
  input.ptr[1] = ((e.clientY - r.top) * 1080) / r.height;
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  point(e);
  input.ptr[2] = input.ptr[3] = 1;
};
canvas.onpointermove = point;
canvas.onpointerup = canvas.onpointercancel = (e) => {
  point(e);
  input.ptr[2] = 0;
  input.ptr[4] = 1;
};
canvas.onwheel = (e) => (input.wheel += e.deltaY);

function report(error) {
  console.error(error);
  notice.textContent = String(error).slice(0, 400);
}
function needsEngine({ops}){
  return ops.some(([op])=>op===60||(op>=30&&op<40));
}
async function expand(stream) {
  let bytes=0;
  const limit=new TransformStream({transform(chunk,controller){
    bytes+=chunk.byteLength;
    if(bytes>40*1024*1024)throw Error("Stage file is too large to open.");
    controller.enqueue(chunk);
  }});
  return new Response(stream.pipeThrough(new DecompressionStream("gzip")).pipeThrough(limit));
}
async function ensureEngine() {
  if(ready)return;
  if(!initializing)initializing=(async()=>{
    const [lib,res]=await Promise.all([import("./engine.js"),fetch("./engine.wasm.gz")]);
    if(!res.ok)throw Error("Stage engine unavailable.");
    const binary=await (await expand(res.body)).arrayBuffer();
    await lib.default({module_or_path:binary});
    Object.assign(engine,lib);
    ready=true;
  })().catch(error=>{initializing=null;throw error});
  return initializing;
}
function unpack(data) {
  const {words,text}=data;
  const ops=[];
  for(let i=0;i<words.length;){
    const op=words[i++],n=words[i++];
    if(!Number.isInteger(n)||n<0||n+i>words.length||ops.length>65000)
      throw Error("Invalid Stage drawing command.");
    ops.push([op,words.subarray(i,i+n)]);
    i+=n;
  }
  return {...data,ops,str:(a,i)=>decoder.decode(text.subarray(a[i],a[i]+a[i+1]))};
}
async function frame(active,dt,init) {
  const {worker,deck}=active;
  // Only one request can be outstanding per worker. Copy the input now
  // and leave events arriving during a slow frame for the next one.
  const controls=init?{ptr:[0,0,0,0,0],events:new Map()}:input;
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{worker.terminate();reject(Error("The presentation stopped responding."))},init?12000:3500);
    worker.onmessage=({data})=>{
      clearTimeout(timeout);
      try{
        if(data.error)throw Error(data.error);
        resolve(unpack(data));
      }catch(e){reject(e)}
    };
    worker.onerror=()=>{clearTimeout(timeout);reject(Error("Couldn’t load the presentation worker."))};
    worker.postMessage({dt,input:controls,meshes:deck.meshes,bodies:deck.bodies,count:deck.count,...init},init?[init.wasm.buffer]:[]);
    if(!init){
      input.events.clear();
      input.go=input.hits=input.letters=input.wheel=input.ptr[3]=input.ptr[4]=0;
    }
  });
}
function installAssets(active) {
  if(ready)engine.reset_assets();
  art.reset();
  active.deck.meshes.clear();
  for (const [path,bytes] of active.models)engine.model(path,bytes);
}
function show(active,result,dt,resetPhysics=false) {
  const {deck,images}=active, {index,total,title}=result;
  if(!worldStarted&&result.ops.some(([op])=>op===30)){
    try{engine.start()}catch(e){if(!String(e).includes("control flow"))throw e}
    worldStarted=true;
  }
  art.draw(deck,result,images);
  if(resetPhysics&&ready)engine.simulate(0,new Float32Array(),deck.bodies);
  if(result.ops.some(([op])=>op===60)||deck.count)
    deck.count=engine.simulate(dt,result.words,deck.bodies);
  deck.old={id:result.id,manifest:result.manifest,state:result.state,time:result.time,bodies:deck.bodies,count:deck.count};
  if(lastIndex!==index||count.textContent!==index+1+" / "+total){
    lastIndex=index;
    if(window.parent!==window)window.parent.postMessage({type:"chalk-stage-position",index,id},location.origin);
    count.textContent=index+1+" / "+total;
    back.disabled=!index;
    next.disabled=index===total-1;
    nav.classList.add("show");
    clearTimeout(timer);
    timer=setTimeout(()=>nav.classList.remove("show"),1800);
  }
  const name=(title||"Lesson")+" · Stage";
  if(document.title!==name)document.title=name;
}
async function tick(now) {
  const dt=Math.min(.05,Math.max(0,(now-last)*.001));
  last=now;
  const active=current;
  try{
    const result=await frame(active,dt);
    if(!ready&&needsEngine(result)){
      notice.textContent="Loading 3D…";
      await ensureEngine();
      notice.textContent="";
    }
    if(current===active)show(active,result,dt);
  }catch(e){
    if(current===active){running=false;report(e);return;}
  }
  requestAnimationFrame(tick);
}
const decode=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
async function download(version){
  const res=id==="example-freefall"?await fetch("/stage/freefall.stage"):await fetch("/api/classroom",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action:"deck",id,preview:view==="preview",version}),
  });
  if(!res.ok)throw Error("Presentation unavailable. Reload your lesson.");
  if(res.headers.get("content-type")==="application/wasm")return {wasm:new Uint8Array(await res.arrayBuffer()),assets:{}};
  const bundle=await (await expand(res.body)).json();
  if(typeof bundle.wasm!=="string"||bundle.wasm.length>5600000||!Array.isArray(bundle.layout)||!bundle.assets||Object.keys(bundle.assets).length>320)throw Error("Invalid Stage bundle.");
  return {...bundle,wasm:decode(bundle.wasm)};
}
async function start(version) {
  const manifest=await download(version);
  const images=Object.create(null),models=new Map();
  await Promise.all(Object.entries(manifest.assets).map(async ([path,value])=>{
    const bytes=decode(value);
    if(/\.glb$/i.test(path)){models.set(path,bytes);return;}
    const type=path.toLowerCase().endsWith(".png")?"image/png":path.toLowerCase().endsWith(".webp")?"image/webp":"image/jpeg";
    const url=URL.createObjectURL(new Blob([bytes],{type}));
    const image=new Image();
    try{image.src=url;await image.decode()}finally{URL.revokeObjectURL(url)}
    if(image.naturalWidth*image.naturalHeight>32000000)throw Error("Image too large.");
    images[path]=image;
  }));
  const worker=new Worker(new URL("./deck-worker.js",import.meta.url),{type:"module"});
  const deck={meshes:new Set(),bodies:new Float32Array(32*11),count:0};
  const candidate={worker,deck,images,models};
  const previous=current;
  try{
    if(models.size)await ensureEngine();
    const old=previous?.deck.old;
    if(old){deck.bodies.set(old.bodies);deck.count=old.count;}
    const first=await frame(candidate,0,{wasm:manifest.wasm,layout:manifest.layout,old});
    if(needsEngine(first))await ensureEngine();
    art.validate(first,images,models);
    installAssets(candidate);
    show(candidate,first,0,!old);
    current=candidate;
    previous?.worker.terminate();
    notice.textContent="";
    if(!running){running=true;last=performance.now();requestAnimationFrame(tick)}
  }catch(error){
    worker.terminate();
    if(previous)installAssets(previous);
    throw error;
  }
}
start().catch(report);
if(view==="preview"&&window.opener){
  let updating=false;
  window.addEventListener("message",async event=>{
    if(event.origin!==location.origin||event.source!==window.opener||
      event.data?.type!=="chalk-stage-update"||event.data.id!==id||!Number.isInteger(event.data.version)||updating)return;
    updating=true;
    let ok=false;
    try{await start(event.data.version);ok=true}catch(e){console.warn("Kept the previous Stage deck",e)}
    finally{updating=false;}
    window.opener?.postMessage({type:"chalk-stage-result",id,ok},location.origin);
  });
}
