import test from 'node:test';
import assert from 'node:assert/strict';
import {flowIntent,formatQuestion,deliver} from './src/services/flow.js';
import {fileIntent} from './src/services/office.js';
import {diagram} from './src/services/diagram.js';
test('pasted Roman Urdu requests map to correct actions',()=>{
 for(const q of ['flowcahrt bana ky do auth ka','slowchart ch','flowchart diagram'])assert.ok(flowIntent(q));
 assert.equal(flowIntent('explain flowchart'),false);
 assert.ok(formatQuestion('ap jis jis format ma abt kar skty ho'));
 assert.deepEqual(fileIntent('ya mujy word ma ban ky do'),['docx']);
});
test('reuse earlier diagram across a capability question',async()=>{
 const block={nodes:[{id:'a',label:'A'},{id:'b',label:'B'}],edges:[{from:'a',to:'b',label:'Yes'}],type:'flowchart'};
 const messagesHistory=[{role:'user',content:'flowchart for login'},{role:'assistant',traceData:{steps:[{diagram:block}]}},{role:'user',content:'what formats do you support'}];
 let result;
 const run=query=>deliver({query,messagesHistory,onStepUpdate:s=>result=s});
 await run('slowchart ch');
 assert.equal(result[0].diagram,block);
 assert.ok(decodeURIComponent(diagram(block).url).includes('Yes'));
 await run('where i py file');
 assert.match(result[0].content,/No Python file/);
});
