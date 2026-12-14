// Per-circuit sketch edits. The generated sketch stays the source of truth for the
// simulation; an edit stores the user's code plus the generated text it was based on,
// so the UI can warn when the circuit has changed since. All functions are immutable.
export const MAX_SKETCH_CHARS=50_000;
export const MAX_SKETCHES=60;
const KEY=/^(preset|custom):[\w-]{1,64}$/;
const MAX_DIFF_CELLS=1_000_000;

export function sketchKey(mode,id){return id?`${mode}:${id}`:null;}

const validEntry=e=>e&&typeof e.code==='string'&&typeof e.base==='string'&&e.code.length<=MAX_SKETCH_CHARS&&e.base.length<=MAX_SKETCH_CHARS;

export function createSketchStore(saved){
 if(!saved||typeof saved!=='object'||Array.isArray(saved))return {};
 const store={};
 for(const [key,entry] of Object.entries(saved)){
  if(Object.keys(store).length>=MAX_SKETCHES)break;
  if(KEY.test(key)&&validEntry(entry))store[key]={code:entry.code,base:entry.base,updated:Number(entry.updated)||0};
 }
 return store;
}

export function resolveSketch(store,key,generated){
 const entry=key&&store[key];
 if(!entry)return {code:generated,edited:false,stale:false};
 return {code:entry.code,edited:true,stale:entry.base!==generated};
}

export function resetSketch(store,key){
 if(!(key in store))return store;
 const {[key]:_removed,...rest}=store;
 return rest;
}

export function saveSketch(store,key,code,generated,now=Date.now()){
 if(!KEY.test(key??''))throw Error('This sketch cannot be saved.');
 if(code.length>MAX_SKETCH_CHARS)throw Error('This sketch is too long to save in the browser.');
 if(code===generated)return resetSketch(store,key);
 if(!(key in store)&&Object.keys(store).length>=MAX_SKETCHES)throw Error(`You can keep edits for up to ${MAX_SKETCHES} sketches. Reset one to make room.`);
 return {...store,[key]:{code,base:generated,updated:now}};
}

export function pruneSketches(store,customIds){
 const keep=new Set(customIds);
 const stale=Object.keys(store).filter(k=>k.startsWith('custom:')&&!keep.has(k.slice(7)));
 return stale.length?Object.fromEntries(Object.entries(store).filter(([k])=>!stale.includes(k))):store;
}

// Longest-common-subsequence line diff; removed lines come before their replacements.
export function lineDiff(before,after){
 const a=before.split('\n'),b=after.split('\n');
 if(a.length*b.length>MAX_DIFF_CELLS)return [...a.map((text,i)=>({type:'del',text,oldNo:i+1,newNo:null})),...b.map((text,j)=>({type:'add',text,oldNo:null,newNo:j+1}))];
 const width=b.length+1,lcs=new Uint32Array((a.length+1)*width);
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
  lcs[i*width+j]=a[i]===b[j]?lcs[(i+1)*width+j+1]+1:Math.max(lcs[(i+1)*width+j],lcs[i*width+j+1]);
 const out=[];let i=0,j=0;
 while(i<a.length||j<b.length){
  if(i<a.length&&j<b.length&&a[i]===b[j]){out.push({type:'same',text:a[i],oldNo:i+1,newNo:j+1});i++;j++;}
  else if(j>=b.length||(i<a.length&&lcs[(i+1)*width+j]>=lcs[i*width+j+1])){out.push({type:'del',text:a[i],oldNo:i+1,newNo:null});i++;}
  else{out.push({type:'add',text:b[j],oldNo:null,newNo:j+1});j++;}
 }
 return out;
}

export function diffSummary(diff){
 return {added:diff.filter(d=>d.type==='add').length,removed:diff.filter(d=>d.type==='del').length};
}
