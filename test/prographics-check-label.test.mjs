import {test} from 'node:test';import assert from 'node:assert/strict';import {reconciliationCheckLabel as label} from '../src/lib/prographicsCheckLabel.js';
test('Recorded check number appears before payee',()=>assert.equal(label({description:'Speed Pro',reference:'Check #12218',payment_method:'check'}),'Check #12218 · Speed Pro'));
test('Customer check references appear on money received too',()=>assert.equal(label({description:'Payment on invoice 8752',reference:'10943',payment_method:'check'}),'Check #10943 · Payment on invoice 8752'));
test('Existing bank check descriptions are not duplicated',()=>assert.equal(label({description:'CHECK 12219',reference:'Check #12219'}),'CHECK 12219'));
test('Other transaction references do not become checks',()=>assert.equal(label({description:'ACH deposit',reference:'10943',payment_method:'ach'}),'ACH deposit'));
