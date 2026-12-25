import test from 'node:test';
import assert from 'node:assert/strict';
import {generateDynamicAgentPipeline} from './src/services/groqService.js';
import {visualRequest} from './src/services/tools/bundleVision.js';
import {cache} from './src/services/tools/bundleCache.js';
import {attachmentTask} from './src/services/attachments.js';
import {resolveVisual} from './src/services/presentation.js';
import {networkPlan} from './src/services/networkPlan.js';

const attachments=[{kind:'zip',name:'Downloads.zip',id:'pictures'}];
const zip={role:'user',attachments,content:'Downloads.zip'};
async function run(userPrompt,messagesHistory=[],extra={}){
 let steps=[];
 await generateDynamicAgentPipeline({userPrompt,messagesHistory,...extra,onStepUpdate:s=>steps=s});
 return {role:'assistant',traceData:{steps}};
}
test('image archive inventory and one preview need no model',async t=>{
 cache.set('pictures',[{path:'1.jpeg',blob:new Blob(['abc'])},{path:'2.jpeg',blob:new Blob(['1234'])}]);
 t.after(()=>cache.delete('pictures'));
 const first=await run(attachmentTask(attachments)+'\n\n[UNTRUSTED DOCUMENT Downloads.zip]',[],{attachments});
 assert.equal(first.traceData.steps.at(-1).content,'2 images');
 assert.equal(first.traceData.steps.at(-1).visualResults.length,2);
 const typo=await run('1.jpy dikaho kasi dikth ha',[zip,first]);
 assert.equal(typo.traceData.steps.at(-1).visualResults[0].path,'1.jpeg');
 const another=await run('agli dikhao',[zip,first,{role:'user',content:'1.jpy dikaho kasi dikth ha'},typo]);
 assert.equal(another.traceData.steps.at(-1).visualResults[0].path,'2.jpeg');
 const selected=visualRequest({userPrompt:'isme kya hai',messagesHistory:[zip,first,typo]});
 assert.equal(selected.active.path,'1.jpeg');
 const next=await run('koi ik render krky dikaho',[zip,first]);
 assert.deepEqual(next.traceData.steps.at(-1).visualResults,[{path:'1.jpeg',bundle:'pictures',preview:true}]);
});
test('reference requests keep topic without using ZIP filenames',()=>{
 const q='yolo ma traing ka koi image rendder karo';
 const history=[zip,{role:'user',content:q}];
 assert.equal(visualRequest({userPrompt:q,messagesHistory:[zip]}),null);
 const topic='YOLO object detection training';
 assert.equal(resolveVisual(q,[zip]).topic,topic);
 assert.equal(resolveVisual('genrete nhi krni render karo\nggople sy koi bi dkaho',history).topic,topic);
 assert.equal(resolveVisual('ggople sy koi bi dkaho',[...history,{role:'user',content:'genrete nhi krni render karo'}]).topic,topic);
 assert.equal(resolveVisual('ggople sy koi bi dkaho',[zip]).topic,undefined);
});
test('second favicon uses only the newly supplied domain',async()=>{
 const first=await run('devnexes.site ka favion dikaho',[zip]);
 assert.equal(first.traceData.steps.find(s=>s.type==='favicon')?.status,'completed');
 const second=await run('synavos.com ka bi lao',[zip,first]);
 const steps=second.traceData.steps;
 assert.ok(steps.some(s=>s.type==='favicon'));
 assert.ok(steps.every(s=>!s.results?.length));
 assert.match(steps.find(s=>s.type==='response').content,/synavos\.com/);
 assert.doesNotMatch(steps.find(s=>s.type==='response').content,/devnexes\.site/);
});
test('Roman Urdu speed request measures, never invents a failed measurement',async t=>{
 assert.equal(networkPlan('net i speed btao').nodes[0].type,'speedtest');
 const old=globalThis.fetch;
 t.after(()=>{globalThis.fetch=old});
 const calls=[];
 globalThis.fetch=async url=>{calls.push(url);throw Error('offline')};
 const failed=await run('net i speed btao',[zip]);
 assert.ok(calls.some(url=>url.includes('speed.cloudflare.com')));
 assert.doesNotMatch(failed.traceData.steps.find(s=>s.type==='response').content,/mbps/i);
 globalThis.fetch=async url=>new Response(new Uint8Array(url.includes('bytes=0')?0:25000));
 const success=await run('net i speed btao');
 const text=success.traceData.steps.find(s=>s.type==='response').content;
 assert.match(text,/Download/);
 assert.doesNotMatch(text,/upload/i);
});
test('ambiguous typo does not open or modify the wrong photo',async t=>{
 cache.set('pictures',[{path:'a/1.jpg'},{path:'b/1.jpeg'}]);
 t.after(()=>cache.delete('pictures'));
 const msg=await run('1.jpy dikhao',[zip]);
 assert.match(msg.traceData.steps.at(-1).content,/Multiple matches/);
 assert.equal(msg.traceData.steps.at(-1).visualResults,undefined);
 assert.equal(visualRequest({userPrompt:'rename 1.jpg to cat.jpg',messagesHistory:[zip]}),null);
});
test('rename the selected archive image, keep its bytes and use updated ZIP for preview',async t=>{

 const source=[{path:'1.jpeg',blob:new Blob(['first'])},{path:'2.jpeg',blob:new Blob(['second'])}];
 cache.set('pictures',source);
 const first=await run('1.jpy dikaho kasi dikth ha',[zip]);
 const messagesHistory=[zip,{role:'user',content:'1.jpy dikaho kasi dikth ha'},first];
 const query='iska naam garden.jpeg kar do';
 const {steps}=(await run(query,messagesHistory)).traceData;
 const id=steps.find(s=>s.file)?.file.spec.bundle;
 t.after(()=>{cache.delete('pictures');cache.delete(id)});
 assert.ok(id,JSON.stringify(steps));
 assert.equal(await cache.get(id)[0].blob.text(),'first');
 assert.equal(cache.get('pictures')[0].path,'1.jpeg');
 const msg=await run('garden.jpeg dikhao',[...messagesHistory,{role:'user',content:query},{role:'assistant',traceData:{steps}}]);
 assert.equal(msg.traceData.steps.at(-1).visualResults[0].path,'garden.jpeg');
});