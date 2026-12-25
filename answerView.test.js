import test from 'node:test';
import assert from 'node:assert/strict';
import {changeView,subscriptionSearch,widths,messageMood,highlights,priceSentences} from './src/services/answerView.js';
test('Roman Urdu plan lookup',()=>{
 assert.equal(subscriptionSearch('chatgpt ki subsciption plan ma kya kaya ha'),'site:openai.com chatgpt subscription plans pricing monthly features');
 assert.equal(subscriptionSearch('design a subscription page'),'');
 assert.equal(subscriptionSearch('my subscription has expired'),'');
});
test('follow-up preserves answer and citations across layouts',()=>{
 const content='Plan names [1]';
 const a=changeView('diferentf format ma btao',[{role:'assistant',content}]);
 assert.equal(a.view,1);
 const b=changeView('alag format mein',[{role:'assistant',traceData:{steps:[a]}}]);
 assert.equal(b.view,2);
 assert.equal(b.content,content);
 assert.equal(changeView('new file format',[{role:'assistant',content}]),null);
});
test('same basis price bars only',()=>{
 assert.deepEqual(widths(['$5/month','$20/month','Custom']),[25,100,null]);
 for(const price of ['€20/month','$20/year','$20/month per seat','Custom','$20 monthly paid annually'])assert.deepEqual(widths(['$5/month',price]),[]);
 assert.equal(priceSentences('Start. A $5/month. B $20/month. End.').items.length,2);
});
test('mood and mixed results',()=>{
 assert.equal(messageMood('Hi! How are you?'),'welcome');
 assert.equal(messageMood('Salam!'),'welcome');
 assert.deepEqual(highlights('Passed, failed and pending').filter(t=>t.tone).map(t=>t.tone),['good','bad','caution']);
 assert.equal(highlights('not working')[1].tone,'bad');
});
import {checkPlanPrices} from './src/services/adaptiveUX.js';
test('unsupported price does not remove other plans',()=>{
 const a='| Starter | $5/month | Access [1] |';
 const b='| Plus | $5/month | Extras [1] |';
 const out=checkPlanPrices(a+'\n'+b,[{snippet:'Starter $5/month and Plus $10/month'}],'plan');
 assert.match(checkPlanPrices(a,[{url:'https://example.org/blog/launch',snippet:'Starter $5/month'}],'plan'),/Not verified/);
 assert.ok(!checkPlanPrices(b+'\nPrices are shown in USD.',[],'plan').includes('shown'));
 assert.equal(out,a+'\n| Plus | Not verified | Extras [1] |');
});