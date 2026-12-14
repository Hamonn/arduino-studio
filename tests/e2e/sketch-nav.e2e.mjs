// The Sketch sidebar button opens a large sketch view (real mouse and keyboard input).
export default async function sketchNav(t){
 const {q}=t;
 const isOpen=()=>t.evaluate(`${q('#sketch-panel')}.classList.contains('expanded')`);
 await t.freshStart();

 await t.clickElement('[data-nav="code"]');
 t.check('clicking Sketch opens the large sketch view',await isOpen());
 t.check('Sketch button shows as active',await t.evaluate(`${q('[data-nav="code"]')}.classList.contains('active')`));
 t.check('the view is visibly large',await t.evaluate(`${q('#sketch-panel')}.getBoundingClientRect().width>700`));
 await t.shot('sketch-nav-open.png');
 await t.clickElement('[data-nav="code"]');
 t.check('a second click on Sketch closes it',!(await isOpen())&&await t.evaluate(`!${q('[data-nav="code"]')}.classList.contains('active')`));

 await t.clickElement('[data-nav="code"]');
 await t.key('Escape','Escape',27);
 t.check('Esc closes it',!(await isOpen()));
 await t.clickElement('[data-nav="code"]');
 await t.click(1420,900);
 t.check('a click outside closes it',!(await isOpen()));

 await t.clickElement('[data-nav="code"]');
 await t.clickElement('#edit-code');
 t.check('editing works inside the open view',await isOpen()&&await t.evaluate(`document.activeElement===${q('#code-editor')}`));
 await t.key('Escape','Escape',27);
 t.check('the first Esc finishes editing but keeps the view open',await isOpen()&&await t.evaluate(`${q('#code-editor-wrap')}.hidden`));
 t.check('no console errors',t.errors.length===0,t.errors.join(' | ').slice(0,800));
}
