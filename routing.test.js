import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveProviderOrder} from './src/services/aiRouter.js';
import {planDynamicExecutionGraph} from './src/services/agentOrchestrator.js';
import {stripCodeBlocks} from './src/services/responseStyle.js';
test('Provider boundaries include stale saved model choices',()=>{
  for(const provider of ['auto','groq','gemini']) {
    for(const task of ['text','vision','reasoning','json','code']) {
      assert.deepEqual(resolveProviderOrder({provider,task}),[task==='code'?'gemini':'groq']);
    }
  }
});
test('Chat hides streamed partial and complete source',()=>{
  for (const ending of ['', '\n```']) assert.equal(stripCodeBlocks('Hello\n```js\nconst x = 10;'+ending),'Hello');
});
test('Coding skips planner and uses one panel',async()=>{
  for (const [prompt,lang] of [['Build a website','html'],['Python mein function likho','python'],['SQL query likho','sql'],['React component banao','javascript'],['Write C++ code','cpp']]) {
    const plan=await planDynamicExecutionGraph({prompt});
    assert.equal(plan.canvasOnly,true,prompt);
    assert.deepEqual(plan.nodes.map(n=>[n.type,n.artifactLanguage]),[['code',lang]]);
  }
});
test('Follow-up edits preserve the file language',async()=>{
  const messagesHistory=[{role:'assistant',traceData:{steps:[{type:'code',code:'print(1)',language:'python'}]}}];
  const plan=await planDynamicExecutionGraph({prompt:'Rename the function',messagesHistory});
  assert.equal(plan.nodes[0].artifactLanguage,'python');
  for(const prompt of ['Explain this code','What is the capital of Pakistan?','Batao pani kyun ubalta hai?','Assalam u alaikum, aap kya kar sakte ho? Roman Urdu mein 2 lines mein batao.', 'What is a postal code?']){
    const reply=await planDynamicExecutionGraph({prompt,messagesHistory});
    assert.equal(reply.nodes.length,0,prompt);
  }
});

test('Calculator produces a final answer without a provider', async () => {
  const {generateDynamicAgentPipeline} = await import('./src/services/groqService.js');
  let steps;
  await generateDynamicAgentPipeline({userPrompt:'125 * 48 + 37', onStepUpdate: s=>{steps=s;}});
  assert.match(steps.find(s=>s.type==='response').content,/6037/);
});
