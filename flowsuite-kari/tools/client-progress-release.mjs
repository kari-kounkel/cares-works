import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {spawnSync} from 'node:child_process';
import {vercel} from '../../tools/mmp-runtime.mjs';import {keys,URL} from './hosted-config.mjs';
const dir='private/hosted/client-progress-20261127',baseline='dpl_Dc4wanCNCvexjzDn4e3qpxwhfc7z',project='prj_nYvB0otIeyWqWvRFeP0Ue7VmKu15',alias='flowsuite-kari-preview.vercel.app',mode=process.argv[2]||'prepare';
const overlays={'src/Clients.jsx':'tools/patches/client-progress-Clients.jsx','src/ClientProgressPreview.jsx':'src/ClientProgressPreview.jsx','src/client-progress.mjs':'src/client-progress.mjs','src/client-progress-preview.css':'src/client-progress-preview.css'};
const sha=b=>createHash('sha1').update(b).digest('hex');fs.mkdirSync(dir,{recursive:true});
if(mode==='status'){const c=JSON.parse(fs.readFileSync(dir+'/candidate.json'));const r=await vercel('/v13/deployments/'+c.id);console.log(JSON.stringify({id:r.id,url:r.url,state:r.readyState}));process.exit()}
if(mode==='publish'){
 const c=JSON.parse(fs.readFileSync(dir+'/candidate.json')),gate=JSON.parse(fs.readFileSync(dir+'/candidate-browser-check.json'));
 if(!gate.passed||gate.origin!=='https://'+c.url)throw Error('Candidate browser gate missing');
 if((await vercel('/v13/deployments/'+c.id)).readyState!=='READY')throw Error('Candidate not ready');
 if((await vercel('/v4/aliases/'+alias)).deployment.id!==baseline)throw Error('Concurrent baseline change');
 await vercel('/v2/deployments/'+c.id+'/aliases',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({alias})});
 if((await vercel('/v4/aliases/'+alias)).deployment.id!==c.id)throw Error('Alias readback failed');
 fs.writeFileSync(dir+'/published.json',JSON.stringify({id:c.id,alias,baseline,at:new Date().toISOString()}));console.log('Published '+c.id);process.exit();
}
if((await vercel('/v4/aliases/'+alias)).deployment.id!==baseline)throw Error('Concurrent baseline change');
const prior=JSON.parse(fs.readFileSync('private/hosted/task-filters-20261127/candidate.json'));if(prior.id!==baseline)throw Error('Unexpected baseline manifest');
const stage=path.resolve(dir+'/source'),refs=prior.files;fs.mkdirSync(stage,{recursive:true});
for(const f of refs){if(f.file.includes('..')||path.isAbsolute(f.file)||/private|\.env/.test(f.file))throw Error('Unsafe source');let bytes;for(const root of ['private/hosted/task-filters-20261127/source']){const p=path.join(root,f.file);if(fs.existsSync(p)){const b=fs.readFileSync(p);if(sha(b)===f.sha){bytes=b;break}}}if(!bytes){const r=await vercel('/v8/deployments/'+baseline+'/files/'+f.sha);bytes=Buffer.from(r.data,'base64')}if(sha(bytes)!==f.sha)throw Error('Source mismatch '+f.file);fs.mkdirSync(path.dirname(stage+'/'+f.file),{recursive:true});fs.writeFileSync(stage+'/'+f.file,bytes);}
for(const [target,source] of Object.entries(overlays))fs.copyFileSync(source,stage+'/'+target);
const {anon,service}=keys(),env={VITE_SUPABASE_URL:URL,VITE_SUPABASE_ANON_KEY:anon,VITE_KARI_LOCAL:'false'},modules=path.resolve('node_modules');if(!fs.existsSync(stage+'/node_modules'))fs.symlinkSync(modules,stage+'/node_modules','junction');
const built=spawnSync(process.execPath,[modules+'/vite/bin/vite.js','build'],{cwd:stage,env:{...process.env,...env},encoding:'utf8',windowsHide:true});fs.writeFileSync(dir+'/build.log',built.stdout+'\n'+built.stderr);if(built.status!==0)throw Error('Build failed '+built.stderr);
const output=fs.readdirSync(stage+'/dist/assets').filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(stage+'/dist/assets/'+f,'utf8')).join('\n');if(!output.includes('Client task checklist')||output.includes(service)||output.includes('12,858.48'))throw Error('Output privacy/content gate failed');
const files=refs.filter(f=>!Object.hasOwn(overlays,f.file));for(const f of files)if(sha(fs.readFileSync(stage+'/'+f.file))!==f.sha)throw Error('Unrelated file changed');
fs.writeFileSync(dir+'/source-verification.json',JSON.stringify({baseline,preservedFiles:files.length,overlays:Object.keys(overlays),freshBuild:true}));
if(mode==='prepare'){console.log('Prepared and built; preserved '+files.length+' baseline files');process.exit()}
if(mode!=='stage')throw Error('Unknown release mode');
const local=JSON.parse(fs.readFileSync(dir+'/local-browser-check.json'));if(!local.passed)throw Error('Local gate failed');
for(const file of Object.keys(overlays)){const bytes=fs.readFileSync(stage+'/'+file),digest=sha(bytes);await vercel('/v2/files',{method:'POST',headers:{'Content-Type':'application/octet-stream','x-vercel-digest':digest,'Content-Length':String(bytes.length)},body:bytes});files.push({file,sha:digest,size:bytes.length})}
const p=await vercel('/v9/projects/'+project);if(p.name!=='flowsuite-kari')throw Error('Wrong project');if((await vercel('/v4/aliases/'+alias)).deployment.id!==baseline)throw Error('Concurrent baseline change');
const c=await vercel('/v13/deployments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:p.name,project,autoAssignCustomDomains:false,files,env,build:{env},projectSettings:{framework:'vite',buildCommand:'npm run build',installCommand:'npm ci',outputDirectory:'dist'},meta:{scope:'private-client-progress-preview',sourceBaseline:baseline}})});
fs.writeFileSync(dir+'/candidate.json',JSON.stringify({id:c.id,url:c.url,baseline,files,overlays:Object.keys(overlays),sourceBuilt:true},null,2));console.log(JSON.stringify({id:c.id,url:c.url}));
