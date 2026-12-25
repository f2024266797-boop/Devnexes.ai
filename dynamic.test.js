import test from 'node:test';
import assert from 'node:assert/strict';
import {byId,formats,normalizeSheet,chooseFormat} from './src/services/formats.js';
import {parseDvxBlock,dvxToReadableText} from './src/services/uiBlocks.js';
import {preflight,capabilities,availability} from './src/services/abilities.js';
import {generateDynamicAgentPipeline} from './src/services/groqService.js';
import {runNode} from './src/services/nodeExecutors.js';
test('Every template produces a readable block and rejects malformed data',()=>{
 assert.ok(formats.length>=100);assert.equal(byId.size,formats.length);
 for(const f of formats){
  const row=f.fields.map((v,i)=>'field '+i);
  const dto={format:f.id,type:'sheet',rows:[row]};
  assert.equal(chooseFormat('Make a '+f.name)?.id,f.id,f.id);
  assert.deepEqual(parseDvxBlock(JSON.stringify(dto)).rows[0],row);
  assert.match(dvxToReadableText('```dvx\n'+JSON.stringify(dto)+'\n```'),/field 1/);
  assert.equal(normalizeSheet({...dto,rows:[{}]}),null);
 }
 assert.equal(normalizeSheet({format:'__proto__',rows:[['a','b']]}),null);
});
test('Plain answers and definitions do not trigger a sheet',()=>{
 for(const q of ['what is a project plan?','Study plan in plain text','Hi'])assert.equal(chooseFormat(q),null);
 assert.equal(chooseFormat('Mujhe parhai ka plan bana do').id,'study-plan');
});
test('Missing tools, images and providers are handled explicitly',async()=>{
 const state={...capabilities(),image:false,groq:false,gemini:false,online:true};
 assert.match(availability('vision',state),/Attach/);
 assert.match(availability('code',state),/Gemini/);
 assert.match(availability('summarize',state),/Groq/);
 assert.match(availability('constructor',state),/No tool/);
 await assert.rejects(runNode({node:{type:'invented'}}),/no connected tool/);
});
test('Separate unavailable actions and supported guidance',()=>{
 const state={...capabilities(),online:true,groq:true,gemini:true};
 assert.match(preflight('Send an email to my boss',state),/can’t/);
 assert.match(preflight('Meri email bhej do',state),/nahi/);
 assert.match(preflight('Open my desktop folder',state),/can’t/);
 assert.equal(preflight('How to send an email?',state),'');
 assert.match(preflight('Can you calculate?',state),/Yes/);
 assert.equal(preflight('Write a Python function',state),'');
});
test('A real calculation has a timed execution step',async()=>{
 let steps;
 await generateDynamicAgentPipeline({userPrompt:'125 * 48 + 37',onStepUpdate:s=>{steps=s}});
 const calc=steps.find(s=>s.type==='calc');
 assert.equal(calc.status,'completed');assert.ok(calc.elapsed>=0);assert.equal(calc.value,6037);
});

test('Code and plain answers keep their own routes',async()=>{
 assert.equal(chooseFormat('Build a product comparison website'),null);
 const {stripCodeBlocks,canonicalizeSources}=await import('./src/services/responseStyle.js');
 const block=['\x60\x60\x60dvx','{"type":"quiz"}','\x60\x60\x60'].join('\n');
 assert.equal(stripCodeBlocks(block+'\nAfter'),block+'\nAfter');
 const result=canonicalizeSources('Result [2]',[{url:'https://one.example'},{url:'https://two.example'}]);
 assert.ok(result.includes('two.example')&&!result.includes('one.example'));
});
test('Unconnected actions do not initiate external calls',async()=>{
 let reply;
 await generateDynamicAgentPipeline({userPrompt:'Can you send an email to my manager?',onStepUpdate:s=>{reply=s.at(-1).content}});
 assert.match(reply,/can’t/);
});

test('CSV uses rows from the document, excluding wrapper text',async()=>{
 const {wrapUntrusted}=await import('./src/services/untrusted.js');
 let steps;
 await generateDynamicAgentPipeline({userPrompt:'Analyze CSV\n\n'+wrapUntrusted('Item,Amount\nRent,30000\nTravel,4500',{source:'document costs.csv (csv)'}),onStepUpdate:s=>{steps=s}});
 assert.equal(steps.find(s=>s.type==='csv').status,'completed');
 assert.match(steps.find(s=>s.type==='response').content,/34,?500/);
});
test('Missing files prompt for upload before planning',async()=>{
 let result;
 await generateDynamicAgentPipeline({userPrompt:'Summarize this PDF',onStepUpdate:s=>{result=s[0].content}});
 assert.match(result,/attach/i);
});
