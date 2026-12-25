import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveVisual} from './src/services/presentation.js';
import {themeEdit} from './src/services/tools/agent.js';
import {relevant} from './imageSearch.js';
import {codeRequest,summaryLayout,pastedRequest,checkFigures} from './src/services/adaptiveUX.js';
import {visualRequest} from './src/services/tools/bundleVision.js';
import {preflight} from './src/services/abilities.js';
test('reference followups keep topic and skip unrelated hits',()=>{
 const q='yolo modle ma koi refernace image dikho zara';
 assert.equal(resolveVisual(q).topic,'YOLO object detection');
 assert.equal(resolveVisual('dont image gerete just ref image',[{role:'user',content:q}]).topic,'YOLO object detection');
 assert.equal(resolveVisual('ok ducjy bhi ki image dikho zara').topic,'Ducky Bhai');
 assert.equal(resolveVisual('ma kh rha hu koi ref image dikhao zara',[{role:'user',content:'ok ducjy bhi ki image dikho zara'}]).topic,'Ducky Bhai');
 assert.equal(resolveVisual('ducky bhai kii',[{traceData:{steps:[{type:'references',search:'zara'}]}}]).topic,'Ducky Bhai');
 assert.equal(resolveVisual('generate an image of clouds').topic,undefined);
 assert.equal(relevant('YOLO object detection',[{title:'Just quit'}, {title:'YOLO object detection'}]).length,1);
});
test('theme patch preserves original script, no unrequested patch',()=>{
 const code='<html><head></head><body><script>init()</script></body></html>';
 const patched=themeEdit({code},'white theme ue karo');
 assert.match(patched,/color-scheme:light/);
 assert.ok(patched.includes('<script>init()</script>'));
 assert.equal(themeEdit({code},'explain white theme'),undefined);
});
test('code, archive preview, summary markdown and capability answer',()=>{
 assert.ok(codeRequest('model tang ky lya aascript lik ky do yolo ki traing ki'));
 assert.equal(visualRequest({userPrompt:'1.jpeg dikhao',attachments:[{kind:'zip'}]}).preview,true);
 assert.equal(summaryLayout('**Summary**\n\nPlants<br>care'),'### Summary\n\nPlants · care');
 const answer=preflight('ap kya kya kar skty ho',{tools:['code','search'],groq:true,online:true});
 assert.ok(answer.includes('Coding')&&!answer.includes('140'));
});
test('long pasted instructions remain data',()=>{
 const data='Python step-by-step guide '.repeat(55)+'where is Python file';
 assert.equal(pastedRequest(data).data,data);
 assert.equal(pastedRequest(data+'\nMy request: summarize').request,'summarize');
});

test('research scope is combined without repeating the assistant question',async()=>{
 const {liveRequest,resumeTask}=await import('./src/services/contextLive.js');
 const prompt='Business ki research karo';
 const pending=liveRequest(prompt);
 assert.ok(pending.needsClarification);
 const result=resumeTask([{role:'user',content:prompt},{role:'assistant',id:'old',traceData:{steps:[pending]}}],'Textile industry');
 assert.equal(result.user.content,'Business ki research karo\n\nTextile industry');
 assert.equal(result.assistant.id,'old');
});

test('unsupported prices and percentages fall back to actual source excerpts',()=>{
 const sources=[{domain:'example.org',url:'https://example.org',snippet:'Export growth of 8.5%'}];
 assert.equal(checkFigures('8.5%',sources,'industry research'),'8.5%');
 const fallback=checkFigures('growth 22% and USD 1950',sources,'market research');
 assert.ok(fallback.includes('8.5%')&&!fallback.includes('1950')&&!fallback.includes('22%'));
});
