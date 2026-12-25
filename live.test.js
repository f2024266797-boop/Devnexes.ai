import test from 'node:test';
import assert from 'node:assert/strict';
import {complexRequest,runTextStep,extendPlan,runWorkflow} from './src/services/workflow.js';
test('multi-part Roman Urdu work uses completed findings in order',async()=>{
 const q='Mujhe Lahore mein 80000 rupay se home bakery shuru karni hai. Oven pehle se hai. Budget ka hisaab lagao, risk batao aur pehle 4 hafton ka plan banao. Roman Urdu mein jawab do.';
 assert.ok(complexRequest(q));
 const plan={nodes:[{type:'analysis',name:'All',id:'draft'},{id:'review',type:'review',inputFrom:['draft']}]};
 extendPlan(plan,q);
 const seen=[];
 await runWorkflow(plan.nodes,async node=>{
   assert.ok(node.inputFrom.every(id=>seen.includes(id)));
   seen.push(node.id);
 });
 assert.equal(seen.length,4);
 assert.equal(seen.at(-1),'review');
 assert.equal(plan.nodes[1].inputFrom.length,3);
});
test('leave simple replies and tool-specific tasks alone',()=>{
 assert.ok(!complexRequest('Mujhe teen din ka plan bana do'));
 for(const type of ['code','csv','vision']){
  const plan={nodes:[{id:'only',type}]};
  extendPlan(plan,'budget aur risks aur plan');
  assert.equal(plan.nodes.length,1);
 }
});

test('rate-limit retry can be stopped and never repeats other errors',async()=>{
 const ctrl=new AbortController();
 const run=()=>Promise.reject(new Error('Request limit reached'));
 await assert.rejects(runTextStep(run,()=>queueMicrotask(()=>ctrl.abort()),ctrl.signal),{name:'AbortError'});
 await assert.rejects(runTextStep(()=>Promise.reject(new Error('Invalid input')),()=>assert.fail()),/Invalid input/);
});
test('keep separate instructions when the planner chooses a single layout',()=>{
 const plan={nodes:[{id:'one',type:'analysis',name:'All'}]};
 extendPlan(plan,"Meri behn bolte waqt ruk jaati hai. Pehle uski wajah samjhao, phir practice ki misaal do aur aakhir mein chhota interview likho.");
 assert.equal(plan.nodes.length,3);
 assert.match(plan.nodes[2].task,/interview/);
 assert.deepEqual(plan.nodes[2].inputFrom,['one','goal_1']);
});
