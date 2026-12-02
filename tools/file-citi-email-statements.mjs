import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {serviceEnvironment,vercel,PROJECT} from './mmp-runtime.mjs';
const require=createRequire(import.meta.url),{createClient}=require('@supabase/supabase-js');
const org='51c83c73-b406-4cfa-9626-b600b3c30236',kari='7ee067cc-b907-450b-82a2-a6ee64f10a1f',dir='C:/Users/kari/Documents/Codex/2026-10-12/rhi/citi-email-files',out='.prographics-release/citi-email-20261202';
const files=[['September 22.pdf','9be6c940-1302-4f87-8e5a-1eecf5f6f519','0382','2026-08-25','2026-09-22'],['October 22.pdf','9be6c940-1302-4f87-8e5a-1eecf5f6f519','0382','2026-09-23','2026-10-22'],['November 23.pdf','9be6c940-1302-4f87-8e5a-1eecf5f6f519','0382','2026-10-23','2026-11-23'],['September 17.pdf','e959ae6d-8643-4f6d-ab3d-e226fb443e73','4360','2026-08-20','2026-09-17'],['October 19.pdf','e959ae6d-8643-4f6d-ab3d-e226fb443e73','4360','2026-09-18','2026-10-19'],['November 18.pdf','e959ae6d-8643-4f6d-ab3d-e226fb443e73','4360','2026-10-20','2026-11-18'],['November 17.pdf','1857e72a-ef7c-4691-9a14-63384c7c6842','0058','2026-10-17','2026-11-17']];
fs.mkdirSync(out,{recursive:true});const env=await serviceEnvironment(),opts={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_KEY,opts),anon=(await vercel('/v1/projects/'+PROJECT+'/env/'+env.env.find(e=>e.key==='VITE_SUPABASE_ANON_KEY'&&e.target.includes('production')).id)).value.trim(),client=createClient(process.env.SUPABASE_URL,anon,opts);
async function read(table){let rows=[];for(let offset=0;;offset+=1000){const r=await client.from(table).select('*').eq('org_id',org).order('id').range(offset,offset+999);assert.ifError(r.error);rows.push(...r.data);if(r.data.length<1000)return rows;}}
const digest=x=>crypto.createHash('sha256').update(Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
try{
 const user=await admin.auth.admin.getUserById(kari);assert.ifError(user.error);const l=await admin.auth.admin.generateLink({type:'magiclink',email:user.data.user.email});assert.ifError(l.error);const auth=await client.auth.verifyOtp({type:'magiclink',token_hash:l.data.properties.hashed_token});assert.ifError(auth.error);assert.equal(auth.data.user.id,kari);
 const before={entries:await read('ledger_entries'),reconciliations:await read('ledger_reconciliations'),accounts:await read('ledger_accounts')};fs.writeFileSync(out+'/baseline.private.json',JSON.stringify(before));
 const result=[];
 for(const [name,account,last,start,end] of files){
  const bytes=fs.readFileSync(dir+'/'+name),text=fs.readFileSync(dir+'/'+name.replace('.pdf','.txt'),'utf8');assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert(text.includes('Account number ending in: '+last));if(last==='0058')assert(text.includes('Digital account number ending in 8983'));
  const hash=digest(bytes),path=`${org}/statements/bank/${account}/${hash}.pdf`;
  const exists=await client.from('pg_bank_statements').select('*').eq('org_id',org).eq('account_id',account).eq('sha256',hash);assert.ifError(exists.error);
  let id=exists.data[0]?.id;
  const legacyHash=crypto.createHash('sha256').update(JSON.stringify(bytes)).digest('hex');
  if(!id){const prior=await client.from('pg_bank_statements').select('id').eq('org_id',org).eq('account_id',account).eq('sha256',legacyHash);assert.ifError(prior.error);if(prior.data.length)throw Error('Existing serialized-byte fingerprint requires the separately approved document correction. No duplicate indexed record created.');}
  if(!id){const up=await client.storage.from('org-docs').upload(path,bytes,{contentType:'application/pdf',upsert:false});if(up.error&&!/duplicate|already exists/i.test(up.error.message))throw up.error;const r=await client.rpc('pg_index_bank_statement',{p_org:org,p_account:account,p_start:start,p_end:end,p_hash:hash,p_name:`Citi ${last} — ${end} — ${name}`,p_begin:null,p_finish:null});assert.ifError(r.error);assert(r.data);id=r.data;}
  const back=await client.from('pg_bank_statements').select('*').eq('id',id).single();assert.ifError(back.error);assert.equal(back.data.account_id,account);assert.equal(back.data.period_start,start);assert.equal(back.data.period_end,end);
  const download=await client.storage.from('org-docs').download(path);assert.ifError(download.error);assert.equal(digest(Buffer.from(await download.data.arrayBuffer())),hash);
  result.push({name,account,last,start,end,id,sha256:hash});console.log('Verified original PDF: Citi '+last+' '+end);
 }
 const account='1857e72a-ef7c-4691-9a14-63384c7c6842',old=before.accounts.find(a=>a.id===account);assert(['8983','0058'].includes(old.last_four));
 if(old.last_four==='8983'){const changed=await client.from('ledger_accounts').update({name:'Citi Card 0058 (formerly 8983)',last_four:'0058',info_note:[old.info_note,'Replacement card: formerly 8983; November 17, 2026 original Citi statement confirms current 0058 and former digital account 8983. Existing account identity, feed IDs and history retained.'].filter(Boolean).join('\n')}).eq('org_id',org).eq('id',account).eq('last_four','8983').select('*').single();assert.ifError(changed.error);}
 const after={entries:await read('ledger_entries'),reconciliations:await read('ledger_reconciliations'),accounts:await read('ledger_accounts')};assert.equal(digest(after.entries),digest(before.entries),'Transaction data changed during document filing');assert.equal(digest(after.reconciliations),digest(before.reconciliations),'Reconciliation data changed');
 for(const a of after.accounts){const original=before.accounts.find(b=>b.id===a.id);if(a.id===account){const omit=({name,last_four,info_note,...r})=>r;assert.deepEqual(omit(a),omit(original));assert.equal(a.last_four,'0058');}else assert.deepEqual(a,original);}
 fs.writeFileSync(out+'/receipt.private.json',JSON.stringify({sourceMessage:'1a238db3b98a4b19',files:result,verifiedAt:new Date().toISOString(),transactionsUnchanged:true,reconciliationsUnchanged:true,bankFeedFieldsUnchanged:true},null,2));console.log('PASS: seven original PDFs read back byte-for-byte; existing Citi account renamed without changing feed IDs; all transactions/reconciliations and other accounts unchanged.');
}finally{await client.auth.signOut({scope:'local'});}
