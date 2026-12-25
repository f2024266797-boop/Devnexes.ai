import test from 'node:test';
import assert from 'node:assert/strict';
import {derivativeReply} from './src/services/formula.js';
import {mathMarkdown} from './src/services/mathMarkdown.js';
import {resumeTask} from './src/services/contextLive.js';
import {normalizeFinalAnswer} from './src/services/responseStyle.js';

test('chain rule with natural language, Unicode and LaTeX',async()=>{
 for(const q of ['sin(x²) ka derivative nikalo','sin x squared ka derivative btao','differentiate sin(x^2)','(d)/(dx) \\big[\\sin(x^2)\\big]','\\frac{d}{dx}\\left[\\sin(x^{2})\\right]']){
  const r=await derivativeReply(q);
  assert.match(r?.content||'',/Chain rule/,q);
  assert.match(r.content,/2\\cdot x\\cdot\\cos/,q);
 }
});
test('actual algebra, variable selection and boundaries',async()=>{
 for(const [q,re] of [['3x²+2x-4 ka derivative batao',/6\\cdot x\+2/],['differentiate t^3',/3\\cdot.*t/],['d/dx 1/x',/-\\frac/],['derivative of sin x',/cos/],['d/dx 7',/=0/],['differentiate e^x',/e.*x/]]){
  assert.match((await derivativeReply(q))?.content||'',re,q);
 }
 for(const q of ['what is a financial derivative','write python code for derivative','differentiate 1; exit()','differentiate x+y','d/dx x^2^10','differentiate import(x)','hi','differentiate between apples and oranges']){
  assert.equal(await derivativeReply(q),null,q);
 }
});
test('general formula, missing expression and previous expression',async()=>{
 assert.match((await derivativeReply('differentiation ka formula btao')).content,/Power rule/);
 const question=(await derivativeReply('derivative nikalo')).question;
 assert.ok(question);
 const resumed=resumeTask([{role:'user',content:'derivative nikalo'},{role:'assistant',traceData:{steps:[{clarification:{question,formula:true}}]}}],'sin(x²)');
 assert.match((await derivativeReply(resumed.user.content)).content,/Chain rule/);
 assert.match((await derivativeReply('iska derivative nikalo',[{role:'user',content:'f(x) = x^3'},{role:'assistant',content:'yes'}])).content,/Power rule/);
});
test('preserve equation markup, code and USD amounts',()=>{
 const amounts='Basic $5/month, Pro $20/month';
 assert.equal(mathMarkdown(amounts),amounts);
 assert.equal(mathMarkdown('Inline \\(x^2\\)'), 'Inline $$x^2$$');
 assert.match(mathMarkdown(normalizeFinalAnswer('Answer \\[\\frac{1}{x}\\]')),/\\frac/);
});