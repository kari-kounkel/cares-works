import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {spawnSync} from 'node:child_process';
const dir='private/hosted/mission-perspectives-20261206',stage=path.resolve(dir,'source'),baseline=JSON.parse(fs.readFileSync(dir+'/baseline.json'));
const added=['src/MissionPerspectives.jsx','src/mission-perspectives.mjs','src/mission-perspectives.css'];
for(const f of added)fs.copyFileSync(f,stage+'/'+f);
let main=fs.readFileSync(stage+'/src/main.jsx','utf8');
if(!main.includes("import MissionPerspectives")){
 main="import MissionPerspectives from './MissionPerspectives';\n"+main;
 main=main.replace("const pages=['Today'","const pages=['The Week','The Queue','The Vault','Today'");
 main=main.replace("return pages.includes(value)?value:'Today'","return pages.includes(value)?value:'The Week'");
 main=main.replace('href="#Today" aria-label="FlowSuite KARI Today"','href="#The%20Week" aria-label="FlowSuite KARI Mission Control"');
 main=main.replace("!['Today','Email'].includes(page)","!['Today','Email','The Week','The Queue','The Vault'].includes(page)");
 main=main.replace("{page==='Calendar'&&", "{['The Week','The Queue','The Vault'].includes(page)&&<MissionPerspectives view={page} records={records} activity={snapshot.activity} request={discoveryRequest} refresh={refresh} search={search}/>}\n{page==='Calendar'&&");
 fs.writeFileSync(stage+'/src/main.jsx',main);
}
const changed=[...added,'src/main.jsx'];
for(const f of baseline.files.filter(f=>!changed.includes(f.file)))if(createHash('sha1').update(fs.readFileSync(stage+'/'+f.file)).digest('hex')!==f.sha)throw Error('Unrelated source changed: '+f.file);
const env=JSON.parse(fs.readFileSync('private/hosted/bambooty-barometer-20261128/public-build-config.json'));
const b=spawnSync(process.execPath,[path.resolve('node_modules/vite/bin/vite.js'),'build'],{cwd:stage,env:{...process.env,...env},encoding:'utf8',windowsHide:true});fs.writeFileSync(dir+'/build.log',b.stdout+'\n'+b.stderr);if(b.status)throw Error(b.stderr);
fs.writeFileSync(dir+'/changes.json',JSON.stringify({baseline:baseline.deployment,changed,preserved:baseline.files.length-1,freshSourceBuilt:true},null,2));console.log(JSON.stringify({build:'passed',changed,preserved:baseline.files.length-1}));
