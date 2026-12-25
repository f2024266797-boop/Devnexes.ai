import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePlan} from './src/services/agentOrchestrator.js';
import {runWorkflow,complexRequest,extendPlan} from './src/services/workflow.js';
import {chooseFormat} from './src/services/formats.js';
test('Roman Urdu, follow the request and preserve plain answers',()=>{
 assert.equal(chooseFormat('mahana budget banao').id,'monthly-budget');
 assert.equal(chooseFormat('React aur Vue ka farq batao').id,'feature-matrix');
 assert.equal(chooseFormat('compare React vs Vue in one sentence'),null);
 assert.equal(complexRequest('hello'),false);
 assert.equal(complexRequest('compare and then verify the numbers'),true);
});
test('12 dependent tasks survive planning and execute in order',async()=>{
 const nodes=Array.from({length:12},(_,i)=>({type:'analysis',id:'n'+i,name:'Analyze section '+i,task:'Analyze section '+i,inputFrom:i?['n'+(i-1)]:[]}));
 const plan=normalizePlan({nodes},{deepThink:true,prompt:'Analyze each of twelve sections'});
 assert.equal(plan.nodes.length,12);
 const seen=[];
 await runWorkflow([...plan.nodes].reverse(),async n=>{seen.push(n.id)});
 assert.deepEqual(seen,nodes.map(n=>n.id));
});
test('skip unsolicited work and respect cancellation and cycles',async()=>{
 const plan={nodes:[]};
 extendPlan(plan,'hello');assert.equal(plan.nodes.length,0);
 extendPlan(plan,'research then summarize');assert.deepEqual(plan.nodes.map(n=>n.type),['research','summarize']);
 const c=new AbortController(),seen=[];
 await assert.rejects(runWorkflow(plan.nodes,n=>{seen.push(n.id);c.abort()},c.signal),{name:'AbortError'});
 assert.equal(seen.length,1);
 await assert.rejects(runWorkflow([{id:'x',inputFrom:['x']}],()=>{}),/depend/);
});