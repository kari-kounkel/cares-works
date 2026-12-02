import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {serviceEnvironment,vercel,PROJECT} from './mmp-runtime.mjs';
import {bankProjection} from '../.prographics-release/reconciliation-reset-20261202/source/src/lib/prographicsBankMatching.js';
import {reconciliationImports} from '../.prographics-release/reconciliation-reset-20261202/source/src/lib/prographicsReconciliationImports.js';
const require=createRequire(import.meta.url),{createClient}=require('@supabase/supabase-js'),p=await serviceEnvironment(),opts={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_KEY,opts);
const anon=(await vercel('/v1/projects/'+PROJECT+'/env/'+p.env.find(e=>e.key==='VITE_SUPABASE_ANON_KEY'&&e.target.includes('production')).id)).value.trim(),client=createClient(process.env.SUPABASE_URL,anon,opts),org='51c83c73-b406-4cfa-9626-b600b3c30236',book='5aa43665-08da-4ee3-ae01-5bf298caa66e';
try{
 const u=await admin.auth.admin.getUserById('dac1a99f-ba29-4d65-bda7-9e1ec3668d30');assert.ifError(u.error);const l=await admin.auth.admin.generateLink({type:'magiclink',email:u.data.user.email});assert.ifError(l.error);assert.ifError((await client.auth.verifyOtp({type:'magiclink',token_hash:l.data.properties.hashed_token})).error);
 const rpc=async(name,args)=>{const r=await client.rpc(name,args);assert.ifError(r.error);return r.data};
 const read=async(table)=>{let result=[];for(let page=0;;page++){const r=await client.from(table).select('*').eq('org_id',org).order('id').range(page*1000,page*1000+999);assert.ifError(r.error);result.push(...r.data);if(r.data.length<1000)return result}};
 const [rows,accounts,classifications,review,visibility,providerChanges,reconciliations]=await Promise.all([read('ledger_entries'),read('ledger_accounts'),rpc('prographics_classifications',{org,operation:'list',payload:{}}),rpc('prographics_bank_review',{book,operation:'list',payload:{}}),rpc('prographics_bank_visibility',{book,operation:'list',payload:{}}),read('pg_bank_provider_events'),read('ledger_reconciliations')]);
 const state={...review,visibility,providerChanges},projected=bankProjection(rows,state),pending=new Set(review.pending),dismissed=new Set(visibility.dismissed),decisions=new Set(review.decisions.map(d=>d.bank_id));
 const result=[];
 for(const account of accounts.filter(a=>!a.archived&&['bank','credit_card','loan'].includes(a.account_type)))for(const ending of ['2026-10-12','2026-10-30','2026-11-30']){
  const prior=reconciliations.filter(r=>r.account_id===account.id&&r.statement_ending_date<ending).sort((a,b)=>b.statement_ending_date.localeCompare(a.statement_ending_date))[0];
  const books=projected.filter(r=>r.account_id===account.id),imports=rows.filter(r=>r.account_id===account.id&&r.source_hash&&r.entry_date<=ending&&pending.has(r.id)&&!dismissed.has(r.id)&&!decisions.has(r.id));
  const view=reconciliationImports(imports,books,classifications,account.id,state,prior?.statement_ending_date);
  const checklist=[...books,...view.ready].filter(r=>r.entry_date<=ending&&!r.cleared_confirmed&&!r.reconciliation_id&&r.match_status!=='reconciled');
  result.push({account:account.name,ending,rows:checklist.length,entries:checklist.map(r=>({id:r.id,date:r.entry_date,description:r.description,amount:r.amount_cents,dir:r.direction,category:r.statement_feed_category||classifications.find(c=>c.entry_id===r.id)?.category||r.category}))});
 }
 fs.mkdirSync('.prographics-release/reconciliation-reset-20261202',{recursive:true});fs.writeFileSync('.prographics-release/reconciliation-reset-20261202/live-inventory.private.json',JSON.stringify({accounts,result,rows,classifications,review:state,reconciliations}));
 console.log(JSON.stringify(result.map(r=>({account:r.account,date:r.ending,count:r.rows,...(r.account==='CorTrust Checking'&&r.ending==='2026-10-12'?{entries:r.entries}:{})}))));
}finally{await client.auth.signOut({scope:'local'})}
