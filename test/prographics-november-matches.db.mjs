import fs from 'node:fs';import assert from 'node:assert/strict';
import {buildClone,baseline} from '../.prographics-release/invoice-status-20261022/current-clone/operational-clone.mjs';
const root='.prographics-release/november-reconciliation-20261202',e=JSON.parse(fs.readFileSync(root+'/evidence.private.json')),db=await buildClone(),book='5aa43665-08da-4ee3-ae01-5bf298caa66e';
const pairs=[['9f1f739c-8b7d-4be6-b947-1a3b3ed3e489','42be6fd2-b9d1-4b6e-b276-f78ad73c7459'],['65ee0049-9e81-4b5d-88f0-b98bfca7c9e6','5cc26d6d-95b2-4bfa-902f-ab05f35eaa6f'],['72666930-0a73-4158-ae8f-75d11d745144','c2cd456e-6668-42ce-ac35-44fc9b4f4bf3']];
try{
 await db.exec(fs.readFileSync(root+'/bank-functions.private.sql','utf8'));
 await db.exec('begin');
 // The October clone has no November invoice/payment documents. These detached local
 // fixtures exercise matching only; live payment/customer evidence is inspected separately.
 for(const row of e.snapshot.november.filter(r=>pairs.flat().includes(r.id)))await db.query('insert into public.ledger_entries select * from jsonb_populate_record(null::public.ledger_entries,$1) on conflict(id) do nothing',[{...row,payment_id:null,invoice_id:null}]);
 const hashes=async()=>(await db.query("select (select md5(string_agg(to_jsonb(e)::text,'' order by id)) from public.ledger_entries e) entries,(select md5(string_agg(to_jsonb(j)::text,'' order by id)) from prographics_accounting.journals j) journals,(select md5(string_agg(to_jsonb(l)::text,'' order by id)) from prographics_accounting.lines l) lines,(select md5(string_agg(to_jsonb(r)::text,'' order by id)) from public.ledger_reconciliations r) reconciliations")).rows;
 const before=await hashes(),betty=baseline.identities.find(i=>i.name==='Betty');
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[betty.id]);await db.exec('set role authenticated');
 for(const [bank_id,target] of pairs){
  const fingerprints=(await db.query("select public.prographics_bank_review($1,'list','{}') r",[book])).rows[0].r.fingerprints;
  const payload={bank_id,target_ids:[target],fingerprints,note:'Verified source association only: existing check number or TH Marine invoice 8746 payment; dates retained, no new posting or clearing.'};
  const a=(await db.query("select public.prographics_bank_review($1,'match',$2) r",[book,payload])).rows[0].r;
  assert.equal(a.kind,'matched');const b=(await db.query("select public.prographics_bank_review($1,'match',$2) r",[book,payload])).rows[0].r;assert.equal(b.retry,true);
 }
 await db.exec('reset role');assert.deepEqual(await hashes(),before);await db.exec('rollback');
 console.log('PASS actual Betty role: three supported source matches, safe retries, unchanged entries/journals/GL/reconciliations. Isolated clone only.');
}finally{await db.close()}
