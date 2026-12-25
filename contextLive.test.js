import test from 'node:test';
import assert from 'node:assert/strict';
import {resumeTask,liveRequest,shortReply,searchStyle} from './src/services/contextLive.js';
import {goldReport} from './src/services/tools/liveTools.js';
import {canonicalizeSources} from './src/services/responseStyle.js';
const pair=(content,step)=>[{role:'user',content,id:'u'},{role:'assistant',id:'a',traceData:{steps:[step]}}];
test('Roman Urdu weather continues after a correction and a city',()=>{
 const correction=resumeTask(pair('aj ka weather btao',{type:'weather',status:'error'}),'aj ka means today');
 const plan=liveRequest(correction.user.content);
 assert.ok(plan.needsClarification);
 const resumed=resumeTask(pair(correction.user.content,plan),'Lahore');
 assert.equal(liveRequest(resumed.user.content).nodes[0].locationQuery,'Lahore');
 assert.equal(liveRequest('aj Islamabad ka mosam kesa ha btao').nodes[0].locationQuery,'Islamabad');
 assert.ok(shortReply('web se btao'));
 assert.equal(liveRequest('weather app banao'),null);
});
test('business scope stays on existing pair, allows cancellation',()=>{
 const h=pair('Business ki research karo',{clarification:{question:'Kis industry ki?'}});
 const task=resumeTask(h,'Textiles');
 assert.equal(task.assistant.id,'a');
 assert.equal(task.history.length,0);
 assert.match(task.user.content,/research karo[\s\S]*Textiles/);
 assert.equal(resumeTask(h,'cancel'),null);
});
test('fresh XAU only, troy weights and currency checks',async t=>{
 const spot={symbol:'XAU',price:2400,currency:'USD',updatedAt:new Date().toISOString()};
 const fx={rates:{PKR:280},base_code:'USD',result:'success',time_last_update_unix:Date.now()/1000};
 t.mock.method(globalThis,'fetch',async url=>({ok:true,json:async()=>url.includes('XAU')?spot:fx}));
 assert.ok(liveRequest('aj gold ki price btao').nodes[0].gold);
 assert.match(await goldReport('gold per tola PKR'),/252,000/);
 assert.match(await goldReport('gold 22K per tola PKR'),/231,000/);
 assert.match(await goldReport('gold price today'),/Unit/);
 fx.rates.PKR=null;
 await assert.rejects(goldReport('gold rate PKR'));
 spot.updatedAt='2020-01-01';
 await assert.rejects(goldReport('gold price'));
});
test('sources stay compact and presentation responds to previous answer',()=>{
 const out=canonicalizeSources('Answer',[{url:'https://www.example.org/a'},{url:'https://example.org/b'}]);
 assert.equal(out.match(/https:/g).length,1);
 assert.notEqual(searchStyle('abc',[]),searchStyle('abc',pair('abc',{type:'response',content:'| x | y |'})));
});
