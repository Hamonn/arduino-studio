// The app boots cleanly and every local module is loaded exactly once, with the same cache-busting version.
export default async function smoke(t){
 await t.freshStart();
 t.check('app boots with the 3D scene and builder',await t.evaluate(`Boolean(${t.app}.scene&&${t.app}.builder)`));
 const modules=JSON.parse(await t.evaluate(`JSON.stringify(performance.getEntriesByType('resource').map(e=>new URL(e.name)).filter(u=>u.origin===location.origin&&/^\\/[\\w-]+\\.(js|css)$/.test(u.pathname)).map(u=>({path:u.pathname,v:u.searchParams.get('v')})))`));
 const versions=new Set(modules.map(m=>m.v));
 t.check('all local modules and styles carry one version',modules.length>=8&&versions.size===1&&!versions.has(null),JSON.stringify(modules));
 const paths=modules.map(m=>m.path);
 t.check('no module is loaded twice',new Set(paths).size===paths.length,paths.join(', '));
 t.check('no console errors',t.errors.length===0,t.errors.join(' | ').slice(0,800));
}
