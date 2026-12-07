import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {buildClone,baseline} from '../.prographics-release/invoice-status-20261022/current-clone/operational-clone.mjs';
const db=await buildClone(),book='5aa43665-08da-4ee3-ae01-5bf298caa66e',org='51c83c73-b406-4cfa-9626-b600b3c30236';
const results=[];
const identities=Object.fromEntries(baseline.identities.map(x=>[x.name,x]));
const as=async name=>{await db.exec('reset role');const i=identities[name];assert(i,'Missing actual role fixture '+name);await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[i.id,JSON.stringify({sub:i.id,email:i.email,role:'authenticated',app_metadata:i.app_metadata})]);await db.exec('set role authenticated');};
const hash=async()=>JSON.stringify((await db.query("select (select md5(string_agg(to_jsonb(j)::text,'' order by id)) from prographics_accounting.journals j) journals,(select md5(string_agg(to_jsonb(l)::text,'' order by id)) from prographics_accounting.lines l) lines")).rows);
async function reject(fn,pattern){await db.exec('savepoint negative');let error;try{await fn()}catch(e){error=e;await db.exec('rollback to negative')}await db.exec('release negative');assert(error,'Expected rejection');assert.match(error.message,pattern);}
async function test(name,fn){await db.exec('reset role');await db.exec('begin');try{const before=await hash();await fn();await db.exec('reset role');assert.equal(await hash(),before);results.push(name);console.log('PASS '+name)}finally{await db.exec('rollback');}}
async function invoice(status='sent'){
 const id=randomUUID();await db.query("insert into public.invoices(id,org_id,user_id,invoice_number,doc_type,status,customer_name,customer_email,issue_date,subtotal_cents,tax_cents,total_cents,line_items,artwork_urls,sent_at) values($1,$2,$3,'TEST-VOID-8751','invoice',$4,'LOCAL ONLY Key Guys','fixture@example.invalid','2026-12-02',91200,8231,99431,$5,$6,now())",[id,org,identities.Dave.id,status,JSON.stringify([{item:'Brochure',desc:'Preserved original detail',qty:250,price:0.75}]),JSON.stringify([{name:'LOCAL proof',url:'https://example.invalid/private-proof'}])]);return id;
}
const preview=async id=>(await db.query('select public.prographics_invoice_void_preview($1,$2) r',[book,id])).rows[0].r;
const voided=async(id,p,confirmation={first:true,second:true,typed:'VOID TEST-VOID-8751'})=>(await db.query('select public.prographics_void_invoice($1,$2,$3,$4) r',[book,id,p.fingerprint,confirmation])).rows[0].r;
try{
 await db.exec(fs.readFileSync('supabase/migrations/20261207034203_prographics_operational_invoice_void_only.sql','utf8'));
 await test('Dave can void a sent invoice, preserve every original field and artwork, and retry without duplicate events',async()=>{
  const id=await invoice();const before=(await db.query('select to_jsonb(i) r from public.invoices i where id=$1',[id])).rows[0].r;
  await as('Dave');const p=await preview(id),a=await voided(id,p),retry=await voided(id,p);assert.equal(a.status,'void');assert(retry.already_void);
  await reject(()=>db.query('select public.prographics_invoice_void_history($1,$2)',[book,id]),/denied|role|access/i);
  await db.exec('reset role');const after=(await db.query('select * from public.invoices where id=$1',[id])).rows[0];assert.equal(after.invoice_number,before.invoice_number);assert.equal(after.customer_name,'');assert.equal(Number(after.total_cents),0);assert.deepEqual(after.line_items,[]);
  const reviews=(await db.query('select * from prographics_accounting.operational_reviews where source_id=$1',[id])).rows;assert.equal(reviews.length,1);assert.deepEqual(reviews[0].original,before);assert.equal(reviews[0].accounting_context.accounting_changed,false);
 });
 await test('Betty authorized poster can void an issued invoice without modifying accounting',async()=>{const id=await invoice();await as('Betty');const p=await preview(id);assert.equal((await voided(id,p)).status,'void');});
 await test('Missing confirmations and stale fingerprints cannot void an invoice',async()=>{
  const id=await invoice();await as('Dave');const p=await preview(id);await reject(()=>voided(id,p,{first:true,second:false,typed:'VOID TEST-VOID-8751'}),/three/);await reject(()=>voided(id,{fingerprint:'stale'}),/changed/);assert.equal((await preview(id)).status,'sent');
 });
 await test('Paid invoice void preserves the payment and its linked original journal',async()=>{
  const id=await invoice('paid'),pay=randomUUID(),j=(await db.query('select id from prographics_accounting.journals where book_id=$1 limit 1',[book])).rows[0].id;
  await db.query("insert into public.ledger_payments(id,org_id,user_id,invoice_id,amount_cents,method,paid_on) values($1,$2,$3,$4,99431,'Check','2026-12-02')",[pay,org,identities.Betty.id,id]);
  await db.query("insert into prographics_accounting.source_links(book_id,source_table,source_id,journal_id,source_fingerprint) select $1,'invoices',$2,$3,md5(to_jsonb(i)::text) from public.invoices i where i.id=$2",[book,id,j]);
  await as('Dave');await voided(id,await preview(id));await db.exec('reset role');assert.equal(Number((await db.query('select count(*) n from public.ledger_payments where id=$1',[pay])).rows[0].n),1);assert.equal((await db.query("select journal_id from prographics_accounting.source_links where source_table='invoices' and source_id=$1",[id])).rows[0].journal_id,j);
 });
 fs.mkdirSync('.prographics-release/invoice-void-20261206',{recursive:true});fs.writeFileSync('.prographics-release/invoice-void-20261206/database-acceptance.json',JSON.stringify({passed:results,production_mutations:false},null,2));
}catch(e){console.error('FAIL',e.message,e.where||'');process.exitCode=1}finally{await db.close();}
