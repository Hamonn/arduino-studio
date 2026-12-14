#!/usr/bin/env node
// Runs the browser E2E suites against a local run.sh server in headless Chromium.
//   node tests/e2e/run.mjs              all suites
//   node tests/e2e/run.mjs sketch       only suites whose name contains "sketch"
// Set CHROME_BIN to use a specific Chromium/Chrome binary. Screenshots go to tests/e2e/output/.
import {findBrowser,startServer,openSession,OUTPUT} from './harness.mjs';

const SUITES=['smoke','circuits','preview','open-from-preview','sketch','sketch-nav'];

async function main(){
 const filter=process.argv[2];
 const selected=SUITES.filter(name=>!filter||name.includes(filter));
 if(!selected.length){console.error(`No suite matches "${filter}". Suites: ${SUITES.join(', ')}`);return 2;}
 const browser=findBrowser();
 if(!browser){console.error('No Chromium/Chrome found. Install one or set CHROME_BIN.');return 2;}

 const server=await startServer();
 const summary=[];
 try{
  for(const name of selected){
   console.log(`\n${name}`);
   const {default:suite}=await import(`./${name}.e2e.mjs`);
   const session=await openSession(browser,server.url);
   try{await suite(session);}
   catch(error){session.check('suite ran to completion',false,error.stack);}
   finally{await session.close();}
   summary.push({name,passed:session.results.filter(r=>r.ok).length,total:session.results.length});
  }
 }finally{server.stop();}

 console.log('\nSummary');
 for(const s of summary)console.log(`  ${s.passed===s.total?'✔':'✖'} ${s.name}: ${s.passed}/${s.total}`);
 console.log(`Screenshots: ${OUTPUT}`);
 return summary.every(s=>s.passed===s.total)?0:1;
}

process.exitCode=await main();
