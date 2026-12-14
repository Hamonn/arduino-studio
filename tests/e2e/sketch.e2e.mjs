// Sketch editor: editing, autosave, diff, stale detection, reset, persistence and pruning.
export default async function sketch(t){
 const {app,q}=t;
 const type=code=>t.evaluate(`{const e=${q('#code-editor')};e.value=${JSON.stringify(code)};e.dispatchEvent(new Event('input'))}`);
 const currentCode=()=>t.evaluate(`${app}.sketch()`);
 const badgeHidden=()=>t.evaluate(`${q('#sketch-badge')}.hidden`);
 await t.freshStart();
 const generated=await currentCode();

 t.check('edit button present and badge hidden',await t.evaluate(`Boolean(${q('#edit-code')})`)&&await badgeHidden());
 await t.evaluate(`${q('#edit-code')}.click()`);
 t.check('Edit shows the generated sketch in a focused textarea',await t.evaluate(`!${q('#code-editor-wrap')}.hidden&&${q('#code-editor')}.value===${JSON.stringify(generated)}&&document.activeElement===${q('#code-editor')}`));
 await t.evaluate(`{const e=${q('#code-editor')};e.setSelectionRange(0,0);e.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}))}`);
 t.check('Tab inserts two spaces',(await t.evaluate(`${q('#code-editor')}.value`)).startsWith('  '+generated.slice(0,5)));
 await t.evaluate(`${q('#code-editor')}.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}))`);
 t.check('Space while typing does not start the simulation',await t.evaluate(`${app}.state.running===false`));
 await t.evaluate(`{const e=${q('#code-editor')};e.value='// my tweak\\n'+e.value;e.dispatchEvent(new Event('input'))}`);await t.sleep(700);
 t.check('typing autosaves and shows the EDITED badge',!(await badgeHidden())&&await t.evaluate(`Boolean(${app}.state.sketches['preset:blink'])`));
 t.check('gutter tracks the line count',await t.evaluate(`${q('.editor-gutter')}.textContent.split('\\n').length===${q('#code-editor')}.value.split('\\n').length`));
 await t.shot('sketch-editing.png');
 await t.evaluate(`${q('#edit-code')}.click()`);
 t.check('Done shows the highlighted edited code',(await t.evaluate(`${q('#code-view')}.innerText`)).includes('// my tweak')&&await t.evaluate(`${q('#code-editor-wrap')}.hidden`));
 t.check('copy/export source returns the edit',(await currentCode()).startsWith('// my tweak'));

 await t.evaluate(`${q('#diff-code')}.click()`);
 t.check('diff lists added and removed lines',await t.evaluate(`document.querySelectorAll('.diff-add.diff-line').length===2&&${q('.diff-summary')}.innerText.includes('+2')`));
 await t.shot('sketch-diff.png');
 await t.evaluate(`${q('#diff-code')}.click()`);

 await t.evaluate(`${app}.chooseCircuit('knob')`);await t.sleep(200);
 t.check('other circuits keep their own generated sketch',await badgeHidden()&&!(await currentCode()).includes('// my tweak'));
 await t.evaluate(`${app}.chooseCircuit('blink')`);await t.sleep(200);
 t.check('switching back restores the edit',(await currentCode()).startsWith('// my tweak'));
 await t.evaluate(`${app}.updateParam('on',900)`);await t.sleep(200);
 t.check('changing circuit settings marks the edit out of date',await t.evaluate(`${q('#sketch-badge')}.classList.contains('stale')&&${q('#sketch-notice')}.classList.contains('stale')`));

 await t.evaluate(`${q('#edit-code')}.click()`);await type('// quick');
 await t.evaluate(`${app}.chooseCircuit('servo')`);await t.sleep(100);
 t.check('switching circuits mid-typing flushes the pending edit',await t.evaluate(`${app}.state.sketches['preset:blink']?.code==='// quick'&&${q('#code-editor-wrap')}.hidden`));
 await t.sleep(500);await t.load();
 await t.evaluate(`${app}.chooseCircuit('blink')`);await t.sleep(200);
 t.check('edits persist across reload',(await currentCode())==='// quick');

 await t.evaluate(`${q('#reset-code')}.click()`);
 t.check('first reset click only arms',await t.evaluate(`Boolean(${app}.state.sketches['preset:blink'])&&${q('#reset-code')}.classList.contains('armed')`));
 await t.evaluate(`${q('#reset-code')}.click()`);await t.sleep(100);
 t.check('second reset restores the generated sketch',await t.evaluate(`!${app}.state.sketches['preset:blink']`)&&await badgeHidden()&&!(await currentCode()).includes('// quick'));

 await t.evaluate(`${q('[data-nav="components"]')}.click()`);await t.evaluate(`${q('#circuits-new')}.click()`);await t.sleep(300);
 await t.evaluate(`${q('#edit-code')}.click()`);await type('// custom');await t.sleep(600);
 const key=await t.evaluate(`'custom:'+${app}.state.library.activeId`);
 t.check('a custom circuit sketch is stored under its own key',await t.evaluate(`${app}.state.sketches[${JSON.stringify(key)}]?.code==='// custom'`));
 await t.evaluate(`${q('#edit-code')}.click()`);
 await t.evaluate(`${q('[data-nav="components"]')}.click()`);await t.evaluate(`${q('.mine-row [data-action="delete"]')}.click()`);await t.evaluate(`${q('.mine-confirm')}.click()`);await t.sleep(500);
 t.check('deleting the circuit prunes its sketch edit',await t.evaluate(`!(${JSON.stringify(key)} in JSON.parse(localStorage.getItem('arduino-studio:v1')).sketches)`));
 await t.evaluate(`${q('#circuits-dialog')}.close()`);

 await t.evaluate(`${app}.chooseCircuit('blink')`);await t.evaluate(`${q('#edit-code')}.click()`);
 await type('// typed right before reload');
 await t.load();await t.evaluate(`${app}.chooseCircuit('blink')`);await t.sleep(200);
 t.check('an edit typed right before reload is not lost',(await currentCode())==='// typed right before reload');
 t.check('no console errors',t.errors.length===0,t.errors.join(' | ').slice(0,800));
}
