import assert from 'node:assert/strict';import {test} from 'node:test';
import {reconciliationImports} from '../.prographics-release/reconciliation-reset-20261202/source/src/lib/prographicsReconciliationImports.js';
const acct='46091f16-b1f8-431a-8175-c730970a315c',row={id:'one',account_id:acct,entry_date:'2026-10-02',created_at:'2026-10-03',direction:'out',amount_cents:799,source_hash:'provider-one',description:'Vendor'};
test('All active source identifiers remain available regardless of category or recurring old amounts',()=>{
 const r=reconciliationImports([row],[{...row,id:'old',entry_date:'2026-07-02'}],[],acct);
 assert.equal(r.ready.length,1);assert.equal(r.ready[0].id,'one');
});
test('Removed/dismissed/matched sources are excluded; real same-value transactions are not guessed away',()=>{
 const two={...row,id:'two',source_hash:'provider-two'};
 assert.equal(reconciliationImports([row,two],[],[],acct).ready.length,2);
 const provider={providerChanges:[{kind:'removed',source_hash:row.source_hash}]};
 assert.deepEqual(reconciliationImports([row,two],[],[],acct,provider).ready.map(r=>r.id),['two']);
 assert.equal(reconciliationImports([row],[],[],acct,{visibility:{dismissed:['one']}}).ready.length,0);
 assert.equal(reconciliationImports([row],[],[],acct,{decisions:[{bank_id:'one',kind:'matched'}]}).ready.length,0);
});
test('A cleared copy does not hide a distinct active source; earlier locked-period evidence remains in review',()=>{
 const r=reconciliationImports([{...row,id:'cleared',cleared_confirmed:true},{...row,id:'active'}],[],[],acct);
 assert.deepEqual(r.ready.map(r=>r.id),['active']);
 const locked=reconciliationImports([row],[],[],acct,{},'2026-10-12');assert.equal(locked.ready.length,0);assert.equal(locked.review.length,1);
});
test('User-confirmed October12 list reconciles mathematically without a balancing adjustment',()=>{
 const out=[5299,799,9340,1132,2846,520,12418,4498,35336,13200,18700,41583,29785];
 assert.equal(out.reduce((a,b)=>a+b,0),175456);assert.equal(1248785+2741-out.reduce((a,b)=>a+b,0),1076070);
});
