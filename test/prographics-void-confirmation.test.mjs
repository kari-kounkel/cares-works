import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmOperationalVoid} from '../src/lib/prographicsVoiding.js';
const invoice={invoice_number:'8751',customer_name:'The Key Guys',total_cents:99431};
for(const cancelledAt of [1,2,3])test('Void cancels without an operation at confirmation '+cancelledAt,()=>{let calls=0;const dialogs={confirm:()=>++calls!==cancelledAt,prompt:()=>{calls++;return null},alert:()=>{}};assert.equal(confirmOperationalVoid(invoice,dialogs),null);assert.equal(calls,cancelledAt)});
test('Exactly three confirmations bind the explicit invoice number',()=>{const messages=[];const result=confirmOperationalVoid(invoice,{confirm:s=>{messages.push(s);return true},prompt:s=>{messages.push(s);return 'VOID 8751'},alert:()=>assert.fail('No error expected')});assert.deepEqual(result,{first:true,second:true,typed:'VOID 8751'});assert.equal(messages.length,3);assert.match(messages[0],/The Key Guys.*994\.31/);});
test('Wrong invoice number cannot complete a void',()=>{let warned=false;assert.equal(confirmOperationalVoid(invoice,{confirm:()=>true,prompt:()=> 'VOID 8752',alert:()=>{warned=true}}),null);assert(warned)});
