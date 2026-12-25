import test from 'node:test';
import assert from 'node:assert/strict';
import {commandReply} from './src/services/commandReply.js';
import {generateDynamicAgentPipeline} from './src/services/groqService.js';

const user=content=>({role:'user',content});
test('Roman Urdu command corrections stay in chat without invoking a code provider',async()=>{
  const history=[user('LibreChat kya hai?'),{role:'assistant',content:'LibreChat ek open source app hai.'}];
  for(const userPrompt of ['to phir isko clone ktnry ki coamnd do','coammand kha ha','command do','mujsy isi chat ma commanddo','lkin is macode nhi sirf commadn ho and js nhi use krna']){
    let steps;
    const result=await generateDynamicAgentPipeline({userPrompt,messagesHistory:history,forceCanvasCode:true,onStepUpdate:s=>steps=s});
    assert.equal(result.hasCode,false);
    assert.deepEqual(steps,[{type:'response',command:true,content:'git clone https://github.com/LibreChat-AI/LibreChat.git'}]);
    history.push(user(userPrompt),{role:'assistant',traceData:{steps}});
  }
});
test('topic changes, missing repository and actual programs',async()=>{
  const h=[user('LibreChat kya hai')];
  assert.equal((await commandReply('clone new/project command',h,{})).content,'git clone https://github.com/new/project.git');
  assert.equal((await commandReply('AnotherTool clone command',h,{})).command,false);
  for(const prompt of ['write a JavaScript command line app','bash script banao','explain git clone','website clone karo','command prompt kya hai'])assert.equal(await commandReply(prompt,h,{}),undefined);
});
test('ordinary commands use chat routing and never execute or render scripts',async()=>{
  for(const command of ['git status','const x = 3;','/code','git status && echo foo']){
    const answer=await commandReply('git status ki command do',[],{},async()=>JSON.stringify({command}));
    assert.equal(answer.command,command==='git status');
  }
});

test('missing clone link can be supplied on next turn and custom flags survive',async()=>{
  const prompt='UnknownProject clone command do';
  const question=await commandReply(prompt,[],{});
  const url='https://github.com/example/UnknownProject.git';
  const history=[user(prompt),{role:'assistant',content:question.content}];
  assert.equal((await commandReply(url,history,{})).content,'git clone '+url);
  const command='git clone --depth 1 '+url;
  assert.equal((await commandReply('git clone '+url+' --depth 1 command',[],{},async()=>JSON.stringify({command}))).content,command);
  assert.equal((await commandReply('git clone https://unknown.example/owner/project command',[],{})).command,false);
});
