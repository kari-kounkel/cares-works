import fs from 'node:fs';import assert from 'node:assert/strict';import {buildClone} from '../.prographics-release/invoice-status-20261022/current-clone/operational-clone.mjs';
const db=await buildClone(),book='5aa43665-08da-4ee3-ae01-5bf298caa66e',actor='7ee067cc-b907-450b-82a2-a6ee64f10a1f',original='3c2139d8-7436-4bce-a589-77fb1880de39',copy='90a248ee-c1e0-4cea-8830-ca131b343e95';
try{await db.exec('begin');
 for(const id of [original,copy])await db.query("insert into prographics_accounting.bank_visibility_events(book_id,bank_id,action,actor,note,snapshot) select $1,id,'dismiss',$2,'Kari directed removal of pre-September30 unreconciled leftovers from working lists on December2.',to_jsonb(e) from ledger_entries e where id=$3",[book,actor,id]);
 const hash=async()=>(await db.query("select (select md5(string_agg(to_jsonb(e)::text,'' order by id)) from ledger_entries e) entries,(select md5(string_agg(to_jsonb(r)::text,'' order by id)) from ledger_reconciliations r) recs,(select md5(string_agg(to_jsonb(j)::text,'' order by id)) from prographics_accounting.journals j) journals")).rows;
 const before=await hash(),sql=fs.readFileSync('.prographics-release/citi-reconciliation-20261202/restore-original-citi-nova.sql','utf8');await db.exec(sql);await db.exec(sql);
 assert.equal((await db.query('select action from prographics_accounting.bank_visibility_events where bank_id=$1 order by id desc limit 1',[original])).rows[0].action,'restore');
 assert.equal((await db.query('select action from prographics_accounting.bank_visibility_events where bank_id=$1 order by id desc limit 1',[copy])).rows[0].action,'dismiss');assert.deepEqual(await hash(),before);await db.exec('rollback');
 console.log('PASS isolated Citi restore: original only, duplicate stays dismissed, safe retry; every transaction/reconciliation/journal unchanged.');
}catch(e){console.error(e.message,e.where||'');process.exitCode=1}finally{await db.close()}
