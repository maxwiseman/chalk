// The Blood module is data from a lesson. It receives no JS imports, DOM, or
// network handles. A bad frame can be terminated without trapping the player.
import {Deck} from "./deck.js";
import {measure} from "./art.js";

let deck;
self.onmessage=async ({data})=>{
 try{
  if(data.wasm){
   const {instance}=await WebAssembly.instantiate(data.wasm,{});
   const size=Number(instance.exports.deck_size());
   if(!Number.isSafeInteger(size)||size<1||size>1024*1024)throw Error("Invalid deck state.");
   const layout=data.layout??[["State",0,size]];
   deck=new Deck(instance,{layout});
   if(data.old){
    const old=data.old;
    const adopted=deck.adopt({...old,bytes:()=>old.state});
    if(!adopted) data.input.go=old.id;
   }
  }
  deck.count=data.count;
  deck.bodies.set(data.bodies);
  deck.meshes=data.meshes;
  const result=deck.frame(data.dt,data.input,measure);
  if(deck.e.memory.buffer.byteLength>256*1024*1024)throw Error("This slide needs too much memory.");
  const words=result.words.slice(),text=result.text.slice(),state=deck.bytes().slice();
  self.postMessage({words,text,state,time:deck.time,manifest:deck.manifest,id:result.id,
    index:result.index,title:result.title,total:result.total},[words.buffer,text.buffer,state.buffer]);
 }catch(error){
  self.postMessage({error:String(error).slice(0,400)});
 }
};
