// Minimal browser E2E harness: serves dist/ with run.sh on a free port and drives a
// headless Chromium over the Chrome DevTools Protocol (Node's built-in WebSocket).
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT=fileURLToPath(new URL('../../',import.meta.url));
export const OUTPUT=join(ROOT,'tests/e2e/output');
const BROWSERS=['chromium','chromium-browser','google-chrome','google-chrome-stable'];
const STARTUP_TRIES=75,POLL_MS=200,APP_READY_MS=15_000;

export const sleep=ms=>new Promise(r=>setTimeout(r,ms));

function freePort(){
 return new Promise((resolve,reject)=>{const s=createServer();s.unref();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const {port}=s.address();s.close(()=>resolve(port));});});
}
async function poll(fn,what){
 for(let i=0;i<STARTUP_TRIES;i++){try{const v=await fn();if(v)return v;}catch{}await sleep(POLL_MS);}
 throw Error(`Timed out waiting for ${what}`);
}

export function findBrowser(){
 if(process.env.CHROME_BIN)return process.env.CHROME_BIN;
 return BROWSERS.find(b=>spawnSync('which',[b],{stdio:'ignore'}).status===0)??null;
}

export async function startServer(){
 const port=await freePort();
 const child=spawn('bash',[join(ROOT,'run.sh')],{env:{...process.env,PORT:String(port)},stdio:['ignore','ignore','pipe']});
 let stderr='';child.stderr.on('data',d=>{stderr+=d;});
 const url=`http://127.0.0.1:${port}/`;
 try{await poll(async()=>(await fetch(url)).ok,`run.sh on port ${port}`);}
 catch(error){child.kill();throw Error(`${error.message}\n${stderr}`);}
 return {url,stop:()=>child.kill('SIGTERM')};
}

/** Opens a fresh headless browser profile and returns helpers bound to one page. */
export async function openSession(browser,baseUrl){
 const port=await freePort(),profile=mkdtempSync(join(tmpdir(),'arduino-studio-e2e-'));
 const chrome=spawn(browser,['--headless=new',`--remote-debugging-port=${port}`,`--user-data-dir=${profile}`,'--no-first-run','--no-default-browser-check','--use-gl=swiftshader','--enable-unsafe-swiftshader','about:blank'],{stdio:'ignore'});
 const page=await poll(async()=>(await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t=>t.type==='page'),'the browser debugger');
 const ws=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
 let seq=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',e=>{
  const m=JSON.parse(e.data);
  if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}
  if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  if(m.method==='Log.entryAdded'&&m.params.entry.level==='error')errors.push(m.params.entry.text);
 });
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expr=>{const r=await call('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const waitFor=async(expr,ms=8000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await evaluate(expr).catch(()=>false))return true;await sleep(100);}return false;};
 const viewport=(width,height,mobile=false)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
 await call('Runtime.enable');await call('Log.enable');await call('Page.enable');await viewport(1440,920);

 const results=[];
 return {
  app:'window.__studio',
  q:sel=>`document.querySelector(${JSON.stringify(sel)})`,
  call,evaluate,waitFor,viewport,errors,results,sleep,
  check(name,ok,detail=''){results.push({name,ok:Boolean(ok),detail});console.log(`  ${ok?'PASS':'FAIL'} ${name}${!ok&&detail?' — '+detail:''}`);},
  async load(){await call('Page.navigate',{url:baseUrl});if(!await waitFor('Boolean(window.__studio?.builder)',APP_READY_MS))throw Error('The app did not finish loading.');await sleep(300);},
  async freshStart(){await call('Page.navigate',{url:baseUrl});await waitFor('document.readyState!=="loading"');await evaluate('localStorage.clear()');await this.load();},
  async click(x,y){for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});await sleep(250);},
  async clickElement(selector){const r=JSON.parse(await evaluate(`JSON.stringify(${this.q(selector)}.getBoundingClientRect())`));await this.click(r.x+r.width/2,r.y+r.height/2);},
  async key(key,code=key,keyCode=0){for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:keyCode});await sleep(150);},
  async shot(name,width=1440,height=920,mobile=false){await viewport(width,height,mobile);await sleep(400);const {data}=await call('Page.captureScreenshot',{format:'png'});mkdirSync(OUTPUT,{recursive:true});writeFileSync(join(OUTPUT,name),Buffer.from(data,'base64'));await viewport(1440,920);},
  async close(){
   ws.close();
   const exited=chrome.exitCode!==null?Promise.resolve():new Promise(r=>chrome.once('exit',r));
   chrome.kill();await exited;
   rmSync(profile,{recursive:true,force:true});
  }
 };
}
