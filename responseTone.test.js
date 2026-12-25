import test from 'node:test';
import assert from 'node:assert/strict';
import {labelTone,valueTone} from './src/services/responseTone.js';

test('semantic labels support English, Roman Urdu and Urdu',()=>{
 for(const label of ['Benefits','Faide:', 'فوائد','Strengths'])assert.equal(labelTone(label),'good');
 for(const label of ['Drawbacks','Nuqsanat','Nuksaan','خامیاں'])assert.equal(labelTone(label),'bad');
 assert.equal(labelTone('Risk'),'caution');
 assert.equal(labelTone('Mashwara'),'info');
});
test('status takes precedence, unrelated terms and figures stay neutral',()=>{
 assert.equal(valueTone('Passed','Status'),'good');
 assert.equal(valueTone('Pending','Status'),'caution');
 assert.equal(valueTone('Failed','Status'),'bad');
 assert.equal(valueTone('Battery life','Pros'),'good');
 assert.equal(valueTone('Price','Cons'),'bad');
 for(const item of ['Positive test','-10%','+200','No risk','Not approved','Advantages and disadvantages','Unresolved'])assert.equal(valueTone(item),undefined);
});
