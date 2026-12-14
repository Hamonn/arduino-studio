// A small, immutable store for the user's saved custom circuits, plus search helpers
// for the Circuits panel. Every function returns a new library; inputs are never mutated.
import {PARTS,emptyCircuit,validateDocument,clone} from './circuit-model.js?v=4ed158d159';

export const MAX_CIRCUITS=24;
export const NAME_MAX=48;
export const DEFAULT_NAME='Untitled circuit';
const LEGACY_NAME='My first circuit';
const MINUTE=60_000,HOUR=60*MINUTE,DAY=24*HOUR;

const EMPTY={activeId:null,items:[]};
const cleanName=name=>String(name??'').trim().slice(0,NAME_MAX)||DEFAULT_NAME;
const makeId=(items,now)=>{const taken=new Set(items.map(i=>i.id));let n=items.length+1,id;do id=`c${now.toString(36)}${n++}`;while(taken.has(id));return id;};

function tryValidate(data){try{return validateDocument(data);}catch{return null;}}

export function createLibrary(saved,legacyCustom,now=Date.now()){
 if(saved&&Array.isArray(saved.items)){
  const seen=new Set(),items=[];
  for(const raw of saved.items){
   if(!raw||typeof raw.id!=='string'||seen.has(raw.id)||items.length>=MAX_CIRCUITS)continue;
   const data=tryValidate(raw.data);if(!data)continue;
   seen.add(raw.id);
   items.push({id:raw.id,name:cleanName(raw.name),created:Number(raw.created)||now,updated:Number(raw.updated)||now,data});
  }
  const activeId=items.some(i=>i.id===saved.activeId)?saved.activeId:(items[0]?.id??null);
  return {activeId,items};
 }
 const legacy=legacyCustom&&tryValidate(legacyCustom);
 if(legacy)return addCircuit(EMPTY,{name:LEGACY_NAME,data:legacy,now}).library;
 return {...EMPTY,items:[]};
}

export function activeCircuit(library){return library.items.find(i=>i.id===library.activeId)??null;}

export function ensureActive(library,now=Date.now()){
 if(activeCircuit(library))return library;
 if(library.items.length)return {...library,activeId:library.items[0].id};
 return addCircuit(library,{name:DEFAULT_NAME,data:emptyCircuit(),now}).library;
}

export function uniqueName(names,base){
 const taken=new Set(names),name=cleanName(base);
 if(!taken.has(name))return name;
 for(let n=2;;n++){const suffix=` ${n}`,candidate=name.slice(0,NAME_MAX-suffix.length)+suffix;if(!taken.has(candidate))return candidate;}
}

export function addCircuit(library,{name,data,now=Date.now(),after}={}){
 if(library.items.length>=MAX_CIRCUITS)throw Error(`You can keep up to ${MAX_CIRCUITS} circuits. Delete one to make room.`);
 const doc=validateDocument(data??emptyCircuit());
 const id=makeId(library.items,now);
 const item={id,name:uniqueName(library.items.map(i=>i.name),name),created:now,updated:now,data:doc};
 const index=after?library.items.findIndex(i=>i.id===after):-1;
 const at=index>=0?index+1:library.items.length;
 return {library:{activeId:id,items:[...library.items.slice(0,at),item,...library.items.slice(at)]},id};
}

const updateItem=(library,id,fn)=>({...library,items:library.items.map(i=>i.id===id?fn(i):i)});

export function renameCircuit(library,id,name,now=Date.now()){
 return updateItem(library,id,i=>({...i,name:cleanName(name),updated:now}));
}

export function duplicateCircuit(library,id,now=Date.now()){
 const source=library.items.find(i=>i.id===id);
 if(!source)throw Error('That circuit no longer exists.');
 return addCircuit(library,{name:`${source.name.slice(0,NAME_MAX-5)} copy`,data:clone(source.data),now,after:id});
}

export function removeCircuit(library,id){
 const index=library.items.findIndex(i=>i.id===id);
 if(index<0)return library;
 const items=library.items.filter(i=>i.id!==id);
 if(library.activeId!==id)return {...library,items};
 const next=items[index]??items[index-1]??null;
 return {activeId:next?.id??null,items};
}

export function saveCircuitData(library,id,data,now=Date.now()){
 const item=library.items.find(i=>i.id===id);
 if(!item||JSON.stringify(item.data)===JSON.stringify(data))return library;
 return updateItem(library,id,i=>({...i,data:clone(data),updated:now}));
}

export function setActive(library,id){
 return library.items.some(i=>i.id===id)?{...library,activeId:id}:library;
}

const normalize=text=>String(text??'').trim().toLowerCase();

export function searchPresets(circuits,query){
 const q=normalize(query);if(!q)return circuits;
 return circuits.filter(c=>[c.name,c.short,c.description,c.badge,c.part].some(f=>normalize(f).includes(q)));
}

export function searchCustom(library,query){
 const q=normalize(query);if(!q)return library.items;
 return library.items.filter(i=>normalize(i.name).includes(q)||i.data.components.some(p=>p.type.includes(q)||normalize(PARTS[p.type]?.name).includes(q)));
}

export function circuitStats(data){return {parts:data.components.length,wires:data.wires.length};}

export function fileSlug(name){
 return String(name).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'circuit';
}

export function formatUpdated(timestamp,now=Date.now()){
 const age=Math.max(0,now-timestamp);
 if(age<MINUTE)return 'just now';
 if(age<HOUR)return `${Math.floor(age/MINUTE)} min ago`;
 if(age<DAY)return `${Math.floor(age/HOUR)} h ago`;
 return new Date(timestamp).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
}
