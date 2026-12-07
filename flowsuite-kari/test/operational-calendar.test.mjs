import test from 'node:test';import assert from 'node:assert/strict';import {rangeFor,instant,available,collectWork,duplicateWork} from '../src/operational-calendar.mjs';
test('week starts Monday; six-week month covers year boundaries',()=>{assert.deepEqual(rangeFor('2026-11-30','Week'),{start:'2026-11-30',end:'2026-12-07',days:7});assert.equal(rangeFor('2026-12-31','Month').days,42);assert.equal(rangeFor('2026-12-31','Month').end,'2027-01-11');});
test('Central conversion respects DST and rejects nonexistent local times',()=>{assert.equal(instant('2026-11-30T09:00'),'2026-11-30T15:00:00.000Z');assert.equal(instant('2026-07-01T09:00'),'2026-07-01T14:00:00.000Z');assert.throws(()=>instant('2026-03-08T02:30'));});
test('available hours union overlaps, ignore transparent events, block all-day events',()=>{const ev=(a,b)=>({start:{dateTime:'2026-11-30T'+a+'Z'},end:{dateTime:'2026-11-30T'+b+'Z'}});const events=[ev('15:00','17:00'),ev('16:00','18:00'),{...ev('19:00','20:00'),transparency:'transparent'}];assert.equal(available(events,'2026-11-30').minutes,300);assert.equal(available([{start:{date:'2026-11-30'},end:{date:'2026-12-01'}}],'2026-11-30').minutes,0);});
test('task collection retains original IDs/dates/status and current saved hearing text',()=>{const records=[{id:'bam',kind:'project',body:{name:'Bam',status:'In progress',deadline:'2026-12-04',clientWorkspace:{tasks:[{id:'a',text:'Cost products',due:'2026-11-28',status:'Waiting'}]}}}];const notes=[{event_id:'daily-plan-2026-11-12',title:'November12',followups:[{id:'n',text:'Confirm hearing date',done:false,due:'2026-11-12'}]}];const before=JSON.stringify(records);const work=collectWork(records,[],notes);assert.equal(work[1].key,'project:bam:a');assert.equal(work[1].due,'2026-11-28');assert.equal(work[2].title,'Confirm hearing date');assert.equal(JSON.stringify(records),before);assert.equal(duplicateWork(work).length,0);});

import {googleEventColor,GOOGLE_COLOR_GUIDE} from '../src/operational-calendar.mjs';
test('calendar shows explicit Google event color and rejects unsupported or non-Google colors',()=>{
  for(const [colorId,hex] of [['4','#ff887c'],['5','#fbd75b'],['6','#ffb878'],['9','#5484ed'],['10','#51b749'],['11','#dc2127']]){
    assert.equal(googleEventColor({source:'google',colorId}),hex);
  }
  for(const colorId of [undefined,'999','constructor','url(https://invalid.example)']){
    assert.equal(googleEventColor({source:'google',colorId}),null);
  }
  assert.equal(googleEventColor({source:'outlook',colorId:'9'}),null);
  assert.ok(GOOGLE_COLOR_GUIDE.some(item=>item.label==='Piano'&&item.color==='#5484ed'));
});
