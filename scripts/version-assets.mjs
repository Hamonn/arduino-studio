#!/usr/bin/env node
// Cache-busting for the buildless app: stamps every local module import (static and
// dynamic) and the page's stylesheet/entry script with ?v=<content hash>.
// All references share one version, so a module is never loaded twice under two URLs.
// Vendor files under assets/ are left alone.
//
//   node scripts/version-assets.mjs          update dist/ in place
//   node scripts/version-assets.mjs --check  exit 1 if any reference is stale
import {createHash} from 'node:crypto';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const VERSION_LENGTH=10;
const JS_REF=/(\bfrom\s*|\bimport\s*\(\s*)(['"])\.\/([\w-]+\.js)(?:\?v=([\w-]*))?\2/g;
const HTML_REF=/\b(href|src)="([\w-]+\.(?:css|js))(?:\?v=([\w-]*))?"/g;
const ANY_VERSION=/\?v=[\w-]*/g;

export function applyVersion(text,version,kind){
 if(kind==='js')return text.replace(JS_REF,(_,lead,quote,file)=>`${lead}${quote}./${file}?v=${version}${quote}`);
 if(kind==='html')return text.replace(HTML_REF,(_,attr,file)=>`${attr}="${file}?v=${version}"`);
 return text;
}

export function findReferences(text,kind){
 const pattern=kind==='js'?JS_REF:kind==='html'?HTML_REF:null;
 if(!pattern)return [];
 return [...text.matchAll(pattern)].map(m=>kind==='js'?{target:m[3],version:m[4]??null}:{target:m[2],version:m[3]??null});
}

export function contentVersion(files){
 const hash=createHash('sha256');
 for(const f of [...files].sort((a,b)=>a.name.localeCompare(b.name)))hash.update(`${f.name}\0${f.text.replace(ANY_VERSION,'')}\0`);
 return hash.digest('hex').slice(0,VERSION_LENGTH);
}

const kindOf=name=>name.endsWith('.js')?'js':name.endsWith('.html')?'html':'css';

export function readSources(dir){
 return readdirSync(dir,{withFileTypes:true})
  .filter(e=>e.isFile()&&/\.(js|css|html)$/.test(e.name))
  .map(e=>({name:e.name,kind:kindOf(e.name),text:readFileSync(join(dir,e.name),'utf8')}));
}

export function checkVersions(files){
 const version=contentVersion(files),names=new Set(files.map(f=>f.name)),problems=[];
 for(const f of files)for(const ref of findReferences(f.text,f.kind)){
  if(!names.has(ref.target))problems.push(`${f.name}: ${ref.target} does not exist`);
  else if(ref.version!==version)problems.push(`${f.name}: ${ref.target} has ${ref.version?`v=${ref.version}`:'no version'}, expected v=${version}`);
 }
 return problems;
}

function main(args){
 const dist=fileURLToPath(new URL('../dist/',import.meta.url));
 const files=readSources(dist);
 if(args.includes('--check')){
  const problems=checkVersions(files);
  if(problems.length){console.error(problems.join('\n')+'\nRun: node scripts/version-assets.mjs');process.exit(1);}
  console.log(`Versions OK (v=${contentVersion(files)})`);
  return;
 }
 const version=contentVersion(files);let changed=0;
 for(const f of files){
  const next=applyVersion(f.text,version,f.kind);
  if(next!==f.text){writeFileSync(join(dist,f.name),next);changed++;}
 }
 console.log(`v=${version} · ${changed} file(s) updated`);
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href)main(process.argv.slice(2));
