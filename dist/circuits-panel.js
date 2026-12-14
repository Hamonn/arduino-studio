// The Circuits dialog: browse example presets and manage the user's saved custom circuits.
// State changes go through the host's `commit`, which owns persistence and the builder.
import {validateDocument} from './circuit-model.js?v=4ed158d159';
import {previewSVG,describeCircuit} from './circuit-preview.js?v=4ed158d159';
import {MAX_CIRCUITS,addCircuit,renameCircuit,duplicateCircuit,removeCircuit,searchPresets,searchCustom,circuitStats,fileSlug,formatUpdated} from './circuit-library.js?v=4ed158d159';

const MAX_IMPORT_BYTES=200_000;
const CONFIRM_MS=3000;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=id=>`<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
const plural=(n,word)=>`${n} ${word}${n===1?'':'s'}`;

export function downloadText(filename,text,type='application/json'){
 const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
 a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

/**
 * @param {object} host
 * @param {HTMLDialogElement} host.dialog
 * @param {Array} host.presets            preset circuit definitions
 * @param {(id:string)=>string} host.art   thumbnail SVG markup for a preset
 * @param {()=>object} host.getLibrary     latest library (host syncs builder data first)
 * @param {(next:object,options?:{open?:boolean})=>void} host.commit
 * @param {(id:string)=>void} host.choosePreset
 * @param {()=>{mode:'preset'|'custom',id:string|null}} host.current
 * @param {(message:string)=>void} host.toast
 */
export function createCircuitsPanel(host){
 const d=host.dialog,q=s=>d.querySelector(s);
 let query='',renaming=null,confirming=null,confirmTimer=0,previewing=null;

 function presetCard(c,current){
  const selected=current.mode==='preset'&&current.id===c.id;
  return `<button type="button" class="example-card${selected?' selected':''}" data-action="preset" data-id="${c.id}" aria-pressed="${selected}"><span class="thumb">${host.art(c.id)}</span><span class="example-body"><span class="example-badge">${esc(c.badge)}</span><b>${esc(c.name)}</b><small>${esc(c.description)}</small></span></button>`;
 }
 function nameCell(item){
  if(renaming===item.id)return `<input class="mine-rename" data-rename="${item.id}" value="${esc(item.name)}" maxlength="48" aria-label="Circuit name" autocomplete="off">`;
  return `<button type="button" class="mine-name" data-action="open" data-id="${item.id}" title="Open in the builder">${esc(item.name)}</button>`;
 }
 function mineRow(item,current){
  const {parts,wires}=circuitStats(item.data),active=current.mode==='custom'&&current.id===item.id,confirm=confirming===item.id;
  const open=previewing===item.id;
  return `<li class="mine-row${active?' active':''}${open?' previewing':''}" data-id="${item.id}"><button type="button" class="mine-thumb" data-action="preview" data-id="${item.id}" aria-expanded="${open}" aria-controls="preview-${item.id}" title="${open?'Hide preview':'Preview'}">${previewSVG(item.data,{title:`Preview of ${item.name}`})}</button><div class="mine-main">${nameCell(item)}<small>${plural(parts,'part')} · ${plural(wires,'wire')} · ${esc(formatUpdated(item.updated))}${active?' · <em>open now</em>':''}</small></div><div class="mine-actions"><button type="button" class="icon-button" data-action="preview" data-id="${item.id}" title="${open?'Hide preview':'Preview'}" aria-label="${open?'Hide preview of':'Preview'} ${esc(item.name)}" aria-pressed="${open}">${icon('eye')}</button><button type="button" class="icon-button" data-action="rename" data-id="${item.id}" title="Rename" aria-label="Rename ${esc(item.name)}">${icon('edit')}</button><button type="button" class="icon-button" data-action="duplicate" data-id="${item.id}" title="Duplicate" aria-label="Duplicate ${esc(item.name)}">${icon('copy')}</button><button type="button" class="icon-button" data-action="export" data-id="${item.id}" title="Export JSON" aria-label="Export ${esc(item.name)}">${icon('save')}</button><button type="button" class="${confirm?'mine-confirm':'icon-button'}" data-action="delete" data-id="${item.id}" title="Delete" aria-label="${confirm?'Confirm delete':'Delete'} ${esc(item.name)}">${confirm?'Delete?':icon('close')}</button></div></li>${open?previewRow(item,active):''}`;
 }
 function previewList(title,items,empty,line){
  return `<div class="pv-block"><h4>${title} <span>${items.length}</span></h4>${items.length?`<ul>${items.map(line).join('')}</ul>`:`<p>${empty}</p>`}</div>`;
 }
 // An already-open circuit gets a disabled button: "opening" it again would change nothing on screen.
 function openButton(item,alreadyOpen){
  if(alreadyOpen)return `<button type="button" class="button pv-open-now" disabled>${icon('focus')}Already open in the builder</button>`;
  return `<button type="button" class="button circuits-primary" data-action="open" data-id="${item.id}">${icon('chevron')}Open in builder</button>`;
 }
 function previewRow(item,alreadyOpen){
  const info=describeCircuit(item.data);
  return `<li class="mine-preview" id="preview-${item.id}"><div class="pv-large">${previewSVG(item.data,{title:`Top view of ${item.name}`})}</div><div class="pv-info">${
   previewList('PARTS',info.parts,'No parts placed yet.',p=>`<li><b>${esc(p.name)}</b><span>${esc(p.place)}</span>${p.details?`<small>${esc(p.details)}</small>`:''}</li>`)
  }${
   previewList('CONNECTIONS',info.wires,'No wires connected yet.',w=>`<li><i class="pv-swatch" style="background:${esc(w.color)}"></i><span>${esc(w.from)} → ${esc(w.to)}</span></li>`)
  }${
   previewList('PIN DRIVERS',info.drivers,'No pin drivers set.',d=>`<li><span>${esc(d)}</span></li>`)
  }</div><div class="pv-actions">${openButton(item,alreadyOpen)}</div></li>`;
 }

 function render(){
  const library=host.getLibrary(),current=host.current();
  const presets=searchPresets(host.presets,query),mine=searchCustom(library,query);
  q('#circuits-examples').innerHTML=presets.length?presets.map(c=>presetCard(c,current)).join(''):'<p class="circuits-empty">No examples match. Try “LED” or “sensor”.</p>';
  q('#examples-count').textContent=query?`${presets.length} / ${host.presets.length}`:String(host.presets.length).padStart(2,'0');
  q('#mine-count').textContent=`${library.items.length} / ${MAX_CIRCUITS}`;
  q('#circuits-new').disabled=q('#circuits-import').disabled=library.items.length>=MAX_CIRCUITS;
  q('#circuits-mine').innerHTML=mine.length?mine.map(i=>mineRow(i,current)).join(''):`<li class="circuits-empty">${library.items.length?'No saved circuits match.':'Nothing saved yet. Start a new circuit and it is kept here automatically.'}</li>`;
  const input=q('[data-rename]');if(input){input.focus();input.select();}
 }

 function attempt(fn){try{return fn();}catch(error){host.toast(error.message);return null;}}
 function finishRename(save){
  // Re-rendering removes the focused input, which fires focusout and would re-enter here mid-render.
  const input=q('[data-rename]');if(!input||!renaming)return;
  const id=input.dataset.rename,value=input.value;renaming=null;
  if(save)host.commit(renameCircuit(host.getLibrary(),id,value));
  render();
 }
 function askDelete(id){
  clearTimeout(confirmTimer);
  if(confirming!==id){confirming=id;confirmTimer=setTimeout(()=>{confirming=null;if(d.open)render();},CONFIRM_MS);render();return;}
  confirming=null;
  const library=host.getLibrary(),name=library.items.find(i=>i.id===id)?.name;
  host.commit(removeCircuit(library,id));host.toast(`“${name}” deleted.`);render();
 }
 const actions={
  preset:id=>{host.choosePreset(id);d.close();},
  open:id=>{const library=host.getLibrary();host.commit({...library,activeId:id},{open:true});d.close();},
  preview:id=>{previewing=previewing===id?null:id;render();q('.mine-preview')?.scrollIntoView({block:'nearest',behavior:'smooth'});},
  rename:id=>{if(renaming===id)return finishRename(true);if(renaming)finishRename(true);renaming=id;confirming=null;render();},
  duplicate:id=>{const r=attempt(()=>duplicateCircuit(host.getLibrary(),id));if(r){host.commit(r.library);host.toast('Copy saved. Open it to make changes.');render();}},
  export:id=>{const item=host.getLibrary().items.find(i=>i.id===id);if(item)downloadText(`${fileSlug(item.name)}.json`,JSON.stringify(item.data,null,2));},
  delete:askDelete,
  'new':()=>{const r=attempt(()=>addCircuit(host.getLibrary(),{name:'Untitled circuit'}));if(r){host.commit(r.library,{open:true});d.close();}},
  'import':()=>q('#circuits-file').click()
 };

 async function importFile(file){
  try{
   if(file.size>MAX_IMPORT_BYTES)throw Error('Choose a circuit file smaller than 200 KB.');
   const data=validateDocument(JSON.parse(await file.text()));
   const name=file.name.replace(/\.json$/i,'').replace(/[-_]+/g,' ');
   const r=addCircuit(host.getLibrary(),{name,data});
   host.commit(r.library,{open:true});host.toast('Circuit imported. Every part and wire is editable.');d.close();
  }catch(error){host.toast(error instanceof SyntaxError?'That file is not valid JSON.':error.message);}
 }

 d.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]');if(!button||button.disabled)return;
  if(renaming&&button.dataset.action!=='rename')finishRename(true);
  if(button.dataset.action!=='delete'&&confirming){confirming=null;clearTimeout(confirmTimer);}
  actions[button.dataset.action]?.(button.dataset.id);
 });
 d.addEventListener('keydown',e=>{
  if(!e.target.matches('[data-rename]'))return;
  if(e.key==='Enter'){e.preventDefault();finishRename(true);}
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finishRename(false);}
 });
 // A click on another action finishes the rename itself; re-rendering here would swallow that click.
 d.addEventListener('focusout',e=>{if(e.target.matches('[data-rename]')&&!e.relatedTarget?.closest?.('[data-action],#circuits-new,#circuits-import'))finishRename(true);});
 d.addEventListener('cancel',e=>{if(renaming){e.preventDefault();finishRename(false);}});
 d.addEventListener('close',()=>{renaming=null;confirming=null;previewing=null;clearTimeout(confirmTimer);});
 q('#circuits-search').addEventListener('input',e=>{query=e.target.value;render();});
 q('#circuits-new').addEventListener('click',()=>actions.new());
 q('#circuits-import').addEventListener('click',()=>actions.import());
 q('#circuits-file').addEventListener('change',e=>{const file=e.target.files[0];e.target.value='';if(file)importFile(file);});
 q('#close-circuits').addEventListener('click',()=>d.close());

 return {
  open(){query='';q('#circuits-search').value='';render();d.showModal();q('#circuits-search').focus();},
  render(){if(d.open)render();}
 };
}
