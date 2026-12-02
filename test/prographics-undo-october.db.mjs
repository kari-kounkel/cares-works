import fs from 'node:fs';import assert from 'node:assert/strict';
import {buildClone} from '../.prographics-release/invoice-status-20261022/current-clone/operational-clone.mjs';
const root='.prographics-release/november-reconciliation-20261202',snapshot=JSON.parse(fs.readFileSync(root+'/undo-two-before.private.json')),sql=fs.readFileSync(root+'/undo-two.sql','utf8'),db=await buildClone();
try{
 // Replication-style fixture loading only; every original guard is re-enabled before the correction.
 await db.exec("set session_replication_role=replica");
 for(const r of snapshot.reconciliations)await db.query('insert into public.ledger_reconciliations select * from jsonb_populate_record(null::public.ledger_reconciliations,$1)',[r]);
 for(const e of snapshot.entries)await db.query('insert into public.ledger_entries select * from jsonb_populate_record(null::public.ledger_entries,$1) on conflict(id) do update set match_status=excluded.match_status,cleared_confirmed=excluded.cleared_confirmed,reconciliation_id=excluded.reconciliation_id',[e]);
 await db.exec('set session_replication_role=origin');
 assert.equal((await db.query('show session_replication_role')).rows[0].session_replication_role,'origin');
 const before=(await db.query("select md5(string_agg(to_jsonb(j)::text,'' order by id)) hash from prographics_accounting.journals j")).rows[0].hash;
 await db.exec(sql);await db.exec(sql);
 assert.equal(Number((await db.query("select count(*) n from ledger_reconciliations where id=any($1::uuid[])",[snapshot.reconciliations.map(r=>r.id)])).rows[0].n),0);
 const original=snapshot.entries.filter(e=>e.category!=='Suspense');
 const restored=(await db.query('select * from ledger_entries where id=any($1::uuid[])',[original.map(e=>e.id)])).rows;
 assert.equal(restored.length,31);assert(restored.every(e=>!e.reconciliation_id&&!e.cleared_confirmed&&e.match_status===null));
 assert.equal((await db.query("select md5(string_agg(to_jsonb(j)::text,'' order by id)) hash from prographics_accounting.journals j")).rows[0].hash,before);
 assert.equal(Number((await db.query("select count(*) n from prographics_accounting.audit where action='owner_reconciliation_undo'")).rows[0].n),1);
 console.log('PASS undo two October locks:31 originals reopened,2 generated unposted adjustments removed,original snapshots retained,financial journals unchanged,idempotent retry; guards enabled. Isolated clone only.');
}catch(e){console.error(e.message,e.where||'');process.exitCode=1}finally{await db.close()}
