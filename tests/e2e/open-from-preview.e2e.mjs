// Regression: "Open in builder" in an expanded preview must open that circuit, using real mouse clicks.
export default async function openFromPreview(t){
 const {app,q}=t;
 const active=()=>t.evaluate(`${app}.state.library.items.find(i=>i.id===${app}.state.library.activeId)?.name`);
 await t.freshStart();
 // Two saved circuits: "Lamp" (2 parts) and an empty "Blank"; then go back to a preset.
 await t.evaluate(`${q('[data-nav="components"]')}.click()`);await t.evaluate(`${q('#circuits-new')}.click()`);await t.sleep(300);
 await t.evaluate(`${q('#builder-starter')}.click()`);await t.sleep(300);
 await t.evaluate(`${q('[data-nav="components"]')}.click()`);
 await t.evaluate(`${q('.mine-actions [data-action="rename"]')}.click()`);
 await t.evaluate(`{const i=${q('[data-rename]')};i.value='Lamp';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))}`);
 await t.evaluate(`${q('#circuits-new')}.click()`);await t.sleep(300);
 await t.evaluate(`${app}.chooseCircuit('blink')`);await t.sleep(300);

 for(const [label,startInBuilder] of [['from a preset',false],['from another custom circuit',true]]){
  if(startInBuilder){await t.evaluate(`${q('[data-nav="components"]')}.click()`);await t.evaluate(`[...document.querySelectorAll('.mine-name')].find(b=>b.textContent!=='Lamp').click()`);await t.sleep(300);}
  await t.clickElement('[data-nav="components"]');
  const row=`[...document.querySelectorAll('.mine-row')].find(r=>r.querySelector('.mine-name').textContent==='Lamp')`;
  const thumb=JSON.parse(await t.evaluate(`JSON.stringify(${row}.querySelector('.mine-thumb').getBoundingClientRect())`));
  await t.click(thumb.x+thumb.width/2,thumb.y+thumb.height/2);await t.sleep(500);
  t.check(`${label}: preview expands`,await t.evaluate(`Boolean(${q('.mine-preview')})`));
  await t.clickElement('.mine-preview [data-action="open"]');await t.sleep(500);
  t.check(`${label}: Open in builder opens the previewed circuit`,await t.evaluate(`${app}.builder.active`)&&(await active())==='Lamp'&&await t.evaluate(`${app}.builder.data.components.length===2`),`active=${await active()} builder=${await t.evaluate(`${app}.builder.active`)} dialogOpen=${await t.evaluate(`${q('#circuits-dialog')}.open`)}`);
  t.check(`${label}: dialog closes`,await t.evaluate(`!${q('#circuits-dialog')}.open`));
  if(!startInBuilder){await t.evaluate(`${app}.chooseCircuit('blink')`);await t.sleep(300);}
 }
 // Previewing the circuit that is already open (in the builder, and from a preset).
 await t.evaluate(`${q('[data-nav="components"]')}.click()`);
 await t.evaluate(`[...document.querySelectorAll('.mine-row')].find(r=>r.classList.contains('active')).querySelector('.mine-thumb').click()`);await t.sleep(300);
 const openBtn=await t.evaluate(`(()=>{const b=${q('.mine-preview .pv-actions button')};return b?{text:b.textContent.trim(),disabled:b.disabled}:null})()`);
 t.check('previewing the open circuit says it is already open',openBtn&&openBtn.disabled&&/already open/i.test(openBtn.text),JSON.stringify(openBtn));
 await t.evaluate(`${q('#circuits-dialog')}.close()`);
 await t.evaluate(`${app}.chooseCircuit('blink')`);await t.sleep(300);
 await t.clickElement('[data-nav="components"]');
 await t.evaluate(`[...document.querySelectorAll('.mine-row')].find(r=>r.querySelector('.mine-name').textContent==='Lamp').querySelector('.mine-thumb').click()`);await t.sleep(300);
 await t.clickElement('.mine-preview [data-action="open"]');await t.sleep(500);
 t.check('from a preset: the last-opened circuit opens again',await t.evaluate(`${app}.builder.active`)&&(await active())==='Lamp');
 t.check('no console errors',t.errors.length===0,t.errors.join(' | ').slice(0,800));
}
