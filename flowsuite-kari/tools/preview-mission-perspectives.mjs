import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {vercel} from '../../tools/mmp-runtime.mjs';
const dir='private/hosted/mission-perspectives-20261206',stage=path.resolve(dir,'source'),baseline=JSON.parse(fs.readFileSync(dir+'/baseline.json')),changes=JSON.parse(fs.readFileSync(dir+'/changes.json')),mode=process.argv[2]||'deploy';
if(mode==='status'){const c=JSON.parse(fs.readFileSync(dir+'/candidate.json')),d=await vercel('/v13/deployments/'+c.id);console.log(JSON.stringify({id:c.id,url:d.url,state:d.readyState}));process.exit();}
if(mode!=='deploy')throw Error('Preview only. Publication is not supported by this tool.');
if((await vercel('/v4/aliases/flowsuite-kari-preview.vercel.app')).deployment.id!==baseline.deployment)throw Error('Concurrent stable change; refresh baseline.');
if(!JSON.parse(fs.readFileSync(dir+'/browser-check.json')).passed)throw Error('Local browser gate required');
const env=JSON.parse(fs.readFileSync('private/hosted/bambooty-barometer-20261128/public-build-config.json'));
if(env.VITE_KARI_LOCAL!=='false'||!env.VITE_SUPABASE_URL?.includes('iavbdjouaqgpsyorkjdv'))throw Error('Wrong data environment');
const files=baseline.files.filter(f=>!changes.changed.includes(f.file));for(const f of files)if(createHash('sha1').update(fs.readFileSync(stage+'/'+f.file)).digest('hex')!==f.sha)throw Error('Preservation failed '+f.file);
for(const file of changes.changed){const b=fs.readFileSync(stage+'/'+file),sha=createHash('sha1').update(b).digest('hex');await vercel('/v2/files',{method:'POST',headers:{'Content-Type':'application/octet-stream','x-vercel-digest':sha,'Content-Length':String(b.length)},body:b});files.push({file,sha,size:b.length});}
const d=await vercel('/v13/deployments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'flowsuite-kari',project:baseline.project,autoAssignCustomDomains:false,files,env,build:{env},meta:{scope:'mission-control-isolated-review',sourceBaseline:baseline.deployment}})});
fs.writeFileSync(dir+'/candidate.json',JSON.stringify({id:d.id,url:d.url,project:baseline.project,baseline:baseline.deployment,files,previewOnly:true},null,2));console.log(JSON.stringify({id:d.id,url:d.url,previewOnly:true,stableUnchanged:true}));
