// Circuits panel: examples, search, and the full "My circuits" lifecycle with persistence.
export default async function circuits(t){
 const {app,q}=t;
 const lib=async()=>JSON.parse(await t.evaluate(`JSON.stringify(${app}.state.library.items.map(i=>({name:i.name,parts:i.data.components.length,wires:i.data.wires.length})))`));
 const header=()=>t.evaluate(`${q('#project-name')}.textContent`);
 const search=value=>t.evaluate(`{const s=${q('#circuits-search')};s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('input',{bubbles:true}))}`);
 await t.freshStart();

 await t.clickElement('[data-nav="components"]');
 t.check('Circuits nav opens the dialog',await t.evaluate(`${q('#circuits-dialog')}.open`));
 t.check('7 example cards',await t.evaluate(`document.querySelectorAll('#circuits-examples .example-card').length`)===7);
 t.check('empty My circuits message',(await t.evaluate(`${q('#circuits-mine')}.innerText`)).includes('Nothing saved yet'));
 await search('servo');
 t.check('search filters examples',await t.evaluate(`[...document.querySelectorAll('#circuits-examples .example-card')].map(c=>c.dataset.id).join()`)==='servo');
 await search('');

 await t.evaluate(`${q('#circuits-new')}.click()`);await t.sleep(300);
 t.check('New circuit enters the builder and closes the dialog',await t.evaluate(`${app}.builder.active&&!${q('#circuits-dialog')}.open`));
 t.check('header shows the new circuit name',(await header()).startsWith('Untitled circuit'));
 await t.evaluate(`${q('#builder-starter')}.click()`);await t.sleep(400);
 let items=await lib();
 t.check('builder edits sync into the library',items.length===1&&items[0].parts===2&&items[0].wires===2,JSON.stringify(items));

 await t.evaluate(`${q('[data-nav="components"]')}.click()`);
 t.check('row shows stats and the open marker',/2 parts · 2 wires.*open now/.test(await t.evaluate(`${q('.mine-row')}.innerText.replace(/\\n/g,' ')`)));
 await t.evaluate(`${q('.mine-actions [data-action="rename"]')}.click()`);
 await t.evaluate(`{const i=${q('[data-rename]')};i.value='Desk lamp';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))}`);await t.sleep(100);
 t.check('inline rename updates the library and header',(await lib())[0].name==='Desk lamp'&&(await header()).startsWith('Desk lamp'));
 t.check('dialog stays open after rename',await t.evaluate(`${q('#circuits-dialog')}.open`));

 await t.evaluate(`${q('.mine-actions [data-action="duplicate"]')}.click()`);await t.sleep(100);
 items=await lib();
 t.check('duplicate adds a copy',items.map(i=>i.name).join('|')==='Desk lamp|Desk lamp copy',JSON.stringify(items));
 await t.evaluate(`[...document.querySelectorAll('.mine-name')].find(b=>b.textContent==='Desk lamp copy').click()`);await t.sleep(300);
 t.check('open switches the active circuit',await t.evaluate(`${app}.state.library.items.find(i=>i.id===${app}.state.library.activeId).name`)==='Desk lamp copy');
 await t.evaluate(`${q('#builder-new')}.click()`);await t.sleep(300);
 items=await lib();
 t.check('editing the copy leaves the original intact',items[0].parts===2&&items[1].parts===0,JSON.stringify(items));

 await t.evaluate(`${q('[data-nav="components"]')}.click()`);
 await t.evaluate(`[...document.querySelectorAll('.mine-row')].find(r=>r.querySelector('.mine-name').textContent==='Desk lamp').querySelector('[data-action="delete"]').click()`);
 t.check('first delete click only asks to confirm',(await lib()).length===2&&await t.evaluate(`Boolean(${q('.mine-confirm')})`));
 await t.shot('circuits-desktop.png');
 await t.evaluate(`${q('.mine-confirm')}.click()`);await t.sleep(100);
 items=await lib();
 t.check('second click deletes',items.length===1&&items[0].name==='Desk lamp copy',JSON.stringify(items));

 await t.evaluate(`${q('#circuits-examples [data-id="servo"]')}.click()`);await t.sleep(400);
 t.check('choosing an example leaves the builder and loads the preset',await t.evaluate(`!${app}.builder.active&&${app}.state.circuit.id==='servo'&&!${q('#circuits-dialog')}.open`));
 t.check('header falls back to the project name',(await header()).startsWith('Untitled circuit'));
 t.check('run status is reset after leaving the builder',await t.evaluate(`${q('#run-status')}.textContent`)==='READY TO EXPERIMENT');

 await t.sleep(500);await t.load();
 items=await lib();
 t.check('library persists across reload',items.length===1&&items[0].name==='Desk lamp copy',JSON.stringify(items));
 await t.key('o','KeyO',79);
 t.check('O shortcut opens the dialog',await t.evaluate(`${q('#circuits-dialog')}.open`));
 await t.shot('circuits-mobile.png',390,844,true);
 await t.evaluate(`${q('#circuits-dialog')}.close()`);

 await t.evaluate(`localStorage.setItem('arduino-studio:v1',JSON.stringify({mode:'presets',custom:{version:1,boards:[{id:'bb1',type:'breadboard'}],shield:false,components:[],wires:[],drivers:{},nextId:1}}))`);
 await t.load();items=await lib();
 t.check('a legacy single custom circuit is migrated',items.length===1&&items[0].name==='My first circuit',JSON.stringify(items));
 t.check('no console errors',t.errors.length===0,t.errors.join(' | ').slice(0,800));
}
