// Sketch panel editor: view / edit / diff modes over the per-circuit sketch store.
// The host owns the store and persistence; this module owns the panel DOM.
import {resolveSketch,saveSketch,resetSketch,lineDiff,diffSummary} from './sketch-store.js?v=4ed158d159';

const SAVE_DELAY=400,RESET_CONFIRM_MS=3000,INDENT='  ';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=id=>`<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;

/**
 * @param {object} host
 * @param {(line:string)=>string} host.highlight  syntax-highlighted HTML for one line
 * @param {()=>string|null} host.getKey           sketch key of the circuit on screen
 * @param {()=>string} host.getGenerated          generated sketch for that circuit
 * @param {()=>object} host.getStore
 * @param {(next:object)=>void} host.setStore      stores and persists
 * @param {(message:string)=>void} host.toast
 */
export function createSketchEditor(host){
 const $=s=>document.querySelector(s);
 const panel=$('#sketch-panel'),area=$('#code-area'),view=$('#code-view');
 let mode='view',editKey=null,editBase='',saveTimer=0,resetArmed=false,resetTimer=0;

 $('.sketch-head .filename').insertAdjacentHTML('afterend','<span class="sketch-badge" id="sketch-badge" hidden>EDITED</span>');
 $('.sketch-actions').insertAdjacentHTML('afterbegin',`<button class="icon-button" id="edit-code" title="Edit sketch" aria-label="Edit sketch" aria-pressed="false">${icon('edit')}</button><button class="icon-button" id="diff-code" title="Compare with generated sketch" aria-label="Compare with generated sketch" aria-pressed="false" hidden>${icon('diff')}</button><button class="icon-button" id="reset-code" title="Reset to generated sketch" aria-label="Reset to generated sketch" hidden>${icon('reset')}</button>`);
 $('.sketch-head').insertAdjacentHTML('afterend','<div class="sketch-notice" id="sketch-notice" role="status" hidden></div>');
 area.insertAdjacentHTML('beforeend','<div class="code-editor" id="code-editor-wrap" hidden><pre class="editor-gutter" aria-hidden="true"></pre><textarea id="code-editor" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" aria-label="Edit Arduino sketch"></textarea></div><div class="code-diff" id="code-diff" hidden></div>');
 const editor=$('#code-editor'),gutter=$('.editor-gutter'),wrap=$('#code-editor-wrap'),diffView=$('#code-diff');

 const resolved=()=>resolveSketch(host.getStore(),host.getKey(),host.getGenerated());

 function store(code){
  try{host.setStore(saveSketch(host.getStore(),editKey,code,editBase));return true;}
  catch(error){host.toast(error.message);return false;}
 }
 function flush(){if(mode!=='edit'||!saveTimer)return;clearTimeout(saveTimer);saveTimer=0;store(editor.value);}
 function sizeEditor(){
  const lines=editor.value.split('\n').length;
  gutter.textContent=Array.from({length:lines},(_,i)=>i+1).join('\n');
  editor.rows=lines+1;
 }

 function renderView(code){
  const scroll=area.scrollTop;
  view.innerHTML=code.split('\n').map((line,i)=>`<span class="code-line" data-line="${i}"><span class="line-number" aria-hidden="true">${i+1}</span>${host.highlight(line)}</span>`).join('');
  area.scrollTop=scroll;
 }
 function renderDiff(generated,code){
  const diff=lineDiff(generated,code),{added,removed}=diffSummary(diff);
  const mark={same:' ',add:'+',del:'−'};
  diffView.innerHTML=`<div class="diff-summary"><span class="diff-add">+${added}</span><span class="diff-del">−${removed}</span><span>compared with the generated sketch</span></div>`+diff.map(d=>`<div class="diff-line diff-${d.type}"><span class="line-number" aria-hidden="true">${d.oldNo??''}</span><span class="line-number" aria-hidden="true">${d.newNo??''}</span><span class="diff-mark" aria-hidden="true">${mark[d.type]}</span><span class="diff-text">${esc(d.text)||' '}</span></div>`).join('');
 }
 function renderChrome(state){
  const editing=mode==='edit',diffing=mode==='diff';
  $('#sketch-badge').hidden=!state.edited;
  $('#sketch-badge').textContent=state.stale?'EDITED · OUT OF DATE':'EDITED';
  $('#sketch-badge').classList.toggle('stale',state.stale);
  $('#diff-code').hidden=!state.edited||editing;
  $('#reset-code').hidden=!state.edited;
  $('#reset-code').classList.toggle('armed',resetArmed);
  $('#edit-code').innerHTML=editing?`${icon('save')}<span>Done</span>`:icon('edit');
  $('#edit-code').classList.toggle('editor-done',editing);
  $('#edit-code').setAttribute('aria-pressed',String(editing));
  $('#edit-code').title=editing?'Finish editing (Esc)':'Edit sketch';
  $('#diff-code').setAttribute('aria-pressed',String(diffing));
  panel.classList.toggle('editing',editing);
  const notice=$('#sketch-notice');
  notice.hidden=!(state.edited||editing);
  notice.className='sketch-notice'+(state.stale?' stale':'');
  notice.textContent=state.stale?'The circuit changed after you edited this sketch. Your code is kept; reset to regenerate it.':editing?'Editing · saves automatically · Esc to finish':'Edited · used for copy and .ino export, not the simulation';
  view.hidden=editing||diffing;wrap.hidden=!editing;diffView.hidden=!diffing;
 }

 function render(){
  if(mode==='edit'&&host.getKey()!==editKey){flush();mode='view';}
  if(mode==='diff'&&!resolved().edited)mode='view';
  const state=resolved();
  if(mode==='view')renderView(state.code);
  if(mode==='diff')renderDiff(host.getGenerated(),state.code);
  renderChrome(state);
 }

 function startEdit(){
  const key=host.getKey();if(!key)return host.toast('This sketch cannot be edited yet.');
  const entry=host.getStore()[key];
  editKey=key;editBase=entry?entry.base:host.getGenerated();mode='edit';
  editor.value=resolved().code;sizeEditor();render();editor.focus();editor.setSelectionRange(0,0);area.scrollTop=0;
 }
 function finishEdit(){flush();mode='view';render();}
 function disarmReset(){resetArmed=false;clearTimeout(resetTimer);}

 $('#edit-code').addEventListener('click',()=>{disarmReset();mode==='edit'?finishEdit():startEdit();});
 $('#diff-code').addEventListener('click',()=>{disarmReset();mode=mode==='diff'?'view':'diff';render();});
 $('#reset-code').addEventListener('click',()=>{
  if(!resetArmed){resetArmed=true;resetTimer=setTimeout(()=>{resetArmed=false;render();},RESET_CONFIRM_MS);host.toast('Click reset again to discard your edits.');render();return;}
  disarmReset();clearTimeout(saveTimer);saveTimer=0;
  host.setStore(resetSketch(host.getStore(),host.getKey()));
  if(mode==='edit'){editBase=host.getGenerated();editor.value=editBase;sizeEditor();}
  if(mode==='diff')mode='view';
  render();host.toast('Sketch reset to the generated version.');
 });
 editor.addEventListener('input',()=>{sizeEditor();clearTimeout(saveTimer);saveTimer=setTimeout(()=>{saveTimer=0;store(editor.value);renderChrome(resolved());},SAVE_DELAY);});
 editor.addEventListener('keydown',e=>{
  if(e.key==='Tab'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();editor.setRangeText(INDENT,editor.selectionStart,editor.selectionEnd,'end');editor.dispatchEvent(new Event('input'));}
  if(e.key==='s'&&(e.ctrlKey||e.metaKey)){e.preventDefault();clearTimeout(saveTimer);saveTimer=0;if(store(editor.value)){renderChrome(resolved());host.toast('Sketch saved.');}}
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finishEdit();$('#edit-code').focus();}
 });
 return {
  render,
  flush,
  isEditing:()=>mode==='edit',
  focus(){(mode==='edit'?editor:view).focus();}
 };
}
