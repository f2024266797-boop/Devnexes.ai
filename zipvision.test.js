import test from 'node:test';
import assert from 'node:assert/strict';
import {visualRequest,analyzeBundle} from './src/services/tools/bundleVision.js';
import {cache} from './src/services/tools/bundleCache.js';
const zip={role:'user',attachments:[{kind:'zip',id:'test'}]};
const question='har image ko akho inmy kya kya ha';
test('archive image requests and Roman Urdu follow-ups',()=>{
 for(const q of [question,'g karo','visual aanlys','describe every picture','1.jpeg mein kya hai?']){
   const request=visualRequest({userPrompt:q,messagesHistory:[zip,{role:'user',content:question},{role:'assistant',content:'false claim'}]});
   assert.equal(request.docs[0].id,'test');
 }
 for(const q of ['list files','kitni images hain','rename 1.jpeg to 2.jpeg','what is a picture','hi'])assert.equal(visualRequest({userPrompt:q,messagesHistory:[zip]}),null);
});
test('expired bundle and missing bytes never send a text-only prompt',async()=>{
 let steps;
 await analyzeBundle({q:question,docs:[{id:'expired'}]},{onStepUpdate:s=>steps=s},null,()=>assert.fail());
 assert.match(steps.at(-1).content,/dobara attach/);
});
test('use real image input for each file, isolate errors and exclude non-images',async()=>{
 cache.set('test',[{path:'1.jpeg',blob:'abc'},{path:'2.jpeg',blob:'bad'},{path:'3.png',blob:'xyz'},{path:'other.txt'}]);
 let steps;const calls=[];
 await analyzeBundle({docs:zip.attachments,q:question},{onStepUpdate:s=>steps=s},async b=>b==='bad'?null:'data:image/jpeg;base64,'+b,async opts=>{calls.push(opts);return {text:'image seen'}});
 assert.equal(calls.length,2);
 assert.ok(calls.every(c=>c.image&&c.task==='vision'&&!c.history));
 assert.notEqual(calls[0].image,calls[1].image);
 assert.deepEqual(steps.slice(0,-1).map(s=>s.status),['completed','error','completed']);
 assert.ok(steps.at(-1).visualResults[1].error);
 cache.delete('test');
});

test('named file selection handles spaces and avoids partial matches',async()=>{
 const paths=['1.jpeg','11.jpeg','WhatsApp Image 12 PM.jpeg'];
 cache.set('test',paths.map(path=>({path,blob:path})));
 for(const name of paths){
   const loaded=[];
   await analyzeBundle({docs:zip.attachments,q:name+' ko dekho'}, {},async b=>{loaded.push(b);return null});
   assert.deepEqual(loaded,[name]);
 }
 cache.delete('test');
});
test('retry waits for the provider and can be cancelled',async()=>{
 const {withVisionWait}=await import('./src/services/tools/bundleVision.js');
 let calls=0;
 const events=[];
 const result=await withVisionWait(async()=>{if(calls++===0)throw {retryAfterMs:3};return 'done'},ms=>events.push(ms));
 assert.equal(result,'done');
 assert.deepEqual(events,[3,0]);
 const c=new AbortController();
 await assert.rejects(withVisionWait(async()=>{throw {retryAfterMs:1000}},()=>queueMicrotask(()=>c.abort()),c.signal),{name:'AbortError'});
});

test('daily quota stops remaining requests and accounts for every image',async()=>{
 cache.set('test',Array.from({length:9},(_,i)=>({path:i+'.jpeg',blob:'sample'})));
 let calls=0,steps;
 await analyzeBundle({docs:zip.attachments,q:question},{onStepUpdate:s=>steps=s},async()=> 'data:image/jpeg;base64,abc',async()=>{
   calls++;
   throw Object.assign(new Error('rate limit'),{dailyLimit:true,retryAfterMs:Infinity});
 });
 assert.equal(calls,1);
 assert.equal(steps.at(-1).visualResults.length,9);
 assert.ok(steps.at(-1).visualResults.every(s=>s.error&&!s.text));
 cache.delete('test');
});
