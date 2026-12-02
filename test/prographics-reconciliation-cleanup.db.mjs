import fs from 'node:fs';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {buildClone,baseline} from '../.prographics-release/invoice-status-20261022/current-clone/operational-clone.mjs';
const db=await buildClone(),book='5aa43665-08da-4ee3-ae01-5bf298caa66e',org='51c83c73-b406-4cfa-9626-b600b3c30236',betty=baseline.identities.find(i=>i.name==='Betty'),a=randomUUID(),b=randomUUID();
try{
 await db.exec(fs.readFileSync('supabase/migrations/20261202212945_prographics_remove_unreconciled_duplicates.sql','utf8'));
 await db.exec(fs.readFileSync('supabase/migrations/20261202213651_prographics_statement_working_sets.sql','utf8'));
 for(const id of [a,b])await db.query("insert into ledger_entries(id,org_id,user_id,account_id,entry_date,direction,amount_cents,description,cleared_confirmed) values($1,$2,$3,'46091f16-b1f8-431a-8175-c730970a315c','2026-10-01','out',100,'LOCAL duplicate only',false)",[id,org,betty.id]);
 const before=(await db.query('select to_jsonb(e) r from ledger_entries e where id=$1',[a])).rows[0].r;
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[betty.id]);await db.exec('set role authenticated');
 assert(Array.isArray((await db.query('select prographics_statement_working_sets($1) r',[book])).rows[0].r));
 const call=ids=>db.query('select prographics_remove_unreconciled($1,$2) r',[book,ids]);
 assert.deepEqual((await call([a])).rows[0].r.removed_ids,[a]);await call([a]);
 await db.exec('reset role');assert.deepEqual((await db.query('select to_jsonb(e) r from ledger_entries e where id=$1',[a])).rows[0].r,before);
 assert.equal(Number((await db.query('select count(*) n from prographics_accounting.bank_visibility_events where bank_id=$1',[a])).rows[0].n),1);
 await db.query('update ledger_entries set cleared_confirmed=true where id=$1',[b]);
 await db.exec('set role authenticated');await db.exec('begin');await db.exec('savepoint denial');let denied=false;try{await call([a,b])}catch(e){denied=/cleared|reconciled/i.test(e.message);await db.exec('rollback to denial')}assert(denied);await db.exec('rollback');
 await db.exec('begin');await db.exec('savepoint tenant');denied=false;try{await db.query('select prographics_remove_unreconciled($1,$2)',[randomUUID(),[a]])}catch{denied=true;await db.exec('rollback to tenant')}assert(denied);await db.exec('rollback');
 console.log('PASS actual Betty role: remove manual duplicate, source unchanged, safe retry, cleared-item atomic rejection, tenant isolation. Local synthetic rows only.');
}catch(e){console.error(e.message,e.where||'');process.exitCode=1}finally{await db.close()}
