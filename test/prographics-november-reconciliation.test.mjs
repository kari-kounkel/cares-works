import fs from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {reconciliationImports} from '../.prographics-release/november-reconciliation-20261202/source/src/lib/prographicsReconciliationImports.js';
const evidence=JSON.parse(fs.readFileSync('.prographics-release/november-reconciliation-20261202/evidence.private.json'));
const rows=evidence.snapshot.november,cor='46091f16-b1f8-431a-8175-c730970a315c';
const review={...evidence.review.review,visibility:evidence.review.visibility,providerChanges:evidence.events.map(e=>({...e,source_hash:rows.find(r=>r.id===e.id).source_hash}))};
test('November uses provider removal evidence, not an exact-date guess',()=>{
 const imports=rows.filter(r=>r.source_hash&&r.account_id===cor);
 const result=reconciliationImports(imports,[],evidence.categories,cor,review,'2026-10-12');
 const selectable=new Set(result.ready.map(r=>r.id));
 assert(selectable.has('05b35577-9d02-47b3-90d6-584fec94d5e6')); // November 9 posted T-Mobile
 assert(!selectable.has('5674daed-6127-40dc-974a-cd2f3224eed7')); // November 7 removed pending copy
 assert(selectable.has('2d9c85f0-df2e-4491-84a6-01c151fac466'));
 assert(!selectable.has('34a57153-b4ae-4a9d-b7fd-61be80f58949'));
 assert.equal(result.ready.find(r=>r.id==='05b35577-9d02-47b3-90d6-584fec94d5e6').statement_feed_category,'Phone');
 assert.equal(result.ready.find(r=>r.id==='c64eb5ba-1e51-4c1b-aec8-8644695a9971').statement_feed_category,'Advertising');
 assert.equal(result.ready.length,27);
 assert.equal(new Set(result.ready.map(r=>r.id)).size,result.ready.length);
});
test('A recurring amount in old books does not hide a new month; missing categories do not block clearing',()=>{
 const row=rows.find(r=>r.id==='38d4e3d3-8148-45e4-9890-685f31aebff6');
 const old={...row,id:'old',entry_date:'2026-07-02',cleared_confirmed:true};
 assert.equal(reconciliationImports([row],[old],[],cor,review).ready[0].id,row.id);
});
test('Explicit matches, dismissed imports, cleared rows and locked-period evidence stay protected',()=>{
 const row=rows.find(r=>r.id==='38d4e3d3-8148-45e4-9890-685f31aebff6');
 assert.equal(reconciliationImports([row],[],[],cor,{decisions:[{bank_id:row.id,kind:'matched'}]}).ready.length,0);
 assert.equal(reconciliationImports([{...row,reconciliation_id:'saved'}],[],[],cor).ready.length,0);
 const closed=reconciliationImports([{...row,entry_date:'2026-10-09'}],[],[],cor,{},'2026-10-12');
 assert.equal(closed.ready.length,0);assert.equal(closed.review.length,1);
 assert.equal(reconciliationImports([row],[],[],cor,{visibility:{dismissed:[row.id]}}).ready.length,0);
});
test('Unproven same-value duplicates are retained for review, never automatically merged or reconciled',()=>{
 const row=rows[0],before=JSON.stringify(evidence);
 const result=reconciliationImports([row,{...row,id:'another'}],[],[],row.account_id);
 assert.equal(result.ready.length,0);assert.equal(result.review.length,2);
 assert.equal(JSON.stringify(evidence),before);
});
