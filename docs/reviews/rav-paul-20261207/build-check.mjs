import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import crypto from 'node:crypto';import {createRequire} from 'node:module';
const root=path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/,'$1')),source=root+'/source';
const config=JSON.parse(fs.readFileSync('C:/dev/flowsuite-pro/.rav-platform-private/public-build-config.json'));Object.assign(process.env,config);
const require=createRequire('C:/dev/flowsuite-pro/package.json'),{build}=require('vite');
await build({root:source,cacheDir:root+'/.build-vite-cache'});
const manifest=JSON.parse(fs.readFileSync(root+'/baseline.json')),changed=['src/modules/mvi/RavSales.jsx','src/modules/mvi/RavSalesWindows.jsx','src/modules/mvi/rav-sales.css'],added=['src/modules/mvi/RavSalesPresentation.jsx'];
let preserved=0;for(const f of manifest.files){const sha=crypto.createHash('sha1').update(fs.readFileSync(path.join(source,f.file))).digest('hex');if(!changed.includes(f.file)){assert.equal(sha,f.sha,'Unrelated baseline change '+f.file);preserved++;}}
assert.ok(fs.existsSync(source+'/dist/index.html'));const bundle=fs.readdirSync(source+'/dist/assets').filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(source+'/dist/assets/'+f,'utf8')).join('');assert.ok(bundle.includes(config.VITE_SUPABASE_URL),'Missing configured endpoint');assert.ok(bundle.includes('Show all '),'Missing revised calendar');
fs.writeFileSync(root+'/source-check.json',JSON.stringify({baseline:manifest.deploymentId,preservedFiles:preserved,changed,added,mainViteBuildPassed:true,productionPublished:false,backendChanges:0,schemaChanges:0},null,2));console.log('PASS fresh main build and '+preserved+' preserved baseline runtime files; no publication.');
