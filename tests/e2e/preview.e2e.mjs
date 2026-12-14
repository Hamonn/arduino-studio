// Circuit previews in "My circuits": thumbnails and the expandable detail view.
export default async function preview(t){
 const {app,q}=t;
 await t.freshStart();
 await t.evaluate(`${q('[data-nav="components"]')}.click()`);
 await t.evaluate(`${q('#circuits-new')}.click()`);await t.sleep(300);
 await t.evaluate(`${q('#builder-starter')}.click()`);await t.sleep(400);
 await t.evaluate(`${q('[data-nav="components"]')}.click()`);await t.sleep(100);

 t.check('row has a thumbnail with 2 wires and 2 parts',await t.evaluate(`(()=>{const s=${q('.mine-thumb svg')};return s.querySelectorAll('.pv-wire').length===2&&s.querySelectorAll('.pv-part').length===2})()`));
 t.check('thumbnail is visibly sized',await t.evaluate(`(()=>{const r=${q('.mine-thumb svg')}.getBoundingClientRect();return r.width>50&&r.height>30})()`));
 t.check('board drawing does not inherit the icon stroke',await t.evaluate(`getComputedStyle(${q('.mine-thumb .pv-uno')}).stroke==='none'`));
 await t.clickElement('.mine-thumb');
 t.check('clicking the thumbnail expands the preview',await t.evaluate(`Boolean(${q('.mine-preview')})&&${q('.mine-thumb')}.getAttribute('aria-expanded')==='true'`));
 const text=await t.evaluate(`${q('.mine-preview')}.innerText`);
 t.check('preview lists parts, connections and drivers',/Resistor/.test(text)&&/BB1 C5/.test(text)&&/220 Ω/.test(text)&&/D13 →/.test(text)&&/Blink/.test(text),text.replace(/\n/g,' | ').slice(0,300));
 t.check('previewing does not touch the open circuit',await t.evaluate(`${app}.builder.active&&${app}.builder.data.components.length===2`));
 await t.shot('preview-desktop.png');
 await t.evaluate(`${q('.mine-actions [data-action="preview"]')}.click()`);await t.sleep(100);
 t.check('eye button collapses the preview',await t.evaluate(`!${q('.mine-preview')}`));
 await t.evaluate(`${q('[data-action="preview"]')}.click()`);
 t.check('the open circuit offers no redundant Open button',await t.evaluate(`(()=>{const b=${q('.mine-preview .pv-actions button')};return b.disabled&&/already open/i.test(b.textContent)})()`));
 t.check('no console errors',t.errors.length===0,t.errors.join(' | ').slice(0,800));
}
